<?php

namespace Tests\Modules\Landing;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Landing\Database\Seeders\LandingSeeder;
use App\Modules\Landing\Models\SiteSection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SectionBackgroundTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        $this->seed(LandingSeeder::class);
        app(SyncRolesAndPermissions::class)->handle();
        $this->admin = User::factory()->create();
        $this->admin->assignRole(Role::Admin->value);
    }

    public function test_admin_sets_and_removes_a_section_background(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/landing/sections/events/latar', [
                'image' => UploadedFile::fake()->image('latar.jpg', 1920, 1080),
                'overlay' => 70,
            ])
            ->assertSessionHasNoErrors();

        $background = SiteSection::query()->where('key', 'events')->firstOrFail()->content['background'];
        Storage::disk('public')->assertExists($background['image']);
        $this->assertSame(70, $background['overlay']);

        // Visitors get the picture's URL and darkness, not the storage path.
        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->where('sections.1.key', 'events')
            ->where('sections.1.content.background_url', Storage::disk('public')->url($background['image']))
            ->where('sections.1.content.background_overlay', 70)
            ->missing('sections.1.content.background'));

        // Only the darkness changes; the picture stays.
        $this->actingAs($this->admin)
            ->post('/admin/landing/sections/events/latar', ['overlay' => 40])
            ->assertSessionHasNoErrors();
        $this->assertSame($background['image'], SiteSection::query()->where('key', 'events')->firstOrFail()->content['background']['image']);

        // Editing the section's text keeps the background.
        $this->actingAs($this->admin)->get('/admin/landing/sections/events')
            ->assertInertia(fn (Assert $page) => $page->where('section.background.overlay', 40));

        $this->actingAs($this->admin)->delete('/admin/landing/sections/events/latar')->assertSessionHasNoErrors();
        Storage::disk('public')->assertMissing($background['image']);
        $this->assertArrayNotHasKey('background', SiteSection::query()->where('key', 'events')->firstOrFail()->content);
    }

    public function test_background_upload_is_checked_and_limited_to_admins(): void
    {
        // Too small, not an image, darkness out of range.
        $this->actingAs($this->admin)
            ->post('/admin/landing/sections/hero/latar', [
                'image' => UploadedFile::fake()->image('kecil.jpg', 400, 300),
                'overlay' => 95,
            ])
            ->assertSessionHasErrors(['image', 'overlay']);
        $this->actingAs($this->admin)
            ->post('/admin/landing/sections/hero/latar', [
                'image' => UploadedFile::fake()->create('latar.php', 10, 'text/x-php'),
                'overlay' => 60,
            ])
            ->assertSessionHasErrors('image');

        // Sections that are not on the homepage have no background.
        $this->actingAs($this->admin)
            ->post('/admin/landing/sections/privacy/latar', ['overlay' => 60])
            ->assertNotFound();

        // Members and guests cannot change it.
        $member = User::factory()->create();
        $this->actingAs($member)
            ->post('/admin/landing/sections/hero/latar', ['overlay' => 60])
            ->assertForbidden();
        $this->actingAs($member)->delete('/admin/landing/sections/hero/latar')->assertForbidden();
        auth()->logout();
        $this->post('/admin/landing/sections/hero/latar', ['overlay' => 60])->assertRedirect(route('login'));
    }
}
