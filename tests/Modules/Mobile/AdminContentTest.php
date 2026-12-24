<?php

namespace Tests\Modules\Mobile;

use App\Modules\Core\Enums\Role;
use App\Modules\Devotionals\Models\Devotional;
use App\Modules\Gallery\Models\Album;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * The app's "Kelola" screens call the website's admin controllers through
 * /api/v1/kelola (MobileApi::webRoutes): same rules, answered as JSON.
 */
class AdminContentTest extends MobileTestCase
{
    public function test_admin_lists_and_saves_devotionals_as_json(): void
    {
        $admin = $this->user(Role::Admin);
        $headers = $this->tokenFor($admin);

        $this->getJson('/api/v1/kelola/renungan', $headers)
            ->assertOk()
            ->assertJsonStructure(['tab', 'tabs', 'devotionals' => ['data'], 'canCreate'])
            ->assertJsonMissingPath('auth')
            ->assertHeaderMissing('Set-Cookie');

        $this->postJson('/api/v1/kelola/renungan', ['title' => ''], $headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'body']);

        $this->postJson('/api/v1/kelola/renungan', [
            'title' => 'Terang dunia',
            'scripture_ref' => 'Matius 5:14',
            'body' => 'Isi renungan.',
            'publish_date' => now()->toDateString(),
            'publish' => true,
        ], $headers)->assertOk()->assertJson(['message' => 'Renungan diterbitkan.']);

        $this->assertSame('published', Devotional::query()->where('title', 'Terang dunia')->value('status')->value);
        $this->assertDatabaseCount('sessions', 0);
    }

    public function test_the_same_policies_apply_as_on_the_website(): void
    {
        $servant = $this->user(Role::Servant);
        $member = $this->user(Role::Member);
        $draft = Devotional::query()->create(['title' => 'Draf', 'scripture_ref' => 'Yoh 1:1', 'body' => 'x', 'publish_date' => now()->toDateString(), 'created_by' => $servant->id]);

        // Servants write drafts but cannot publish; members see nothing.
        $this->getJson('/api/v1/kelola/renungan', $this->tokenFor($servant))->assertOk();
        $this->postJson("/api/v1/kelola/renungan/{$draft->id}/terbitkan", [], $this->tokenFor($servant))->assertForbidden();
        $this->getJson('/api/v1/kelola/renungan', $this->tokenFor($member))->assertForbidden();
        $this->getJson('/api/v1/kelola/kegiatan', $this->tokenFor($member))->assertForbidden();
        $this->getJson('/api/v1/kelola/renungan')->assertUnauthorized();
    }

    public function test_admin_uploads_photos_to_an_album_from_the_app(): void
    {
        Storage::fake(config('modules.gallery.disk'));
        $headers = $this->tokenFor($this->user(Role::Admin));

        $this->postJson('/api/v1/kelola/galeri', ['title' => 'Natal 2026', 'is_active' => true], $headers)->assertOk();
        $album = Album::query()->where('title', 'Natal 2026')->firstOrFail();

        $this->post("/api/v1/kelola/galeri/{$album->id}/foto", ['photos' => [UploadedFile::fake()->image('a.jpg', 800, 600)]], ['Accept' => 'application/json', ...$headers])
            ->assertOk()
            ->assertJson(['message' => '1 foto diunggah.']);

        $this->getJson("/api/v1/kelola/galeri/{$album->id}", $headers)->assertOk()->assertJsonCount(1, 'photos');

        // Second photo moved in front of the first.
        $this->post("/api/v1/kelola/galeri/{$album->id}/foto", ['photos' => [UploadedFile::fake()->image('b.jpg', 800, 600)]], ['Accept' => 'application/json', ...$headers])->assertOk();
        $last = $album->photos()->get()->last();
        $this->postJson("/api/v1/kelola/galeri/{$album->id}/foto/{$last->id}/pindah", ['direction' => 'up'], $headers)->assertOk();
        $this->getJson("/api/v1/kelola/galeri/{$album->id}", $headers)->assertJsonPath('photos.0.id', $last->id);

        $this->putJson('/api/v1/kelola/galeri/sumber', ['source' => 'instagram'], $headers)->assertJsonValidationErrors('token');
        $this->putJson('/api/v1/kelola/galeri/sumber', ['source' => 'manual'], $headers)->assertOk()->assertJsonPath('message', 'Galeri menampilkan album yang diunggah di sini.');
    }
}
