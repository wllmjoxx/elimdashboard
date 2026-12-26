<?php

namespace Tests\Modules\Core;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Core\Support\Branding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BrandingTest extends TestCase
{
    use RefreshDatabase;

    private Church $elim;

    private Church $other;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        app(SyncRolesAndPermissions::class)->handle();
        config(['modules.core.default_church' => 'ggp-elim']);
        $this->elim = Church::query()->create(['name' => 'GGP Elim', 'slug' => 'ggp-elim']);
        $this->other = Church::query()->create(['name' => 'GGP Lain', 'slug' => 'ggp-lain']);
        $this->admin = User::factory()->create(['church_id' => $this->elim->id]);
        $this->admin->assignRole(Role::Admin->value);
    }

    private function upload(Church $church, array $data)
    {
        return $this->actingAs($this->admin)->post(route('core.branding.update', $church), $data);
    }

    public function test_the_app_hears_whether_the_logo_needs_a_dark_ground(): void
    {
        $church = Church::default();
        $picture = function (int $red, int $green, int $blue): string {
            $image = imagecreatetruecolor(80, 80);
            imagefill($image, 0, 0, (int) imagecolorallocate($image, $red, $green, $blue));
            ob_start();
            imagepng($image);

            return (string) ob_get_clean();
        };

        $this->getJson('/api/v1/config')->assertOk()->assertJsonPath('logoUrl', null)->assertJsonPath('logoIsLight', false);

        Storage::disk('public')->put('logos/putih.png', $picture(255, 255, 255));
        $church->forceFill(['logo' => 'logos/putih.png'])->save();
        $this->getJson('/api/v1/config')->assertOk()->assertJsonPath('logoIsLight', true);

        Storage::disk('public')->put('logos/biru.png', $picture(20, 30, 120));
        $church->forceFill(['logo' => 'logos/biru.png'])->save();
        $this->getJson('/api/v1/config')->assertOk()->assertJsonPath('logoIsLight', false);
    }

    public function test_a_white_logo_gets_a_dark_twin_for_light_pages(): void
    {
        $church = Church::default();
        // A white bar and an orange bar on a clear ground.
        $image = imagecreatetruecolor(90, 60);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagefill($image, 0, 0, (int) imagecolorallocatealpha($image, 0, 0, 0, 127));
        imagefilledrectangle($image, 10, 10, 40, 50, (int) imagecolorallocate($image, 255, 255, 255));
        imagefilledrectangle($image, 50, 10, 80, 50, (int) imagecolorallocate($image, 249, 115, 22));
        ob_start();
        imagepng($image);
        $disk = Storage::disk('public');
        $disk->put('branding/logo.png', (string) ob_get_clean());
        $church->forceFill(['logo' => 'branding/logo.png'])->save();

        $this->getJson('/api/v1/config')->assertOk()
            ->assertJsonPath('logoThemed.dark', null)
            ->assertJsonPath('logoThemed.light', fn ($url) => str_contains($url, 'branding/light-'));

        $made = 'branding/light-'.md5('branding/logo.png').'.png';
        $twin = imagecreatefromstring((string) $disk->get($made));
        $at = fn (int $x, int $y) => array_values(imagecolorsforindex($twin, (int) imagecolorat($twin, $x, $y)));
        $this->assertSame([24, 24, 27, 0], $at(25, 30));
        $this->assertSame([249, 115, 22, 0], $at(65, 30));
        $this->assertSame(127, $at(2, 2)[3]);

        // Goes together with the logo.
        Branding::forgetThemed('branding/logo.png');
        $disk->assertMissing($made);

        // Switched off in Admin: the logo stays as it is.
        $church->forceFill(['logo_adaptive' => false])->save();
        $this->getJson('/api/v1/config')->assertJsonPath('logoThemed', ['light' => null, 'dark' => null]);
    }

    public function test_admin_sets_the_logo_and_tab_icon_of_their_branch(): void
    {
        $this->upload($this->elim, [
            'logo' => UploadedFile::fake()->image('logo.png', 900, 300),
            'favicon' => UploadedFile::fake()->image('icon.png', 512, 512),
        ])->assertSessionHasNoErrors();

        $church = $this->elim->fresh();
        Storage::disk('public')->assertExists([$church->logo, $church->favicon]);

        // Every page gets the URLs; visitors see the default branch's logo.
        auth()->logout();
        $page = $this->get(route('home'));
        $page->assertInertia(fn (Assert $p) => $p
            ->where('site.logoUrl', fn ($url) => str_contains($url, $church->logo))
            ->where('site.faviconUrl', fn ($url) => str_contains($url, $church->favicon)));
        $page->assertSee('rel="icon" href="'.Storage::disk('public')->url($church->favicon), false);

        // Removing goes back to the built-in mark and files.
        $this->upload($this->elim, ['remove_logo' => true, 'remove_favicon' => true])->assertSessionHasNoErrors();
        Storage::disk('public')->assertMissing([$church->logo, $church->favicon]);
        $this->get(route('home'))
            ->assertInertia(fn (Assert $p) => $p->where('site.logoUrl', null)->where('site.faviconUrl', null))
            ->assertSee('href="/favicon.ico"', false);
    }

    public function test_pictures_are_checked(): void
    {
        $this->upload($this->elim, [
            'logo' => UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
            'favicon' => UploadedFile::fake()->image('icon.png', 600, 300),
        ])->assertSessionHasErrors(['logo', 'favicon']);

        $this->upload($this->elim, ['logo' => UploadedFile::fake()->image('logo.png', 5000, 1000)])
            ->assertSessionHasErrors('logo');
        $this->assertNull($this->elim->fresh()->logo);
    }

    public function test_only_admins_change_only_their_own_branch(): void
    {
        // Another branch is invisible to a branch admin.
        $this->upload($this->other, ['logo' => UploadedFile::fake()->image('logo.png', 600, 200)])->assertNotFound();

        $member = User::factory()->create(['church_id' => $this->elim->id]);
        $member->assignRole(Role::Member->value);
        $this->actingAs($member)
            ->post(route('core.branding.update', $this->elim), ['remove_logo' => true])
            ->assertForbidden();

        $superadmin = User::factory()->create();
        $superadmin->assignRole(Role::Superadmin->value);
        $this->actingAs($superadmin)
            ->post(route('core.branding.update', $this->other), ['logo' => UploadedFile::fake()->image('logo.png', 600, 200)])
            ->assertSessionHasNoErrors();
        $this->assertNotNull($this->other->fresh()->logo);
    }

    public function test_logo_follows_the_theme_unless_turned_off(): void
    {
        $this->get(route('home'))->assertInertia(fn (Assert $p) => $p->where('site.logoAdaptive', true));

        $this->upload($this->elim, ['logo_adaptive' => '0'])->assertSessionHasNoErrors();
        $this->assertFalse($this->elim->fresh()->logo_adaptive);

        auth()->logout();
        $this->get(route('home'))->assertInertia(fn (Assert $p) => $p->where('site.logoAdaptive', false));
    }

    public function test_uploads_are_redrawn_without_extra_data(): void
    {
        // A JPEG with text appended after the picture data.
        $jpeg = UploadedFile::fake()->image('logo.jpg', 600, 200);
        file_put_contents($jpeg->getRealPath(), file_get_contents($jpeg->getRealPath()).'<script>alert(1)</script>');

        $this->upload($this->elim, ['logo' => $jpeg])->assertSessionHasNoErrors();

        $path = $this->elim->fresh()->logo;
        $this->assertStringEndsWith('.jpg', $path);
        $stored = Storage::disk('public')->get($path);
        $this->assertStringStartsWith("\xFF\xD8", $stored);
        $this->assertStringNotContainsString('<script>', $stored);
    }
}
