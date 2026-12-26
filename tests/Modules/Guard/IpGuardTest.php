<?php

namespace Tests\Modules\Guard;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Guard\Models\GuardedIp;
use App\Modules\Guard\Support\IpGuard;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class IpGuardTest extends TestCase
{
    use RefreshDatabase;

    private const ATTACKER = '203.0.113.24';

    protected function setUp(): void
    {
        parent::setUp();
        app(SyncRolesAndPermissions::class)->handle();
    }

    private function at(string $ip): static
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $ip]);
    }

    private function user(?Role $role = null): User
    {
        $user = User::factory()->create();

        if ($role !== null) {
            $user->assignRole($role->value);
        }

        return $user;
    }

    private function attack(string $ip = self::ATTACKER, int $times = 3): void
    {
        for ($i = 0; $i < $times; $i++) {
            $this->at($ip)->get('/.env')->assertNotFound();
        }
    }

    /** The right (or a wrong) answer to the puzzle in the session. */
    private function answer(bool $right = true): array
    {
        $puzzle = session('guard.puzzle');
        $points = match ($puzzle['kind']) {
            'slide' => [[$puzzle['answer'] + ($right ? 3 : 40), 0]],
            'pair' => $right ? array_reverse($puzzle['answer']) : [$puzzle['answer'][0], $puzzle['answer'][0]],
            'pictures' => array_map(
                fn (int $cell) => [($cell % 3) * 107 + 50, intdiv($cell, 3) * 107 + 50],
                $right ? $puzzle['answer'] : array_slice($puzzle['answer'], 1),
            ),
        };

        return ['id' => $puzzle['id'], 'points' => $points];
    }

    public function test_looking_for_a_way_in_marks_the_address_and_only_that_one(): void
    {
        $this->attack(times: 2);
        $this->at(self::ATTACKER)->get('/')->assertOk();
        $this->attack(times: 1);

        $this->at(self::ATTACKER)->get('/kegiatan?bulan=1')->assertRedirect(route('guard.verify.show'));
        $this->at('198.51.100.9')->get('/')->assertOk();
        $item = GuardedIp::query()->sole();
        $this->assertSame(['verify', 'all', 1], [$item->state, $item->scope, $item->strikes]);
        $this->assertEqualsWithDelta(30, now()->diffInMinutes($item->until), 1);

        $this->travel(31)->minutes();
        $this->at(self::ATTACKER)->get('/')->assertOk();
        $this->attack();
        $this->assertEqualsWithDelta(360, now()->diffInMinutes($item->refresh()->until), 1);
    }

    public function test_a_person_solves_each_kind_of_puzzle_and_goes_on(): void
    {
        $this->attack();
        $seen = [];

        for ($i = 0; $i < 40 && count($seen) < 3; $i++) {
            $this->flushSession();
            $this->at(self::ATTACKER)->get('/kegiatan?bulan=1');
            $this->get(route('guard.verify.show'))->assertOk()->assertInertia(fn (Assert $page) => $page
                ->component('guard/auth/verify')
                ->has('puzzle.image')
                ->missing('puzzle.answer'));
            $kind = session('guard.puzzle.kind');

            if (isset($seen[$kind])) {
                continue;
            }

            $seen[$kind] = true;
            $this->travel(2)->seconds();
            $pass = $this->post(route('guard.verify.store'), $this->answer())
                ->assertRedirect('/kegiatan?bulan=1')
                ->getCookie(IpGuard::PASS, false);

            // This device goes on, also on the next page; another one does not.
            $this->withUnencryptedCookie(IpGuard::PASS, $pass->getValue())->get('/kegiatan')->assertOk();
            $this->withUnencryptedCookie(IpGuard::PASS, str_repeat('a', 40))->get('/kegiatan')->assertRedirect(route('guard.verify.show'));
            $this->unencryptedCookies = [];
        }

        $this->assertCount(3, $seen);
    }

    public function test_an_answer_counts_once_and_not_too_fast(): void
    {
        $this->attack();
        $this->get('/verifikasi')->assertOk();
        $answer = $this->answer();
        // Faster than anyone can look.
        $this->post('/verifikasi', $answer)->assertSessionHasErrors('points');
        $this->travel(2)->seconds();
        // The same puzzle again, now slowly.
        $this->post('/verifikasi', $answer)->assertSessionHasErrors('points');

        $this->get('/verifikasi');
        $this->travel(2)->seconds();
        $this->post('/verifikasi', $this->answer(false))->assertSessionHasErrors('points');
        // Three misses: luck is not enough, two in a row are needed.
        $this->get('/verifikasi')->assertInertia(fn (Assert $page) => $page->where('steps', 2)->where('step', 1));
        $this->travel(2)->seconds();
        $this->post('/verifikasi', $this->answer())->assertSessionHasNoErrors()->assertCookieMissing(IpGuard::PASS);
        $this->get('/verifikasi')->assertInertia(fn (Assert $page) => $page->where('step', 2));
        $this->travel(2)->seconds();
        $this->post('/verifikasi', $this->answer())->assertCookie(IpGuard::PASS, encrypted: false);
    }

    public function test_the_next_puzzle_is_of_another_kind(): void
    {
        $this->attack();
        $last = null;

        for ($i = 0; $i < 6; $i++) {
            $this->get('/verifikasi')->assertOk();
            $this->assertNotSame($last, $last = session('guard.puzzle.kind'));
        }
    }

    public function test_a_device_that_attacks_again_loses_its_pass(): void
    {
        $this->attack();
        $this->get('/verifikasi');
        $this->travel(2)->seconds();
        $pass = $this->post('/verifikasi', $this->answer())->getCookie(IpGuard::PASS, false)->getValue();
        $this->withUnencryptedCookie(IpGuard::PASS, $pass)->get('/')->assertOk();
        $this->withUnencryptedCookie(IpGuard::PASS, $pass)->get('/wp-login.php');
        $this->withUnencryptedCookie(IpGuard::PASS, $pass)->get('/')->assertRedirect(route('guard.verify.show'));
    }

    public function test_people_with_an_account_and_the_app_are_not_bothered(): void
    {
        $user = $this->user();
        $this->attack();
        $this->getJson('/api/v1/config')->assertOk();
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'password'])->assertOk();
        $this->actingAs($user)->get('/')->assertOk();
    }

    public function test_the_way_back_never_leaves_the_site(): void
    {
        $this->attack();
        $this->call('GET', '//jahat.example/x', server: ['REMOTE_ADDR' => self::ATTACKER]);
        $this->assertStringStartsNotWith('//', (string) session('guard.back', '/'));
    }

    public function test_guessing_many_accounts_asks_on_the_sign_in_pages_only(): void
    {
        $user = $this->user();

        // One forgetful person is no attack.
        for ($i = 0; $i < 12; $i++) {
            app(IpGuard::class)->failedSignIn(self::ATTACKER, $user->email);
        }
        $this->at(self::ATTACKER)->get('/login')->assertOk();

        for ($i = 0; $i < 10; $i++) {
            app(IpGuard::class)->failedSignIn(self::ATTACKER, "orang{$i}@example.com");
        }
        $this->get('/login')->assertRedirect(route('guard.verify.show'));
        $this->post('/login', ['email' => $user->email, 'password' => 'password'])->assertRedirect(route('guard.verify.show'));
        $this->assertGuest();
        $this->get('/')->assertOk();
    }

    public function test_admins_block_trust_and_release_addresses(): void
    {
        $admin = $this->user(Role::Admin);
        $this->at('198.51.100.9')->actingAs($admin);

        $this->post(route('guard.ips.store'), ['ip' => 'bukan-ip', 'state' => 'blocked'])->assertSessionHasErrors('ip');
        $this->post(route('guard.ips.store'), ['ip' => '198.51.100.9', 'state' => 'blocked'])->assertSessionHasErrors('ip');
        $this->post(route('guard.ips.store'), ['ip' => self::ATTACKER, 'state' => 'blocked'])->assertSessionHasNoErrors();
        $this->post(route('guard.ips.store'), ['ip' => '192.0.2.10', 'state' => 'safe', 'label' => 'WiFi gereja'])->assertSessionHasNoErrors();
        $this->post(route('guard.ips.store'), ['ip' => '192.0.2.10', 'state' => 'blocked'])->assertSessionHasErrors('ip');
        $this->assertSame(['guard.ip.blocked', 'guard.ip.trusted'], AuditLog::query()->where('action', 'like', 'guard.ip.%')->pluck('action')->all());

        $this->get('/admin/activity-log?kind=security')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('addresses.current', '198.51.100.9')
            ->where('addresses.marked.0.ip', self::ATTACKER)
            ->where('addresses.safe.0.label', 'WiFi gereja'));

        // Closed for everything, with or without an account.
        $this->at(self::ATTACKER)->get('/')->assertForbidden()->assertSee('sedang diblokir');
        $this->getJson('/api/v1/config')->assertForbidden();
        $this->assertSame(0, AuditLog::query()->where('action', 'security.forbidden')->count());

        $this->at('198.51.100.9')->delete(route('guard.ips.destroy', GuardedIp::query()->where('ip', self::ATTACKER)->sole()))->assertRedirect();
        $this->at(self::ATTACKER)->get('/')->assertOk();

        // Never marked, whatever comes from there.
        auth()->logout();
        $this->attack('192.0.2.10', 6);
        $this->at('192.0.2.10')->get('/')->assertOk();
    }

    public function test_others_cannot_manage_addresses(): void
    {
        $this->post(route('guard.ips.store'), ['ip' => self::ATTACKER, 'state' => 'blocked'])->assertRedirect(route('login'));
        $this->actingAs($this->user(Role::Pastor))->post(route('guard.ips.store'), ['ip' => self::ATTACKER, 'state' => 'blocked'])->assertForbidden();
        $this->assertSame(0, GuardedIp::query()->count());
    }

    public function test_one_ipv6_connection_is_one_address(): void
    {
        $this->assertSame('2001:db8:1:2::/64', IpGuard::key('2001:db8:1:2:aaaa::1'));
        $this->assertSame(IpGuard::key('2001:db8:1:2::9'), IpGuard::key('2001:db8:1:2:ffff::1'));
        $this->assertSame('203.0.113.24', IpGuard::key('::ffff:203.0.113.24'));
        $this->assertSame('', IpGuard::key('kosong'));
    }
}
