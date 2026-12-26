<?php

namespace Tests\Modules\Backup;

use App\Models\User;
use App\Modules\Backup\Support\Backups;
use App\Modules\Backup\Support\Plan;
use App\Modules\Core\Database\Seeders\CoreSeeder;
use App\Modules\Core\Enums\Role;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BackupSettingsTest extends TestCase
{
    use RefreshDatabase;

    private User $boss;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CoreSeeder::class);
        Notification::fake();
        $this->boss = User::factory()->create(['email' => 'boss@gmail.com', 'name' => 'Budi']);
        $this->boss->assignRole(Role::Superadmin->value);
        config(['modules.core.google.client_id' => 'gereja', 'modules.core.google.client_secret' => 'rahasia', 'modules.backup.email' => 'arsip@gmail.com']);
    }

    public function test_only_superadmins_and_admins_and_only_after_google(): void
    {
        $this->get('/settings/cadangan')->assertRedirect(route('login'));
        $pastor = User::factory()->create();
        $pastor->assignRole(Role::Pastor->value);
        $admin = User::factory()->create();
        $admin->assignRole(Role::Admin->value);

        foreach (['/settings/cadangan', '/settings/cek-keamanan'] as $page) {
            $this->actingAs($pastor)->get($page)->assertForbidden();
        }

        $this->post('/settings/cadangan')->assertForbidden();
        $this->actingAs($admin)->get('/settings/cadangan')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('core/settings/google-confirm'));
        $this->actingAs($this->boss)->get('/settings/cadangan')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('core/settings/google-confirm')->missing('history'));
        $this->post('/settings/cadangan')->assertRedirect();
        $this->put('/settings/cadangan/jeda', ['every' => 12])->assertRedirect();
        $this->assertSame([0, 6], [DB::table('backup_runs')->count(), Plan::every()]);
    }

    public function test_the_google_account_must_be_their_own(): void
    {
        $this->actingAs($this->boss);
        $this->confirm(['sub' => '9', 'email' => 'orang@gmail.com'])->assertRedirect('/settings/cadangan');
        $this->get('/settings/cadangan')->assertInertia(fn (Assert $page) => $page->component('core/settings/google-confirm'));
        $this->assertAuthenticatedAs($this->boss);

        $this->confirm(['sub' => '1', 'email' => 'boss@gmail.com'])->assertRedirect('/settings/cadangan');
        $this->get('/settings/cadangan')->assertInertia(fn (Assert $page) => $page->component('backup/settings/index')->where('recipients', ['arsip@gmail.com'])->where('systemSettings', ['backup.index', 'guard.index']));

        // It ends, and it does not pass to who signs in next.
        $other = User::factory()->create();
        $other->assignRole(Role::Superadmin->value);
        $this->actingAs($other)->get('/settings/cadangan')->assertInertia(fn (Assert $page) => $page->component('core/settings/google-confirm'));
        $this->actingAs($this->boss)->travel(16)->minutes();
        $this->get('/settings/cadangan')->assertInertia(fn (Assert $page) => $page->component('core/settings/google-confirm'));

        // Nowhere else to go on to.
        foreach (['https://jahat.test', '//jahat.test', '/settings/../admin'] as $back) {
            $this->get(route('core.google.confirm', ['back' => $back]))->assertSessionHasErrors('back');
        }
    }

    public function test_without_google_the_password_is_asked(): void
    {
        config(['modules.core.google.client_secret' => null]);
        $this->actingAs($this->boss)->get('/settings/cadangan')->assertRedirect(route('password.confirm'));
        $this->withSession(['auth.password_confirmed_at' => time()])->get('/settings/cadangan')
            ->assertInertia(fn (Assert $page) => $page->component('backup/settings/index'));
    }

    public function test_sending_and_the_interval_are_kept_in_the_history(): void
    {
        $this->actingAs($this->boss);
        $this->confirm(['sub' => '1', 'email' => 'boss@gmail.com']);
        $this->mock(Backups::class)->makePartial();
        config(['modules.backup.password' => null]);
        $this->post('/settings/cadangan')->assertRedirect()->assertSessionHas('status', 'Cadangan tidak bisa dibuat. Password cadangan belum diatur di server.');
        $this->put('/settings/cadangan/jeda', ['every' => 5])->assertSessionHasErrors('every');
        $this->put('/settings/cadangan/jeda', ['every' => 12])->assertRedirect();
        $this->assertSame(12, Plan::every());

        $this->get('/settings/cadangan')->assertInertia(fn (Assert $page) => $page
            ->where('every', 12)
            ->has('history', 1)
            ->where('history.0.by', 'Budi')
            ->where('history.0.result', 'no-password'));
    }

    public function test_the_plan_follows_the_clock_in_jakarta(): void
    {
        config(['modules.backup.password' => 'sandi cadangan 123']);
        $event = collect(app(Schedule::class)->events())->first(fn ($event) => str_contains((string) $event->command, 'backup:database'));
        $hours = function (int $every) use ($event): array {
            Plan::choose($every);
            $due = [];
            for ($hour = 0; $hour < 24; $hour++) {
                $this->travelTo(now('Asia/Jakarta')->setDate(2026, 12, 26)->setTime($hour, Plan::MINUTE));
                if ($event->isDue($this->app) && $event->filtersPass($this->app)) {
                    $due[] = $hour;
                }
            }

            return $due;
        };

        $this->assertSame([0, 6, 12, 18], $hours(6));
        $this->assertSame([0, 12], $hours(12));
        $this->assertSame([0], $hours(24));
        $this->assertCount(8, $hours(3));
        Plan::choose(6);
        $this->travelTo('2026-12-26 05:11:00');
        $this->assertSame('2026-12-26 18:10', Plan::next()->format('Y-m-d H:i'));
    }

    private function confirm(array $claims)
    {
        $to = $this->get(route('core.google.confirm', ['back' => '/settings/cadangan']))->headers->get('Location');
        parse_str((string) parse_url($to, PHP_URL_QUERY), $query);
        $body = base64_encode(json_encode(['iss' => 'https://accounts.google.com', 'aud' => 'gereja', 'exp' => now()->addHour()->getTimestamp(), 'nonce' => $query['nonce'], 'email_verified' => true, 'name' => 'x', ...$claims]));
        Http::swap(new Factory);
        Http::fake(['oauth2.googleapis.com/token' => Http::response(['id_token' => 'a.'.rtrim(strtr($body, '+/', '-_'), '=').'.b'])]);

        return $this->get(route('core.google.callback', ['state' => $query['state'], 'code' => 'kode']));
    }
}
