<?php

namespace Tests\Modules\Mobile;

use App\Modules\Announcements\Models\Announcement;
use App\Modules\Core\Enums\Role;
use App\Modules\Devotionals\Enums\DevotionalStatus;
use App\Modules\Devotionals\Models\Devotional;
use App\Modules\Mobile\Models\MobileDevice;
use App\Modules\Prayer\Models\PrayerRequest;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

class PushTest extends MobileTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Http::fake(['exp.host/*' => fn (Request $request) => Http::response([
            'data' => array_map(fn (array $message) => str_contains($message['to'], 'Gone')
                ? ['status' => 'error', 'details' => ['error' => 'DeviceNotRegistered']]
                : ['status' => 'ok', 'id' => 'x'], $request->data()),
        ])]);
    }

    public function test_guests_and_members_register_their_phone(): void
    {
        $this->putJson('/api/v1/device', ['push_token' => 'ExponentPushToken[tamu]', 'platform' => 'android'])
            ->assertOk()
            ->assertJsonPath('topics.devotionals', true);

        $user = $this->user(church: $this->other);
        $this->putJson('/api/v1/device', ['push_token' => 'ExponentPushToken[tamu]', 'platform' => 'android', 'topics' => ['events' => false]], $this->tokenFor($user))
            ->assertJsonPath('topics.events', false);

        $device = MobileDevice::query()->sole();
        $this->assertSame($user->id, $device->user_id);
        $this->assertSame($this->other->id, $device->church_id);

        $this->putJson('/api/v1/device', ['push_token' => 'bukan-token', 'platform' => 'android'])->assertUnprocessable();
    }

    public function test_announcements_live_today_are_pushed_once_to_their_branch(): void
    {
        $this->device('ExponentPushToken[elim]', $this->elim->id);
        $this->device('ExponentPushToken[lain]', $this->other->id);
        $this->device('ExponentPushToken[mati]', $this->elim->id, ['notify_announcements' => false]);

        $announcement = Announcement::query()->create(['church_id' => $this->elim->id, 'title' => 'Ibadah Natal', 'body' => 'Datanglah.', 'published_on' => Announcement::today()]);
        $announcement->update(['body' => 'Diubah.']);

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request) => $request->data()[0]['to'] === 'ExponentPushToken[elim]'
            && count($request->data()) === 1
            && $request->data()[0]['title'] === 'Pengumuman: Ibadah Natal');
    }

    public function test_turning_the_live_stream_on_is_pushed_once(): void
    {
        $this->device('ExponentPushToken[elim]', $this->elim->id);
        $this->device('ExponentPushToken[mati]', $this->elim->id, ['notify_live' => false]);
        Http::fake(['www.youtube.com/*' => Http::response('', 404)]);
        $admin = $this->user(Role::Admin);
        $live = ['url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'title' => 'Ibadah Malam Natal', 'is_live' => true];

        $this->actingAs($admin)->put(route('landing.live.update'), $live)->assertSessionHasNoErrors();
        // Saving again while still on air does not repeat it.
        $this->actingAs($admin)->put(route('landing.live.update'), [...$live, 'title' => 'Ibadah Natal'])->assertSessionHasNoErrors();

        $pushes = fn () => Http::recorded(fn (Request $request) => str_contains($request->url(), 'exp.host'))->count();
        $this->assertSame(1, $pushes());
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'exp.host') && count($request->data()) === 1
            && $request->data()[0]['to'] === 'ExponentPushToken[elim]'
            && $request->data()[0]['title'] === 'Sedang live: Ibadah Malam Natal'
            && $request->data()[0]['data']['type'] === 'live');

        // Off, then on again: a new broadcast, a new message.
        $this->actingAs($admin)->put(route('landing.live.update'), [...$live, 'is_live' => false]);
        $this->travel(5)->minutes();
        $this->actingAs($admin)->put(route('landing.live.update'), $live);
        $this->assertSame(2, $pushes());
    }

    public function test_scheduled_content_waits_for_its_day(): void
    {
        $this->device('ExponentPushToken[elim]', $this->elim->id);

        $devotional = new Devotional(['title' => 'Besok', 'scripture_ref' => 'Yoh 3:16', 'body' => 'Isi.', 'publish_date' => Devotional::today()->addDay()]);
        $devotional->church_id = $this->elim->id;
        $devotional->status = DevotionalStatus::Published;
        $devotional->save();

        Http::assertNothingSent();

        $this->travel(1)->days();
        $this->artisan('mobile:push-scheduled')->assertSuccessful();
        $this->artisan('mobile:push-scheduled')->assertSuccessful();

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request) => $request->data()[0]['data']['slug'] === 'besok');
    }

    public function test_members_hear_when_their_prayer_was_prayed_and_gone_phones_are_forgotten(): void
    {
        $user = $this->user();
        $this->device('ExponentPushToken[Gone]', $this->elim->id, ['user_id' => $user->id]);

        $prayer = new PrayerRequest(['full_name' => 'Maria', 'body' => 'Doa', 'category' => 'family']);
        $prayer->church_id = $this->elim->id;
        $prayer->user_id = $user->id;
        $prayer->save();
        Http::assertNothingSent();

        $prayer->forceFill(['status' => 'prayed'])->save();

        Http::assertSent(fn (Request $request) => $request->data()[0]['body'] === 'Pokok doa Anda sudah didoakan oleh Tim Doa GGP Elim.');
        $this->assertSame(0, MobileDevice::query()->count());
    }

    private function device(string $token, int $churchId, array $attributes = []): MobileDevice
    {
        return MobileDevice::query()->create(['push_token' => $token, 'platform' => 'android', 'church_id' => $churchId, ...$attributes]);
    }
}
