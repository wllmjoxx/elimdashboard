<?php

namespace Tests\Modules\Analytics;

use App\Models\User;
use App\Modules\Core\Database\Seeders\CoreSeeder;
use App\Modules\Core\Enums\Role;
use App\Modules\Mobile\Support\MobileTokens;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Tests\TestCase;

class AnalyticsModuleTest extends TestCase
{
    use RefreshDatabase;

    private const PHONE = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

    public function test_only_people_with_the_right_see_the_statistics(): void
    {
        $this->get(route('analytics.index'))->assertRedirect(route('login'));
        $this->actingAs(User::factory()->create())->get(route('analytics.index'))->assertForbidden();
        $this->actingAs($this->viewer())->get(route('analytics.index'))->assertOk();
    }

    public function test_a_visit_is_counted_with_its_pages_time_and_device_but_no_address(): void
    {
        $this->travelTo('2026-12-26 03:00:00');
        $this->beat(['event' => 'view', 'path' => '/', 'title' => 'Beranda - GGP Elim', 'referrer' => 'https://www.google.com/search?q=rahasia', 'network' => 'wifi'])->assertNoContent();
        $this->travel(30)->seconds();
        $this->beat(['event' => 'ping', 'path' => '/']);
        $this->beat(['event' => 'view', 'path' => '/kegiatan', 'title' => 'Kegiatan - GGP Elim']);
        // Away for ten minutes: the same visit, but no time added.
        $this->travel(10)->minutes();
        $this->beat(['event' => 'ping', 'path' => '/kegiatan']);

        $visit = DB::table('analytics_visits')->sole();
        $this->assertSame([2, 30, '/kegiatan', 'Kegiatan', 'Google', 'mobile', 'SM-A155F', 'Android', 'Chrome'], [(int) $visit->views, (int) $visit->seconds, $visit->page, $visit->page_title, $visit->source, $visit->device, $visit->model, $visit->os, $visit->browser]);
        $this->assertSame([30, 0], DB::table('analytics_views')->orderBy('id')->pluck('seconds')->map(fn ($s) => (int) $s)->all());
        $this->assertStringNotContainsString('127.0.0.1', json_encode($visit));
        $this->assertStringNotContainsString('rahasia', json_encode($visit));

        $this->actingAs($this->viewer())->get(route('analytics.index', ['periode' => 'today']))->assertInertia(fn (Assert $page) => $page
            ->has('online', 1)
            ->where('online.0.model', 'SM-A155F')
            ->where('report.summary.visitors', 1)
            ->where('report.summary.engaged', 100)
            ->where('report.series.10.views', 2)
            ->where('report.pages.0.count', 1));

        // Half an hour of silence ends it.
        auth()->logout();
        $this->travel(31)->minutes();
        $this->beat(['event' => 'view', 'path' => '/']);
        $this->assertSame(2, DB::table('analytics_visits')->count());
        $this->assertSame(1, DB::table('analytics_visits')->distinct()->count('visitor'));

        foreach (['daily', 'weekly', 'monthly'] as $period) {
            $this->actingAs($this->viewer())->get(route('analytics.index', ['periode' => $period]))
                ->assertInertia(fn (Assert $page) => $page->where('report.summary.visits', 2)->where('report.series', fn ($bars) => collect($bars)->last()['visits'] === 2));
        }
    }

    public function test_addresses_with_ids_codes_or_nonsense_are_not_kept(): void
    {
        $user = User::factory()->create(['name' => 'Rahasia Sekali']);
        $this->actingAs($user);
        $this->beat(['event' => 'view', 'path' => '/reset-password/kode-rahasia?email=a@b.c', 'title' => 'Reset']);
        $this->beat(['event' => 'view', 'path' => '/settings/profile', 'title' => 'Rahasia Sekali']);
        $this->beat(['event' => 'view', 'path' => '/tidak/ada/<script>', 'title' => 'x'])->assertNoContent();

        $kept = DB::table('analytics_views')->get()->toJson();
        $this->assertSame(['/reset-password/{token}', '/settings/profile'], DB::table('analytics_views')->pluck('page')->all());
        $this->assertStringNotContainsString('Rahasia', $kept);
        $this->assertStringNotContainsString('kode-rahasia', $kept);
        $this->assertSame($user->id, (int) DB::table('analytics_visits')->sole()->user_id);
    }

    public function test_bots_are_left_out_and_bad_input_is_refused(): void
    {
        $this->withHeader('User-Agent', 'Googlebot/2.1')->postJson(route('analytics.beat'), ['event' => 'view', 'path' => '/'])->assertNoContent();
        $this->assertSame(0, DB::table('analytics_visits')->count());

        $this->beat(['event' => 'hack', 'path' => '/'])->assertUnprocessable();
        $this->beat(['event' => 'view', 'path' => '/', 'screen' => '<b>'])->assertUnprocessable();
    }

