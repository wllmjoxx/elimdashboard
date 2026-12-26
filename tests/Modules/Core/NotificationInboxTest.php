<?php

namespace Tests\Modules\Core;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class NotificationInboxTest extends TestCase
{
    use RefreshDatabase;

    private function notify(User $user, string $url): string
    {
        $id = (string) Str::uuid();
        $user->notifications()->create([
            'id' => $id,
            'type' => 'test',
            'data' => ['title' => 'Jadwal baru', 'body' => 'Isi', 'url' => $url],
        ]);

        return $id;
    }

    public function test_listing_reads_nothing_and_opening_one_marks_only_it(): void
    {
        $user = User::factory()->create();
        $first = $this->notify($user, config('app.url').'/pelayanan/tim/2?bulan=2027-01');
        $this->notify($user, 'https://evil.example/phish');

        $this->actingAs($user)->getJson('/notifikasi')
            ->assertOk()
            ->assertJsonPath('unread', 2)
            ->assertJsonFragment(['href' => '/pelayanan/tim/2?bulan=2027-01'])
            ->assertJsonFragment(['href' => null]);

        $this->assertSame(2, $user->unreadNotifications()->count());

        $this->actingAs($user)->postJson("/notifikasi/{$first}/baca")->assertOk()->assertJsonPath('unread', 1);
    }

    public function test_someone_else_cannot_mark_my_notification(): void
    {
        $owner = User::factory()->create();
        $id = $this->notify($owner, '/');

        $this->actingAs(User::factory()->create())->postJson("/notifikasi/{$id}/baca")->assertOk()->assertJsonPath('unread', 0);
        $this->assertSame(1, $owner->unreadNotifications()->count());
    }

    public function test_guests_are_sent_to_sign_in(): void
    {
        $this->getJson('/notifikasi')->assertUnauthorized();
    }

    public function test_reading_all_touches_only_ones_own(): void
    {
        [$user, $other] = [User::factory()->create(), User::factory()->create()];
        $this->notify($user, '/a');
        $this->notify($user, '/b');
        $this->notify($other, '/c');

        $this->postJson('/notifikasi/baca')->assertUnauthorized();
        $this->actingAs($user)->postJson('/notifikasi/baca')->assertOk()->assertJsonPath('unread', 0);
        $this->assertSame([0, 1], [$user->unreadNotifications()->count(), $other->unreadNotifications()->count()]);
    }
}
