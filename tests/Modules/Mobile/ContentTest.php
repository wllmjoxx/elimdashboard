<?php

namespace Tests\Modules\Mobile;

use App\Modules\Announcements\Models\Announcement;
use App\Modules\Devotionals\Enums\DevotionalStatus;
use App\Modules\Devotionals\Models\Devotional;
use App\Modules\Events\Models\Event;
use App\Modules\Landing\Database\Seeders\LandingSeeder;
use App\Modules\Landing\Models\SiteSection;
use Illuminate\Support\Facades\Cache;

class ContentTest extends MobileTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['modules.mobile.push.enabled' => false]);
    }

    public function test_config_describes_the_app_gate_and_forms(): void
    {
        config(['modules.mobile.min_version' => '1.2.0']);

        $this->getJson('/api/v1/config')
            ->assertOk()
            ->assertJsonPath('app.minVersion', '1.2.0')
            ->assertJsonPath('features.prayer', true)
            ->assertJsonPath('captchaSiteKey', null)
            ->assertJsonPath('defaultChurchId', $this->elim->id)
            ->assertJsonCount(8, 'prayer.categories');
    }

    public function test_devotionals_show_only_live_ones_of_the_default_branch(): void
    {
        $this->devotional('Hari ini', $this->elim->id, Devotional::today());
        $this->devotional('Besok', $this->elim->id, Devotional::today()->addDay());
        $this->devotional('Cabang lain', $this->other->id, Devotional::today());

        $this->getJson('/api/v1/devotionals')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Hari ini')
            ->assertJsonPath('meta.total', 1);

        $this->getJson('/api/v1/devotionals/hari-ini')->assertOk()->assertJsonPath('data.body', 'Isi renungan yang cukup panjang.');
        $this->getJson('/api/v1/devotionals/besok')->assertNotFound();
        $this->getJson('/api/v1/devotionals/cabang-lain')->assertNotFound();
    }

    public function test_signed_in_members_see_their_own_branch(): void
    {
        $this->devotional('Elim', $this->elim->id, Devotional::today());
        $this->devotional('Lain', $this->other->id, Devotional::today());

        $headers = $this->tokenFor($this->user(church: $this->other));

        $this->getJson('/api/v1/devotionals', $headers)->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Lain');
    }

    public function test_home_collects_every_section(): void
    {
        $this->devotional('Renungan', $this->elim->id, Devotional::today());
        Event::query()->create(['church_id' => $this->elim->id, 'title' => 'Retret', 'starts_at' => Event::now()->addDays(3)]);
        Announcement::query()->create(['church_id' => $this->elim->id, 'title' => 'Info', 'body' => 'Isi', 'published_on' => Announcement::today()]);

        $this->getJson('/api/v1/home')
            ->assertOk()
            ->assertJsonPath('live.is_live', false)
            ->assertJsonPath('devotional.title', 'Renungan')
            ->assertJsonPath('events.0.title', 'Retret')
            ->assertJsonPath('announcements.0.title', 'Info')
            ->assertHeader('ETag');
    }

    public function test_home_gives_the_picture_behind_the_next_service(): void
    {
        $this->seed(LandingSeeder::class);
        Cache::flush();
        $this->getJson('/api/v1/home')->assertOk()->assertJsonPath('coverUrl', null);

        $hero = SiteSection::query()->where('key', 'hero')->firstOrFail();
        $hero->update(['content' => [...$hero->content, 'background' => ['image' => 'latar/hero.jpg']]]);
        Cache::flush();
        $this->assertStringContainsString('latar/hero.jpg', $this->getJson('/api/v1/home')->json('coverUrl'));

        $schedule = SiteSection::query()->where('key', 'schedule')->firstOrFail();
        $schedule->update(['content' => [...$schedule->content, 'background' => ['image' => 'latar/jadwal.jpg']]]);
        Cache::flush();
        $this->assertStringContainsString('latar/jadwal.jpg', $this->getJson('/api/v1/home')->json('coverUrl'));
    }

    public function test_unchanged_content_answers_not_modified(): void
    {
        $etag = $this->getJson('/api/v1/events')->assertOk()->headers->get('ETag');

        $this->getJson('/api/v1/events', ['If-None-Match' => $etag])->assertStatus(304);
    }

    private function devotional(string $title, int $churchId, $date): Devotional
    {
        $devotional = new Devotional(['title' => $title, 'scripture_ref' => 'Mzm 23:1', 'body' => 'Isi renungan yang cukup panjang.', 'publish_date' => $date]);
        $devotional->church_id = $churchId;
        $devotional->status = DevotionalStatus::Published;
        $devotional->save();

        return $devotional;
    }
}
