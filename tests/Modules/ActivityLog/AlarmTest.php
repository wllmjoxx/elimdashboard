<?php

namespace Tests\Modules\ActivityLog;

use App\Models\User;
use App\Modules\ActivityLog\Notifications\SecurityAlert;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AlarmTest extends TestCase
{
    use RefreshDatabase;

    private User $boss;

    protected function setUp(): void
    {
        parent::setUp();
        app(SyncRolesAndPermissions::class)->handle();
        $this->boss = User::factory()->create(['email' => 'boss@example.com']);
        $this->boss->assignRole(Role::Superadmin->value);
        Notification::fake();
    }

    /** @return list<array{0: string, 1: bool}> */
    private function warnings(): array
    {
        return Notification::sent($this->boss, SecurityAlert::class)->map(fn (SecurityAlert $alert) => [$alert->title, $alert->mail])->all();
    }

    public function test_guessing_a_password_keeps_ringing_but_mails_once(): void
    {
        $member = User::factory()->create(['email' => 'maria@example.com']);

        for ($i = 0; $i < 7; $i++) {
            // From many addresses: still one account.
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
                ->postJson('/api/v1/auth/login', ['email' => $member->email, 'password' => "tebak{$i}"]);
        }

        $this->assertSame([['Percobaan masuk berulang', true], ['Percobaan masuk berulang', false], ['Percobaan masuk berulang', false]], $this->warnings());
        Notification::assertNotSentTo($member, SecurityAlert::class);
        $this->assertStringContainsString('7 kali gagal masuk ke akun maria@example.com', Notification::sent($this->boss, SecurityAlert::class)[2]->body);
    }

    public function test_every_try_comes_back_up_in_the_bell_as_one_warning(): void
    {
        Notification::swap(new ChannelManager($this->app));
        config(['mail.default' => 'array']);
        $bell = fn () => $this->boss->notifications()->get();

        $this->get('/wp-login.php')->assertNotFound();
        $first = $bell()->sole();
        $first->markAsRead();
        $this->get('/storage/x.php')->assertNotFound();
        $second = $bell()->sole();

        $this->assertNotSame($first->id, $second->id);
        $this->assertNull($second->read_at);
        $this->assertStringContainsString('2 percobaan', $second->data['body']);
        $this->assertStringContainsString('/storage/x.php', $second->data['body']);

        // Somebody else at the same time has a warning of their own.
        $this->withServerVariables(['REMOTE_ADDR' => '10.9.9.9'])->get('/.env')->assertNotFound();
        $this->assertCount(2, $bell());
    }

    public function test_a_long_attack_mails_once_an_hour_and_does_not_ring_without_end(): void
    {
        for ($i = 0; $i < 40; $i++) {
            $this->get("/.env?{$i}")->assertNotFound();
        }

        $this->assertCount(20, $this->warnings());
        $this->assertCount(1, array_filter($this->warnings(), fn (array $warning) => $warning[1]));
        $this->get('/halaman-salah-ketik')->assertNotFound();
        $this->assertCount(20, $this->warnings());
    }

    public function test_a_new_admin_is_told(): void
    {
        $this->actingAs($this->boss);
        User::factory()->create()->assignRole(Role::Member->value);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $this->assertSame([], $this->warnings());

        User::factory()->create(['name' => 'Orang Baru'])->assignRole(Role::Admin->value);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $this->assertSame([['Akses Admin diberikan', true]], $this->warnings());
    }
}
