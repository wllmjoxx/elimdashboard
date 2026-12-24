<?php

namespace Tests\Modules\AppDownload;

use App\Models\User;
use App\Modules\AppDownload\Models\AppRelease;
use App\Modules\AppDownload\Support\ApkManifest;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Support\Modules\ModuleRegistry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AppDownloadModuleTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        app(SyncRolesAndPermissions::class)->handle();
        config(['modules.core.default_church' => 'ggp-elim']);
        $church = Church::query()->create(['name' => 'GGP Elim', 'slug' => 'ggp-elim']);
        $this->admin = User::factory()->create(['church_id' => $church->id]);
        $this->admin->assignRole(Role::Admin->value);
    }

    private function apk(string $name = 'app.apk', string $content = "PK\x03\x04 apk"): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, $content);
    }

    /** A real ZIP whose binary AndroidManifest.xml says versionName. */
    private function apkWithVersion(string $version): UploadedFile
    {
        $strings = ['versionName', 'manifest', $version];
        $offsets = '';
        $data = '';
        foreach ($strings as $string) {
            $offsets .= pack('V', strlen($data));
            $data .= pack('v', strlen($string)).mb_convert_encoding($string, 'UTF-16LE').pack('v', 0);
        }
        $data = str_pad($data, (int) ceil(strlen($data) / 4) * 4, "\0");
        $pool = pack('vvVVVVVV', 0x0001, 28, 28 + strlen($offsets) + strlen($data), count($strings), 0, 0, 28 + strlen($offsets), 0).$offsets.$data;
        $map = pack('vvVV', 0x0180, 8, 12, 0x0101021C);
        $attribute = pack('VVVvCCV', 0xFFFFFFFF, 0, 2, 8, 0, 0x03, 2);
        $element = pack('vvVVV', 0x0102, 16, 36 + strlen($attribute), 1, 0xFFFFFFFF)
            .pack('VVvvvvvv', 0xFFFFFFFF, 1, 20, 20, 1, 0, 0, 0).$attribute;
        $body = $pool.$map.$element;
        $xml = pack('vvV', 0x0003, 8, 8 + strlen($body)).$body;

        $path = tempnam(sys_get_temp_dir(), 'apk');
        $zip = new \ZipArchive;
        $zip->open($path, \ZipArchive::OVERWRITE);
        $zip->addFromString('AndroidManifest.xml', $xml);
        $zip->close();

        return UploadedFile::fake()->createWithContent('app.apk', (string) file_get_contents($path));
    }

    public function test_the_typed_version_must_match_the_apk_and_not_go_back(): void
    {
        // Keep the fake file alive: it is deleted with its object.
        $apk = $this->apkWithVersion('1.2.0');
        $this->assertSame('1.2.0', ApkManifest::versionName($apk->getRealPath()));
        $plain = $this->apk();
        $this->assertNull(ApkManifest::versionName($plain->getRealPath()));

        $this->actingAs($this->admin)
            ->post(route('app-download.upload'), ['version' => '1.3.0', 'file' => $this->apkWithVersion('1.2.0')])
            ->assertSessionHasErrors(['version' => 'Versi di dalam APK ini 1.2.0, bukan 1.3.0. Isi 1.2.0, atau unggah APK yang benar.']);
        $this->assertNull(AppRelease::current());

        $this->actingAs($this->admin)
            ->post(route('app-download.upload'), ['version' => '1.2.0', 'file' => $this->apkWithVersion('1.2.0')])
            ->assertSessionHasNoErrors();

        $this->actingAs($this->admin)
            ->post(route('app-download.upload'), ['version' => '1.1.0', 'file' => $this->apkWithVersion('1.1.0')])
            ->assertSessionHasErrors('version');
        $this->assertSame('1.2.0', AppRelease::current()->version);
    }

    private function uploadRelease(string $version = '1.0.0', bool $required = false): void
    {
        $this->actingAs($this->admin)
            ->post(route('app-download.upload'), ['version' => $version, 'required' => $required, 'file' => $this->apk()])
            ->assertSessionHasNoErrors();
    }

    public function test_module_is_registered(): void
    {
        $this->assertNotNull(app(ModuleRegistry::class)->find('app-download'));
    }

    public function test_public_page_works_without_an_apk(): void
    {
        $this->get(route('app-download.public.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('app-download/public/index')->where('release', null));

        $this->get(route('app-download.public.download'))->assertNotFound();
    }

    public function test_anyone_downloads_the_uploaded_apk(): void
    {
        $this->uploadRelease('1.2.0');
        auth()->logout();

        $this->get(route('app-download.public.index'))
            ->assertInertia(fn (Assert $page) => $page->where('release.version', '1.2.0'));

        $this->get(route('app-download.public.download'))
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.android.package-archive')
            ->assertDownload('ggp-elim-1.2.0.apk');

        $this->assertSame(1, AppRelease::current()->downloads);
    }

    public function test_only_real_apk_files_are_accepted_and_the_old_one_is_replaced(): void
    {
        $this->actingAs($this->admin)
            ->post(route('app-download.upload'), ['version' => '1.0.0', 'file' => $this->apk('app.apk', 'not a zip')])
            ->assertSessionHasErrors('file');
        $this->actingAs($this->admin)
            ->post(route('app-download.upload'), ['version' => '1.0.0', 'file' => $this->apk('app.php')])
            ->assertSessionHasErrors('file');
        $this->actingAs($this->admin)
            ->post(route('app-download.upload'), ['version' => '../1', 'file' => $this->apk()])
            ->assertSessionHasErrors('version');

        $this->uploadRelease('1.0.0');
        $old = AppRelease::current();
        $this->uploadRelease('1.1.0');

        $this->assertSame(1, AppRelease::query()->count());
        $this->assertSame('1.1.0', AppRelease::current()->version);
        Storage::disk('local')->assertMissing($old->path);
        Storage::disk('local')->assertExists(AppRelease::current()->path);
    }

    public function test_the_app_is_told_about_new_and_required_versions(): void
    {
        config([
            'modules.mobile.min_version' => '1.0.0',
            'modules.mobile.latest_version' => '1.0.0',
            'modules.mobile.store_urls.android' => null,
        ]);

        $this->uploadRelease('1.1.0');
        $this->getJson('/api/v1/config')
            ->assertJsonPath('app.latestVersion', '1.1.0')
            ->assertJsonPath('app.minVersion', '1.0.0')
            ->assertJsonPath('app.storeUrls.android', route('app-download.public.download'));

        $this->uploadRelease('1.2.0', required: true);
        $this->getJson('/api/v1/config')
            ->assertJsonPath('app.latestVersion', '1.2.0')
            ->assertJsonPath('app.minVersion', '1.2.0');
    }

    public function test_members_cannot_open_the_admin_page_or_upload(): void
    {
        $member = User::factory()->create();
        $member->assignRole(Role::Member->value);

        $this->actingAs($member)->get(route('app-download.index'))->assertForbidden();
        $this->actingAs($member)
            ->post(route('app-download.upload'), ['version' => '1.0.0', 'file' => $this->apk()])
            ->assertForbidden();
        $this->assertSame(0, AppRelease::query()->count());
    }

    public function test_admin_page_shows_the_current_apk(): void
    {
        $this->uploadRelease('2.0.0');

        $this->actingAs($this->admin)
            ->get(route('app-download.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('app-download/index')
                ->where('release.version', '2.0.0')
                ->where('release.downloads', 0));
    }
}