    public function test_signing_in_goes_on_with_the_same_visit(): void
    {
        $this->beat(['event' => 'view', 'path' => '/login']);
        $user = User::factory()->create();
        $this->actingAs($user)->beat(['event' => 'view', 'path' => '/dashboard']);

        $visit = DB::table('analytics_visits')->sole();
        $this->assertSame([$user->id, 2], [(int) $visit->user_id, (int) $visit->views]);
    }

    public function test_an_open_tab_does_not_keep_an_idle_staff_session(): void
    {
        config(['modules.core.staff_idle_minutes' => 30]);
        $this->seed(CoreSeeder::class);
        $user = User::factory()->create();
        $user->syncRoles([Role::Admin->value]);
        $this->actingAs($user)->get(route('profile.edit'))->assertOk();

        foreach (range(1, 4) as $_) {
            $this->travel(10)->minutes();
            $this->withHeader('X-Background', '1')->postJson(route('analytics.beat'), ['event' => 'ping', 'path' => '/dashboard']);
        }

        $this->withoutHeader('X-Background')->get(route('profile.edit'))->assertRedirect(route('login'));
    }

    public function test_one_address_cannot_flood_the_table(): void
    {
        RateLimiter::increment('analytics:new:'.sha1('127.0.0.1'), 3600, 600);
        $this->beat(['event' => 'view', 'path' => '/'])->assertNoContent();
        $this->assertSame(0, DB::table('analytics_visits')->count());
    }

    public function test_names_and_emails_are_half_starred_out(): void
    {
        $user = User::factory()->create(['name' => 'Andrew Wijaya', 'email' => 'andrew.w@mail.test']);
        $this->actingAs($user)->beat(['event' => 'view', 'path' => '/kegiatan']);

        $this->actingAs($this->viewer())->get(route('analytics.index'))
            ->assertInertia(fn (Assert $page) => $page->where('online.0.name', 'And*** Wij***')->where('online.0.email', 'andr****@mail.test'))
            ->assertDontSee('andrew.w@mail.test');
    }

    public function test_the_app_counts_with_or_without_an_account(): void
    {
        $body = ['event' => 'view', 'path' => '/kegiatan/[slug]', 'model' => 'Redmi 13C', 'os' => 'Android 14', 'version' => '1.3.0'];
        $this->postJson('/api/v1/kunjungan', $body)->assertNoContent();
        $user = User::factory()->create();
        $this->postJson('/api/v1/kunjungan', $body, ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($user, 'HP')['token']])->assertNoContent();

        $this->assertSame($user->id, (int) DB::table('analytics_visits')->sole()->user_id);
        $this->assertSame(['Aplikasi HP'], DB::table('analytics_visits')->distinct()->pluck('source')->all());
        $this->beat(['event' => 'view', 'path' => '/kegiatan']);
        foreach (['app' => ['1.3.0', 1], 'web' => [null, 1], 'semua' => [null, 2]] as $channel => [$version, $visits]) {
            $this->actingAs($this->viewer())->get(route('analytics.index', ['periode' => 'today', 'kanal' => $channel]))->assertInertia(fn (Assert $page) => $page
                ->has('online', $visits)->where('report.summary.visits', $visits)
                ->where('report.pages', fn ($pages) => count($pages) === $visits)
                ->when($version !== null, fn (Assert $page) => $page->where('report.versions.0.label', $version)));
        }
        $this->assertSame('app:/kegiatan/[slug]', DB::table('analytics_views')->first()->page);
    }

    public function test_names_and_old_visits_are_removed(): void
    {
        $user = User::factory()->create();
        foreach ([10, 40, 500] as $days) {
            DB::table('analytics_visits')->insert(['visitor' => str_repeat('a', 32), 'user_id' => $user->id, 'started_at' => now()->subDays($days), 'last_seen_at' => now()->subDays($days), 'page' => '/', 'device' => 'mobile', 'os' => 'Android', 'browser' => 'Chrome']);
        }

        $this->artisan('analytics:prune')->assertSuccessful();
        $this->assertSame([$user->id, null], DB::table('analytics_visits')->orderByDesc('started_at')->pluck('user_id')->map(fn ($id) => $id === null ? null : (int) $id)->all());
    }

    public function test_a_broken_city_download_keeps_the_old_file(): void
    {
        $file = storage_path('framework/testing/geo/city.mmdb');
        config(['modules.analytics.geo_file' => $file]);
        @mkdir(dirname($file), 0777, true);
        file_put_contents($file, 'lama');
        Http::fake(['download.db-ip.com/*' => Http::response((string) gzencode('bukan database'))]);

        $this->artisan('analytics:update-geo')->assertFailed();
        $this->assertSame('lama', file_get_contents($file));
        $this->assertCount(1, (array) glob(dirname($file).'/*'));
    }

    private function beat(array $data)
    {
        return $this->withHeader('User-Agent', self::PHONE)->postJson(route('analytics.beat'), $data + ['model' => 'SM-A155F', 'screen' => '412x915']);
    }

    private function viewer(): User
    {
        $user = User::factory()->create();
        $user->givePermissionTo(Permission::findOrCreate('analytics.view'));

        return $user;
    }
}
