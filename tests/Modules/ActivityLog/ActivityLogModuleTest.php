<?php

namespace Tests\Modules\ActivityLog;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\Church;
use App\Modules\Core\Support\UserAgent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ActivityLogModuleTest extends TestCase
{
    use RefreshDatabase;

    private User $superadmin;

    protected function setUp(): void
    {
        parent::setUp();
        app(SyncRolesAndPermissions::class)->handle();
        $this->superadmin = User::factory()->create(['name' => 'Budi']);
        $this->superadmin->assignRole(Role::Superadmin->value);
    }

    private function last(string $action): ?AuditLog
    {
        return AuditLog::query()->where('action', $action)->latest('id')->first();
    }

    public function test_only_people_with_the_permission_can_open_it(): void
    {
        $this->get(route('activity-log.index'))->assertRedirect(route('login'));
        $this->actingAs(User::factory()->create())->get(route('activity-log.index'))->assertForbidden();
        $this->actingAs($this->superadmin)->get(route('activity-log.index'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('activity-log/index'));
    }

    public function test_sign_in_and_failed_sign_in_are_recorded_without_the_password(): void
    {
        $this->post(route('login.store'), ['email' => $this->superadmin->email, 'password' => 'salah-sekali']);
        $failed = $this->last('security.login_failed');
        $this->assertNotNull($failed);
        $this->assertSame($this->superadmin->email, $failed->metadata['email']);
        $this->assertSame($this->superadmin->id, $failed->user_id);
        $this->assertStringNotContainsString('salah-sekali', (string) json_encode($failed->metadata));

        $this->post(route('login.store'), ['email' => $this->superadmin->email, 'password' => 'password']);
        $this->assertSame($this->superadmin->id, $this->last('auth.login')?->user_id);
    }

    public function test_app_sign_ins_are_recorded(): void
    {
        $this->postJson('/api/v1/auth/login', ['email' => $this->superadmin->email, 'password' => 'salah'])->assertUnprocessable();
        $this->assertSame('Aplikasi HP', $this->last('security.login_failed')?->metadata['via']);
    }

    public function test_changes_keep_field_names_but_no_contents(): void
    {
        $user = User::factory()->create(['name' => 'Ani']);
        AuditLog::query()->delete();
        $user->update(['name' => 'Tanpa akun']);
        $this->assertDatabaseCount('audit_logs', 0);

        $this->actingAs($this->superadmin);
        $user->forceFill(['password' => 'rahasia-baru'])->save();
        $log = $this->last('data.updated');
        $this->assertSame(['password'], $log?->metadata['fields']);
        $this->assertStringNotContainsString('rahasia-baru', (string) json_encode($log->metadata));

        $user->assignRole(Role::Admin->value);
        $this->assertSame(['admin'], $this->last('access.role_added')?->metadata['roles']);
        $user->removeRole(Role::Admin->value);
        $this->assertSame(['admin'], $this->last('access.role_removed')?->metadata['roles']);

        $this->get(route('activity-log.index', ['kind' => 'change', 'tanggal' => now('Asia/Jakarta')->toDateString()]))->assertInertia(fn (Assert $page) => $page
            ->where('entries.0.action', 'Mencabut peran')
            ->where('entries.0.user.name', 'Budi'));
    }

    public function test_break_in_attempts_are_recorded_and_limited(): void
    {
        $this->get('/tentang-kami-yang-tidak-ada')->assertNotFound();
        $this->assertNull($this->last('security.probe'));

        foreach (range(1, 9) as $i) {
            $this->get('/wp-login.php?x='.$i)->assertNotFound();
        }

        $this->assertSame(5, AuditLog::query()->where('action', 'security.probe')->count());
        $this->assertSame('/wp-login.php?x=5', $this->last('security.probe')->metadata['path']);

        $this->get('/.env')->assertNotFound();
        $this->get("/cari\x01?q=%3Cscript%3E%FF");
        $this->actingAs(User::factory()->create())->get(route('activity-log.index'))->assertForbidden();
        $this->assertNotNull($this->last('security.forbidden')?->user_id);
        $this->actingAs($this->superadmin)->get(route('activity-log.index', ['kind' => 'security']))
            ->assertInertia(fn (Assert $page) => $page->has('suspects', 1));
    }

    public function test_secrets_in_an_address_are_not_recorded(): void
    {
        Route::get('/rahasia/{token}', fn () => abort(403))->middleware('web');
        $this->get('/rahasia/kode-rahasia')->assertForbidden();
        $this->assertSame('/rahasia/{token}', $this->last('security.forbidden')?->metadata['path']);
    }

    public function test_branch_admins_only_see_their_own_branch(): void
    {
        [$a, $b] = [Church::query()->create(['name' => 'A', 'slug' => 'a']), Church::query()->create(['name' => 'B', 'slug' => 'b'])];
        $admin = User::factory()->create();
        $admin->forceFill(['church_id' => $a->id])->save();
        $admin->assignRole(Role::Admin->value);
        AuditLog::query()->delete();
        AuditLog::query()->create(['church_id' => $b->id, 'action' => 'auth.login']);
        AuditLog::query()->create(['church_id' => null, 'action' => 'security.probe']);
        AuditLog::query()->create(['church_id' => $a->id, 'action' => 'auth.login']);
        // A module that is hidden from branch admins stays hidden here too.
        AuditLog::query()->create(['church_id' => $a->id, 'action' => 'presenter.license.approved']);

        $this->actingAs($admin)->get(route('activity-log.index', ['tanggal' => now('Asia/Jakarta')->toDateString()]))
            ->assertInertia(fn (Assert $page) => $page->has('entries', 2));
        $this->actingAs($this->superadmin)->get(route('activity-log.index', ['tanggal' => now('Asia/Jakarta')->toDateString()]))
            ->assertInertia(fn (Assert $page) => $page->has('entries', 4));
    }

    public function test_days_follow_jakarta_and_hold_their_own_entries(): void
    {
        AuditLog::query()->delete();
        // 23.30 and 00.30 WIB: two days, though one day in UTC.
        foreach (['2026-12-24 16:30:00' => 'auth.login', '2026-12-24 17:30:00' => 'security.probe', '2026-12-24 18:00:00' => 'core.church.updated'] as $at => $action) {
            AuditLog::query()->create(['action' => $action])->forceFill(['created_at' => $at])->save();
        }

        $this->actingAs($this->superadmin)->get(route('activity-log.index'))->assertInertia(fn (Assert $page) => $page
            ->where('entries', null)
            ->has('days.data', 2)
            ->where('days.data.0', ['date' => '2026-12-25', 'logins' => 0, 'security' => 1, 'changes' => 1])
            ->where('days.data.1', ['date' => '2026-12-24', 'logins' => 1, 'security' => 0, 'changes' => 0]));
        $this->get(route('activity-log.index', ['tanggal' => '2026-12-24']))->assertInertia(fn (Assert $page) => $page
            ->has('entries', 1)->where('entries.0.action', 'Masuk'));
        $this->get(route('activity-log.index', ['tanggal' => '2026-13-45']))->assertOk();
    }

    public function test_old_entries_are_removed(): void
    {
        AuditLog::query()->delete();
        AuditLog::query()->create(['action' => 'auth.login'])->forceFill(['created_at' => now()->subDays(400)])->save();
        AuditLog::query()->create(['action' => 'auth.login']);
        $this->artisan('activity-log:prune')->assertSuccessful();
        $this->assertDatabaseCount('audit_logs', 1);
    }

    public function test_devices_are_read_from_the_user_agent(): void
    {
        $this->assertSame('Safari di iOS', UserAgent::describe('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'));
        $this->assertSame('Edge di Windows', UserAgent::describe('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Edg/130.0'));
        $this->assertSame('mobile', UserAgent::parse('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36')['device']);
    }
}
