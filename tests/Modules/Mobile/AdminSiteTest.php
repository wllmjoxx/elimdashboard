<?php

namespace Tests\Modules\Mobile;

use App\Modules\Core\Enums\Role;
use App\Modules\Landing\Database\Seeders\LandingSeeder;
use App\Modules\Landing\Models\HeroVideo;
use App\Modules\Landing\Models\SiteSection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Kelola › Landing page and Cabang & Akses in the app use the website's
 * controllers through /api/v1/kelola.
 */
class AdminSiteTest extends MobileTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        $this->seed(LandingSeeder::class);
    }

    public function test_admin_edits_the_landing_page(): void
    {
        $admin = $this->tokenFor($this->user(Role::Admin));

        $this->getJson('/api/v1/kelola/landing', $admin)->assertOk()->assertJsonPath('sections.0.key', 'hero');
        $this->getJson('/api/v1/kelola/landing/bagian/contact', $admin)->assertOk()->assertJsonPath('section.key', 'contact');

        $this->putJson('/api/v1/kelola/landing/bagian/contact', ['title' => '', 'address' => 'Jl. Damai'], $admin)
            ->assertJsonValidationErrors('title');
        $this->putJson('/api/v1/kelola/landing/bagian/contact', ['title' => 'Hubungi kami', 'address' => 'Jl. Damai'], $admin)
            ->assertOk()->assertJsonStructure(['message']);
        $this->assertSame('Jl. Damai', SiteSection::query()->where('key', 'contact')->sole()->content['address']);

        $this->postJson('/api/v1/kelola/landing/bagian/mission/tampil', ['is_active' => false], $admin)->assertOk();
        $this->assertFalse(SiteSection::query()->where('key', 'mission')->sole()->is_active);

        $this->post('/api/v1/kelola/landing/segmen/segment_1', [
            'title' => 'Selamat datang', 'align' => 'center', 'is_active' => '1',
            'image' => UploadedFile::fake()->image('latar.jpg', 1920, 1080),
        ], [...$admin, 'Accept' => 'application/json'])->assertOk();
        $this->assertNotNull(SiteSection::query()->where('key', 'segment_1')->sole()->content['image']);

        $this->post('/api/v1/kelola/landing/video', [
            'video' => UploadedFile::fake()->create('ibadah.mp4', 2048, 'video/mp4'),
        ], [...$admin, 'Accept' => 'application/json'])->assertOk();
        $video = HeroVideo::query()->sole();
        // The app hides a video with a POST that carries _method=PATCH.
        $this->postJson("/api/v1/kelola/landing/video/{$video->id}", ['_method' => 'PATCH', 'is_active' => false], $admin)->assertOk();
        $this->assertFalse($video->refresh()->is_active);

        $this->postJson('/api/v1/kelola/landing/jadwal', [
            'category' => 'raya', 'name' => 'Ibadah Pagi', 'day' => 0, 'start_time' => '07:00',
        ], $admin)->assertOk();
        $this->getJson('/api/v1/kelola/landing/jadwal', $admin)->assertOk()->assertSee('Ibadah Pagi');
    }

    public function test_admin_sees_own_branch_and_members_are_kept_out(): void
    {
        $admin = $this->tokenFor($this->user(Role::Admin));

        $this->getJson('/api/v1/kelola/cabang', $admin)
            ->assertOk()
            ->assertJsonCount(1, 'churches')
            ->assertJsonPath('churches.0.id', $this->elim->id)
            ->assertJsonPath('canBrand', true);
        $this->post("/api/v1/kelola/cabang/{$this->other->id}/identitas", ['remove_logo' => '1'], [...$admin, 'Accept' => 'application/json'])
            ->assertNotFound();
        $this->post("/api/v1/kelola/cabang/{$this->elim->id}/identitas", [
            'logo' => UploadedFile::fake()->image('logo.png', 600, 200),
        ], [...$admin, 'Accept' => 'application/json'])->assertOk();
        $this->assertNotNull($this->elim->refresh()->logo);

        $member = $this->tokenFor($this->user(Role::Member));
        $this->getJson('/api/v1/kelola/cabang', $member)->assertForbidden();
        $this->getJson('/api/v1/kelola/landing', $member)->assertForbidden();
        $this->putJson('/api/v1/kelola/landing/bagian/contact', ['title' => 'x', 'address' => 'y'], $member)->assertForbidden();

        $this->getJson('/api/v1/auth/me', $admin)
            ->assertJsonPath('user.can.viewCore', true)
            ->assertJsonPath('user.can.manageLanding', true);
    }
}
