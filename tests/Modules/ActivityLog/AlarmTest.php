<?php

namespace Tests\Modules\ActivityLog;

use App\Models\User;
use App\Modules\ActivityLog\Notifications\SecurityAlert;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    public function test_guessing_a_password_warns_once(): void
    {
        $member = User::factory()->create(['email' => 'maria@example.com']);

        for ($i = 0; $i < 9; $i++) {
            // From many addresses: still one account.
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
                ->postJson('/api/v1/auth/login', ['email' => $member->email, 'password' => "tebak{$i}"]);
        }

        $this->assertSame([['Percobaan masuk berulang', true]], $this->warnings());
        Notification::assertNotSentTo($member, SecurityAlert::class);
        $this->assertStringContainsString('maria@example.com', Notification::sent($this->boss, SecurityAlert::class)[0]->body);
    }

    public function test_attacks_ring_the_bell_at_once_and_mail_when_they_go_on(): void
    {
        $this->get('/wp-login.php')->assertNotFound();
        $this->assertSame([['Percobaan serangan', false]], $this->warnings());

        for ($i = 0; $i < 20; $i++) {
            $this->get("/.env?{$i}")->assertNotFound();
        }

        $this->assertSame([['Percobaan serangan', false], ['Percobaan serangan berulang', true]], $this->warnings());
        $this->get('/halaman-salah-ketik')->assertNotFound();
        $this->assertCount(2, $this->warnings());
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
