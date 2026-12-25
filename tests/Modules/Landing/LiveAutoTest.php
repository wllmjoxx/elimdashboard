<?php

namespace Tests\Modules\Landing;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Landing\Database\Seeders\LandingSeeder;
use App\Modules\Landing\Models\SiteSection;
use App\Modules\Landing\Support\LiveStream;
use App\Modules\Landing\Support\YoutubeChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class LiveAutoTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    /** @var list<array{width: int, height: int}> Shapes oEmbed answers next. */
    private array $shapes = [];

    protected function setUp(): void
    {
        parent::setUp();
        app(SyncRolesAndPermissions::class)->handle();
        $this->seed(LandingSeeder::class);
        $this->admin = User::factory()->create();
        $this->admin->assignRole(Role::Admin->value);
        // The frame's shape comes from oEmbed; 16:9 unless a test says otherwise.
        Http::fake(['www.youtube.com/oembed*' => fn () => Http::response(array_shift($this->shapes) ?? ['width' => 200, 'height' => 113])]);
    }

    private function page(string $state, string $id = 'abcdefghijk', int $startsAt = 0): string
    {
        $flags = match ($state) {
            'live' => '"isLiveNow":true,"liveBroadcastDetails":{"isLiveNow":true,"startTimestamp":"2026-12-27T02:00:00+00:00"}',
            'upcoming' => '"isUpcoming":true,"scheduledStartTime":"'.$startsAt.'","liveBroadcastDetails":{"isLiveNow":false,"startTimestamp":"'.date('c', $startsAt).'"}',
            'ended' => '"liveBroadcastDetails":{"isLiveNow":false,"startTimestamp":"2026-12-27T02:00:00+00:00","endTimestamp":"2026-12-27T04:00:00+00:00"}',
            default => '',
        };

        return '<html><head><link rel="canonical" href="https://www.youtube.com/watch?v='.$id.'"><meta name="title" content="Ibadah Raya &amp; Natal"></head><body><script>var x={'.$flags.'};</script></body></html>';
    }

    private function live(): array
    {
        return SiteSection::query()->where('key', 'hero')->first()->content['live'] ?? [];
    }

    public function test_channel_links_are_understood(): void
    {
        $this->assertSame('https://www.youtube.com/@ggpelim/live', YoutubeChannel::liveUrl('@ggpelim'));
        $this->assertSame('https://www.youtube.com/@ggpelim/live', YoutubeChannel::liveUrl('https://www.youtube.com/@ggpelim/streams'));
        $this->assertSame('https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv/live', YoutubeChannel::liveUrl('https://youtube.com/channel/UCabcdefghijklmnopqrstuv'));
        $this->assertNull(YoutubeChannel::liveUrl('https://evil.test/@ggpelim'));
        $this->assertNull(YoutubeChannel::liveUrl('http://www.youtube.com/@ggpelim'));
        $this->assertNull(YoutubeChannel::liveUrl('https://www.youtube.com/watch?v=abcdefghijk'));
    }

    public function test_automatic_mode_follows_the_channel(): void
    {
        $start = now()->addDays(2)->timestamp;
        Http::fakeSequence('www.youtube.com/@ggpelim/live')
            ->push($this->page('upcoming', 'abcdefghijk', $start))
            ->push($this->page('live'))
            ->push($this->page('live'))
            ->push('<html><link rel="canonical" href="https://www.youtube.com/@ggpelim"></html>');

        $this->actingAs($this->admin)
            ->put('/admin/landing/live', ['mode' => 'auto', 'channel' => 'https://www.youtube.com/@ggpelim'])
            ->assertSessionHasNoErrors();

        $live = $this->live();
        $this->assertSame('auto', $live['mode']);
        $this->assertFalse($live['is_live']);
        $this->assertNotNull(LiveStream::upcomingAt($live));
        $upcoming = LiveStream::present($live)['upcoming'];
        $this->assertSame('Ibadah Raya & Natal', $upcoming['title']);
        $this->assertStringContainsString('i.ytimg.com/vi/abcdefghijk/', $upcoming['thumbnail']);

        $this->artisan('landing:check-live')->assertSuccessful();
        $live = $this->live();
        $this->assertTrue(LiveStream::isOn($live));
        $this->assertSame('https://www.youtube.com/watch?v=abcdefghijk', $live['url']);
        $started = $live['started_at'];

        // Still the same broadcast: the start time (and the push) stays.
        $this->travel(3)->minutes();
        $this->artisan('landing:check-live')->assertSuccessful();
        $this->assertSame($started, $this->live()['started_at']);

        // Ended: the homepage goes back to the videos.
        $this->artisan('landing:check-live')->assertSuccessful();
        $live = $this->live();
        $this->assertFalse(LiveStream::isOn($live));
        $this->assertNull(LiveStream::present($live)['upcoming']);
    }

    public function test_youtube_failing_changes_nothing(): void
    {
        Http::fakeSequence('www.youtube.com/@ggpelim/live')
            ->push($this->page('live'))
            ->push('', 500);

        $this->actingAs($this->admin)->put('/admin/landing/live', ['mode' => 'auto', 'channel' => '@ggpelim']);
        $this->assertTrue($this->live()['is_live']);

        $this->artisan('landing:check-live')->assertSuccessful();
        $this->assertTrue($this->live()['is_live']);
    }

    public function test_a_pre_live_link_in_manual_mode_turns_live_on_its_own(): void
    {
        $start = now()->addDay()->timestamp;
        Http::fakeSequence('www.youtube.com/watch*')
            ->push($this->page('upcoming', 'zyxwvutsrqp', $start))
            ->push($this->page('live', 'zyxwvutsrqp'))
            ->push($this->page('ended', 'zyxwvutsrqp'));

        $this->actingAs($this->admin)
            ->put('/admin/landing/live', ['url' => 'https://youtu.be/zyxwvutsrqp', 'title' => 'Ibadah Natal', 'is_live' => false])
            ->assertSessionHasNoErrors();

        $live = $this->live();
        $this->assertSame('manual', $live['mode']);
        $this->assertFalse($live['is_live']);
        $this->assertSame('Ibadah Natal', LiveStream::present($live)['upcoming']['title']);

        $this->artisan('landing:check-live')->assertSuccessful();
        $live = $this->live();
        $this->assertTrue(LiveStream::isOn($live));
        // Admin's own title stays in manual mode.
        $this->assertSame('Ibadah Natal', $live['title']);

        $this->artisan('landing:check-live')->assertSuccessful();
        $this->assertFalse(LiveStream::isOn($this->live()));
    }

    public function test_automatic_mode_needs_a_youtube_channel(): void
    {
        $this->actingAs($this->admin)
            ->put('/admin/landing/live', ['mode' => 'auto', 'channel' => 'https://example.com/@ggpelim'])
            ->assertSessionHasErrors('channel');

        $this->actingAs($this->admin)
            ->put('/admin/landing/live', ['mode' => 'auto', 'channel' => ''])
            ->assertSessionHasErrors('channel');
    }

    public function test_the_admin_page_shows_the_mode(): void
    {
        $this->actingAs($this->admin)
            ->get('/admin/landing/video')
            ->assertInertia(fn ($page) => $page->where('live.mode', 'manual')->where('live.channel', ''));
    }

    public function test_the_frame_follows_the_shape_of_the_video(): void
    {
        $this->shapes = [['width' => 113, 'height' => 200], ['width' => 200, 'height' => 113]];
        Http::fake(['www.youtube.com/watch*' => Http::response('', 404)]);

        $this->actingAs($this->admin)
            ->put('/admin/landing/live', ['url' => 'https://www.youtube.com/shorts/abcdefghijk', 'title' => 'Doa malam', 'is_live' => true])
            ->assertSessionHasNoErrors();
        $this->assertEqualsWithDelta(0.565, LiveStream::present($this->live())['aspect'], 0.001);

        // Same link again: YouTube is not asked twice.
        $this->actingAs($this->admin)
            ->put('/admin/landing/live', ['url' => 'https://www.youtube.com/shorts/abcdefghijk', 'title' => 'Doa malam', 'is_live' => true]);
        $this->assertEqualsWithDelta(0.565, $this->live()['aspect'], 0.001);

        $this->actingAs($this->admin)
            ->put('/admin/landing/live', ['url' => 'https://youtu.be/zyxwvutsrqp', 'title' => 'Ibadah', 'is_live' => true]);
        $this->assertEqualsWithDelta(1.7699, $this->live()['aspect'], 0.001);
    }

    public function test_removing_the_channel_stops_the_detection(): void
    {
        $hero = SiteSection::query()->where('key', 'hero')->first();
        $live = ['url' => 'https://www.youtube.com/watch?v=abcdefghijk', 'title' => 'Ibadah', 'is_live' => true, 'started_at' => now()->toIso8601String(), 'channel' => '@ggpelim'];
        $hero->content = [...$hero->content, 'live' => [...$live, 'mode' => 'auto']];
        $hero->save();

        $this->actingAs(User::factory()->create())->delete('/admin/landing/live')->assertForbidden();
        $this->assertSame('@ggpelim', $this->live()['channel']);

        $this->actingAs($this->admin)->delete('/admin/landing/live')->assertRedirect();
        $this->assertSame([], $this->live());
        $this->artisan('landing:check-live')->assertSuccessful();
        Http::assertNothingSent();

        // A manual link is not from the channel, so it stays on the homepage.
        $hero->refresh();
        $hero->content = [...$hero->content, 'live' => [...$live, 'mode' => 'manual']];
        $hero->save();
        $this->actingAs($this->admin)->delete('/admin/landing/live')->assertRedirect();
        $this->assertNull($this->live()['channel']);
        $this->assertTrue($this->live()['is_live']);
    }
}
