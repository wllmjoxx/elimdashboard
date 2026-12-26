<?php

namespace Tests\Modules\Guard;

use App\Models\User;
use App\Modules\Core\Database\Seeders\CoreSeeder;
use App\Modules\Core\Enums\Role;
use App\Modules\Guard\Notifications\DomainWarning;
use App\Modules\Guard\Notifications\FilesChanged;
use App\Modules\Guard\Support\Domain;
use App\Modules\Guard\Support\FileCheck;
use App\Modules\Guard\Support\Guard;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class GuardTest extends TestCase
{
    use RefreshDatabase;

    private string $site;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CoreSeeder::class);
        Notification::fake();
        $this->site = storage_path('framework/testing/guard-'.getmypid());

        foreach (['public/index.php' => 'depan', 'public/.htaccess' => "Aturan\n", 'app/Kode.php' => 'kode', 'storage/app/public/galeri/foto.webp' => 'foto', 'storage/framework/views/a.php' => 'tampilan'] as $path => $text) {
            $this->write($path, $text);
        }

        $list = [];
        foreach (['public/index.php', 'public/.htaccess', 'app/Kode.php'] as $path) {
            $list[$path] = FileCheck::hash($this->site.'/'.$path);
        }
        $this->write('integrity.json', json_encode($list));
        $this->write('app/Lama.php', 'sisa rilis sebelumnya');
        $this->app->setBasePath($this->site);
        $this->app->useStoragePath($this->site.'/storage');
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->site);
        parent::tearDown();
    }

    public function test_a_clean_site_is_quiet(): void
    {
        $this->artisan('guard:check')->assertSuccessful();
        // cPanel writes its PHP version into this file.
        $this->write('public/.htaccess', "Aturan\n\n# php -- BEGIN cPanel-generated handler, do not edit\nAddHandler x\n# php -- END cPanel-generated handler, do not edit\n");
        $this->artisan('guard:check')->assertSuccessful();
        Notification::assertNothingSent();
    }

    public function test_changed_files_and_strangers_are_told_once(): void
    {
        $boss = User::factory()->create();
        $boss->assignRole(Role::Superadmin->value);
        $member = User::factory()->create();
        $this->artisan('guard:check')->assertSuccessful();

        $this->write('public/index.php', 'situs judi');
        $this->write('public/slot.html', 'judi');
        $this->write('app/Lain.php', 'pintu belakang');
        $this->write('storage/app/public/galeri/gambar.php', 'pintu belakang');
        $this->write('public/.user.ini', 'auto_prepend_file=/tmp/x');
        File::delete($this->site.'/app/Kode.php');
        $this->artisan('guard:check')->assertFailed();
        $this->artisan('guard:check')->assertFailed();

        Notification::assertSentToTimes($boss, FilesChanged::class, 1);
        Notification::assertNotSentTo($member, FilesChanged::class);
        Notification::assertSentTo($boss, FilesChanged::class, function (FilesChanged $news) use ($boss) {
            $this->assertEqualsCanonicalizing([
                'Diubah: public/index.php', 'Hilang: app/Kode.php', 'File asing: public/slot.html', 'File asing: app/Lain.php',
                'File asing di folder unggahan: storage/app/public/galeri/gambar.php', 'Menjalankan program lain di setiap halaman: public/.user.ini',
            ], $news->findings);

            return $news->toMail($boss)->subject === 'File situs GGP Elim berubah';
        });

        $this->write('app/Lain2.php', 'satu lagi');
        $this->artisan('guard:check')->assertFailed();
        Notification::assertSentToTimes($boss, FilesChanged::class, 2);
    }

    public function test_the_settings_page_tells_what_needs_attention(): void
    {
        $this->withoutVite();
        User::query()->update(['two_factor_confirmed_at' => now()]);
        $boss = User::factory()->create(['name' => 'Budi']);
        $boss->assignRole(Role::Superadmin->value);
        $lines = fn () => collect($this->actingAs($boss)->get('/settings/cek-keamanan')->assertOk()->inertiaProps('lines'))->keyBy('key');

        $this->assertSame(['warn', 'bad', 'bad', ['Budi']], [$lines()['files']['state'], $lines()['backup']['state'], $lines()['cron']['state'], $lines()['two-factor']['items']]);

        $this->post('/settings/cek-keamanan')->assertSessionHas('status', 'Pemeriksaan selesai, file situs aman.');
        $guard = $this->app->make(Guard::class);
        $guard->beat();
        $this->travel(6)->minutes();
        $guard->beat();
        $boss->forceFill(['two_factor_confirmed_at' => now()])->save();
        $this->assertSame(['good', 'Berjalan tiap 6 menit', 'good'], [$lines()['files']['state'], $lines()['cron']['value'], $lines()['two-factor']['state']]);
        $this->travel(1)->minutes();
        $guard->beat();
        $this->assertSame('good', $lines()['cron']['state']);

        // Mail nobody sends: the queue cron is missing.
        config(['queue.default' => 'database']);
        $this->assertSame('good', $lines()['queue']['state']);
        DB::table('jobs')->insert(['queue' => 'default', 'payload' => '{}', 'attempts' => 0, 'available_at' => now()->subHour()->getTimestamp(), 'created_at' => now()->subHour()->getTimestamp()]);
        $this->assertSame('bad', $lines()['queue']['state']);
        $this->assertStringStartsWith('1 email dan notifikasi tertahan', $lines()['queue']['value']);
        config(['queue.default' => 'sync']);

        $this->write('public/slot.html', 'judi');
        $this->post('/settings/cek-keamanan')->assertRedirect();
        $this->assertSame(['bad', ['File asing: public/slot.html']], [$lines()['files']['state'], $lines()['files']['items']]);
    }

    public function test_a_domain_that_moves_or_a_certificate_that_ends_is_told_once(): void
    {
        config(['app.url' => 'https://ggpelim.test']);
        $boss = User::factory()->create();
        $boss->assignRole(Role::Superadmin->value);
        $domain = new class extends Domain
        {
            public array $ns = ['ns1.hosting.test'];

            public array $ip = ['1.1.1.1'];

            public int $days = 60;

            protected function nameservers(string $host): array
            {
                return $this->ns;
            }

            protected function addresses(string $host): array
            {
                return $this->ip;
            }

            protected function certificateUntil(string $host): ?CarbonImmutable
            {
                return CarbonImmutable::parse('2027-01-01')->addDays($this->days);
            }
        };
        $this->travelTo('2027-01-01');
        $this->assertSame([], $domain->check());

        // The lookup failed for a moment: no alarm, nothing forgotten.
        $domain->ip = [];
        $this->assertSame([], $domain->check());
        $domain->ip = ['6.6.6.6'];
        $this->assertSame(['Alamat server ggpelim.test berubah dari 1.1.1.1 menjadi 6.6.6.6.'], $domain->check());
        $this->assertSame([], $domain->check());

        $domain->days = 5;
        $this->assertSame(['Sertifikat HTTPS ggpelim.test habis pada 6 Januari 2027.'], $domain->check());
        $this->assertSame([], $domain->check());
        Notification::assertSentToTimes($boss, DomainWarning::class, 2);
    }

    private function write(string $path, string $text): void
    {
        File::ensureDirectoryExists(dirname($this->site.'/'.$path));
        File::put($this->site.'/'.$path, $text);
    }
}
