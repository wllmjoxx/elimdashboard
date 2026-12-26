<?php

namespace Tests\Modules\Attendance;

use App\Models\User;
use App\Modules\Attendance\Models\Checkin;
use App\Modules\Attendance\Models\Confirmation;
use App\Modules\Attendance\Models\Site;
use App\Modules\Attendance\Support\AttendanceRules;
use App\Modules\Attendance\Support\Reminders;
use App\Modules\Core\Enums\Role;
use App\Modules\Members\Models\Member;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Position;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Schedules\Support\Rosters;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\Team;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Modules\Teams\TeamsTestCase;

class AttendanceTest extends TeamsTestCase
{
    // A point at the church and one ~200 m north.
    private const CHURCH = [-6.2000000, 106.8166660];

    private const FAR = [-6.1982000, 106.8166660];

    private User $leader;

    private User $servant;

    private Assignment $assignment;

    protected function setUp(): void
    {
        parent::setUp();

        $this->leader = $this->serving(TeamLevel::Leader);
        $this->servant = $this->serving(TeamLevel::Member);

        $site = new Site(['name' => 'GGP Elim', 'latitude' => self::CHURCH[0], 'longitude' => self::CHURCH[1], 'radius_m' => 50, 'max_accuracy_m' => 50, 'wifi_ips' => ['203.0.113.0/24']]);
        $site->church_id = $this->elim->id;
        $site->save();

        // Sunday 3 Jan 2027, 08.00; arrive by 06.30, check-in opens 05.30.
        $this->assignment = $this->duty($this->servant, '2027-01-03');
    }

    private function duty(User $user, string $date): Assignment
    {
        $position = Position::query()->firstOrNew(['name' => 'Operator Slide']);
        $position->team_id = $this->team->id;
        $position->save();

        $roster = Rosters::find($this->team, Carbon::parse($date));
        $roster->forceFill(['status' => RosterStatus::Published])->save();

        $event = new ScheduleEvent(['name' => 'Ibadah Raya', 'starts_at' => Carbon::parse("{$date} 08:00", 'Asia/Jakarta')->utc(), 'arrive_by' => Carbon::parse("{$date} 06:30", 'Asia/Jakarta')->utc()]);
        $event->roster_id = $roster->id;
        $event->team_id = $this->team->id;
        $event->save();

        return $event->assignments()->create(['position_id' => $position->id, 'user_id' => $user->id]);
    }

    private function at(string $time): void
    {
        Carbon::setTestNow(Carbon::parse("2027-01-03 {$time}", 'Asia/Jakarta'));
    }

    private function checkIn(array $point, float $accuracy = 10, string $ip = '198.51.100.7')
    {
        return $this->actingAs($this->servant)
            ->withServerVariables(['REMOTE_ADDR' => $ip])
            ->post(route('attendance.checkin', $this->assignment), ['latitude' => $point[0], 'longitude' => $point[1], 'accuracy' => $accuracy]);
    }

    public function test_check_in_only_opens_an_hour_before_arrival(): void
    {
        $this->at('05:00');
        $this->checkIn(self::CHURCH)->assertSessionHasErrors(['assignment' => 'Absen dibuka pukul 05.30.']);

        $this->at('10:30');
        $this->checkIn(self::CHURCH)->assertSessionHasErrors('assignment');
    }

    public function test_gps_must_be_within_radius_and_precise(): void
    {
        $this->at('06:00');
        $this->checkIn(self::FAR)->assertSessionHasErrors('location');
        $this->checkIn(self::CHURCH, accuracy: 120)->assertSessionHasErrors('location');
        $this->checkIn(self::CHURCH)->assertSessionHasNoErrors()->assertSessionHas('status', 'Absen tercatat, tepat waktu.');

        $checkin = Checkin::query()->firstOrFail();
        $this->assertSame('gps', $checkin->method);
        $this->assertSame(0, $checkin->late_minutes);
        $this->assertTrue(Confirmation::query()->where('assignment_id', $this->assignment->id)->exists());

        $this->checkIn(self::CHURCH)->assertSessionHasErrors('assignment');
    }

    public function test_church_wifi_counts_without_gps_and_lateness_is_recorded(): void
    {
        Notification::fake();
        $this->at('06:42');

        $this->checkIn([null, null], ip: '203.0.113.40')->assertSessionHas('status', 'Absen tercatat, telat 12 menit.');

        $this->assertSame('wifi', Checkin::query()->firstOrFail()->method);
        Notification::assertSentTo(Member::query()->findOrFail($this->leader->id), ScheduleNotification::class, fn ($n) => str_contains($n->subject, 'Telat 12 menit'));
    }

    public function test_others_cannot_check_in_for_you(): void
    {
        $this->at('06:00');
        $this->actingAs($this->leader)->post(route('attendance.checkin', $this->assignment), ['latitude' => self::CHURCH[0], 'longitude' => self::CHURCH[1], 'accuracy' => 5])
            ->assertForbidden();
    }

    public function test_daily_reminders_stop_after_siap_bertugas(): void
    {
        Notification::fake();
        $reminders = app(Reminders::class);

        // 31 Dec 18.05: three days before.
        Carbon::setTestNow(Carbon::parse('2026-12-31 18:05', 'Asia/Jakarta'));
        $this->assertSame(1, $reminders->daily());
        $this->assertSame(0, $reminders->daily(), 'only once a day');

        Notification::assertSentTo(User::query()->findOrFail($this->servant->id), ScheduleNotification::class, function ($n) {
            return str_contains($n->subject, '3 hari lagi') && str_contains($n->link, 'siap-bertugas');
        });

        // Opening the email link (as a mail scanner would) changes nothing;
        // the button on the page confirms without signing in.
        $link = $reminders->confirmLink($this->assignment);
        $this->get($link)->assertOk()->assertInertia(fn (Assert $page) => $page->component('attendance/auth/confirmed')->where('confirmed', false));
        $this->assertDatabaseMissing('attendance_confirmations', ['assignment_id' => $this->assignment->id]);
        $this->post($link)->assertRedirect($link);
        $this->get($link)->assertInertia(fn (Assert $page) => $page->where('confirmed', true));
        $this->get(route('attendance.confirm.link', $this->assignment))->assertForbidden();
        $this->post(route('attendance.confirm.store', $this->assignment))->assertForbidden();

        Carbon::setTestNow(Carbon::parse('2027-01-01 18:05', 'Asia/Jakarta'));
        $this->assertSame(0, $reminders->daily());
    }

    public function test_open_notice_is_sent_once(): void
    {
        Notification::fake();
        $this->at('05:40');

        $this->assertSame(1, app(Reminders::class)->opened());
        $this->assertSame(0, app(Reminders::class)->opened());
    }

    public function test_leader_sees_team_attendance_and_corrects_it(): void
    {
        $this->at('11:00');
        $other = $this->duty($this->serving(TeamLevel::Member), '2027-01-03');
        Checkin::query()->create(['assignment_id' => $other->id, 'user_id' => $other->user_id, 'checked_in_at' => now(), 'method' => 'gps', 'late_minutes' => 5]);

        $this->actingAs($this->servant)->get(route('attendance.team', ['team' => $this->team, 'bulan' => '2027-01']))->assertForbidden();

        $this->actingAs($this->leader)->get(route('attendance.team', ['team' => $this->team, 'bulan' => '2027-01']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('attendance/team')
                ->where('summary.absent', 1)
                ->where('summary.late', 1));

        $this->actingAs($this->leader)->post(route('attendance.correct', [$this->team, $this->assignment]), ['present' => true, 'late_minutes' => 0, 'note' => 'HP mati, hadir sejak 06.00'])
            ->assertSessionHasNoErrors();

        $checkin = Checkin::query()->where('assignment_id', $this->assignment->id)->firstOrFail();
        $this->assertSame('manual', $checkin->method);
        $this->assertSame($this->leader->id, $checkin->corrected_by);
    }

    public function test_someone_who_forgot_to_check_in_asks_a_leader(): void
    {
        Notification::fake();
        $ask = fn (array $data = []) => $this->actingAs($this->servant)
            ->post(route('attendance.request', $this->assignment), ['arrived_at' => '06:45', 'reason' => 'HP habis baterai', ...$data]);

        // Check-in is still open: no need to ask.
        $this->at('09:30');
        $ask()->assertSessionHasErrors('assignment');

        $this->at('10:30');
        $this->get(route('attendance.mine'))->assertInertia(fn (Assert $page) => $page->where('duties.0.canRequest', true));
        $ask(['arrived_at' => '11:00'])->assertSessionHasErrors('arrived_at');
        $ask(['reason' => ''])->assertSessionHasErrors('reason');
        $this->actingAs($this->leader)->post(route('attendance.request', $this->assignment), ['arrived_at' => '06:45', 'reason' => 'bukan saya'])->assertForbidden();

        $ask()->assertSessionHasNoErrors();
        $ask()->assertSessionHasErrors('assignment');
        Notification::assertSentTo(Member::query()->findOrFail($this->leader->id), ScheduleNotification::class, fn ($n) => str_contains($n->subject, 'Absen manual'));
        // It counts only once someone agreed.
        $this->assertDatabaseCount('attendance_checkins', 0);
        $this->get(route('attendance.mine'))->assertInertia(fn (Assert $page) => $page->where('duties.0.statusLabel', 'Menunggu ditinjau')->where('duties.0.canRequest', false));

        $review = fn (User $by, array $data) => $this->actingAs($by)->post(route('attendance.review', [$this->team, $this->assignment]), $data);
        $review($this->servant, ['decision' => 'approve'])->assertForbidden();
        $review($this->leader, ['decision' => 'approve'])->assertSessionHasNoErrors();
        $review($this->leader, ['decision' => 'reject', 'note' => 'x'])->assertSessionHasErrors('note');

        $checkin = Checkin::query()->firstOrFail();
        $this->assertSame(['manual', 15, $this->leader->id], [$checkin->method, $checkin->late_minutes, $checkin->corrected_by]);
    }

    public function test_who_was_not_there_is_refused_and_nobody_decides_their_own(): void
    {
        Notification::fake();
        $this->at('10:30');
        $this->actingAs($this->servant)->post(route('attendance.request', $this->assignment), ['arrived_at' => '06:30', 'reason' => 'Lupa absen']);

        $review = fn (Assignment $duty, array $data) => $this->actingAs($this->leader)->post(route('attendance.review', [$this->team, $duty]), $data);
        $review($this->assignment, ['decision' => 'reject'])->assertSessionHasErrors('note');
        $review($this->assignment, ['decision' => 'reject', 'note' => 'Tidak hadir'])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('attendance_checkins', 0);
        $this->actingAs($this->servant)->get(route('attendance.mine'))->assertInertia(fn (Assert $page) => $page
            ->where('duties.0.status', 'absent')->where('duties.0.request.status', 'rejected')->where('duties.0.request.note', 'Tidak hadir'));

        $own = $this->duty($this->leader, '2027-01-03');
        $this->actingAs($this->leader)->post(route('attendance.request', $own), ['arrived_at' => '06:30', 'reason' => 'Lupa absen'])->assertSessionHasNoErrors();
        $review($own, ['decision' => 'approve'])->assertForbidden();

        // A team only decides on its own duties.
        $other = Team::query()->create(['name' => 'Usher', 'church_id' => $this->elim->id]);
        $this->actingAs($this->serving(TeamLevel::Leader, $other))->post(route('attendance.review', [$other, $own]), ['decision' => 'approve'])->assertNotFound();

        // Correcting by hand also settles what was asked.
        $this->actingAs($this->serving(TeamLevel::Coordinator))->post(route('attendance.correct', [$this->team, $own]), ['present' => true, 'late_minutes' => 0, 'note' => 'Saya lihat hadir'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('attendance_requests', ['assignment_id' => $own->id, 'status' => 'approved']);

        // A week later it is too late to ask.
        $late = $this->duty($this->serving(TeamLevel::Member), '2027-01-03');
        Carbon::setTestNow(Carbon::parse('2027-01-10 10:30', 'Asia/Jakarta'));
        $this->actingAs($late->user)->post(route('attendance.request', $late), ['arrived_at' => '06:30', 'reason' => 'Lupa absen'])->assertSessionHasErrors('assignment');
    }

    public function test_the_app_asks_and_leaders_decide_there_too(): void
    {
        Notification::fake();
        $this->at('10:30');
        $as = fn (User $user) => ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($user, 'Tes')['token']];

        $this->postJson("/api/v1/pelayanan/absen/{$this->assignment->id}/manual", ['arrived_at' => '06:20', 'reason' => 'Lupa absen'], $as($this->servant))->assertCreated();
        $this->postJson("/api/v1/kelola/tim/{$this->team->id}/absensi/{$this->assignment->id}/tinjau", ['decision' => 'approve'], $as($this->leader))->assertOk();
        $this->getJson('/api/v1/pelayanan/absen', $as($this->servant))->assertOk()->assertJsonPath('duties.0.status', 'present')->assertJsonPath('duties.0.request.status', 'approved');
    }

    public function test_admin_manages_sites(): void
    {
        $admin = $this->user(Role::Admin);

        $this->actingAs($admin)->post(route('attendance.sites.store'), [
            'name' => 'Gedung 2', 'latitude' => -6.3, 'longitude' => 106.9, 'radius_m' => 60, 'max_accuracy_m' => 40, 'wifi_ips' => 'bukan-ip',
        ])->assertSessionHasErrors('wifi_ips');
        $this->actingAs($admin ?? $this->admin)->post(route('attendance.sites.store'), [
            'name' => 'Gedung 2', 'latitude' => -6.3, 'longitude' => 106.9, 'radius_m' => 60, 'max_accuracy_m' => 40, 'wifi_macs' => 'zz:zz',
        ])->assertSessionHasErrors('wifi_macs');

        $this->actingAs($admin)->post(route('attendance.sites.store'), [
            'name' => 'Gedung 2', 'latitude' => -6.3, 'longitude' => 106.9, 'radius_m' => 60, 'max_accuracy_m' => 40, 'wifi_ips' => "203.0.113.9\n198.51.100.0/28",
        ])->assertSessionHasNoErrors();

        $this->assertSame(['203.0.113.9', '198.51.100.0/28'], Site::query()->where('name', 'Gedung 2')->firstOrFail()->wifi_ips);
        $this->actingAs($this->servant)->get(route('attendance.sites'))->assertForbidden();
    }

    public function test_sites_are_pinned_on_their_own_page(): void
    {
        $admin = $this->user(Role::Admin);
        $site = Site::query()->firstOrFail();

        $this->actingAs($admin)->get(route('attendance.sites.create'))
            ->assertInertia(fn (Assert $page) => $page->component('attendance/site-form')->where('site', null));
        $this->actingAs($admin)->get(route('attendance.sites.edit', $site))
            ->assertInertia(fn (Assert $page) => $page->component('attendance/site-form')->where('site.name', 'GGP Elim'));

        $this->actingAs($admin)->from(route('attendance.sites.edit', $site))->put(route('attendance.sites.update', $site), [
            'name' => 'GGP Elim Pusat', 'latitude' => self::CHURCH[0], 'longitude' => self::CHURCH[1], 'radius_m' => 60, 'max_accuracy_m' => 40, 'wifi_ips' => '',
        ])->assertRedirect(route('attendance.sites'));

        $this->assertSame('GGP Elim Pusat', $site->fresh()->name);
        $this->actingAs($this->servant)->get(route('attendance.sites.create'))->assertForbidden();
    }

    public function test_app_check_in(): void
    {
        $this->at('06:10');
        $headers = ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($this->servant, 'Tes')['token']];

        $this->getJson('/api/v1/pelayanan/absen', $headers)
            ->assertOk()
            ->assertJsonPath('duties.0.canCheckIn', true)
            ->assertJsonPath('duties.0.arriveBy', '06:30');

        $this->postJson("/api/v1/pelayanan/absen/{$this->assignment->id}", ['latitude' => self::CHURCH[0], 'longitude' => self::CHURCH[1], 'accuracy' => 8], $headers)
            ->assertCreated()
            ->assertJsonPath('lateMinutes', 0);
    }

    public function test_the_app_shows_place_wifi_and_schedule_before_check_in(): void
    {
        $duty = $this->duty($this->servant, '2027-01-10');
        $headers = ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($this->servant, 'HP')['token']];
        $url = "/api/v1/pelayanan/absen/{$duty->id}/cek";
        $check = fn (array $point = [], string $ip = '198.51.100.7') => $this->withServerVariables(['REMOTE_ADDR' => $ip])->postJson($url, $point, $headers);
        $here = ['latitude' => Site::query()->withoutGlobalScopes()->first()->latitude, 'longitude' => Site::query()->withoutGlobalScopes()->first()->longitude, 'accuracy' => 10];

        $this->at('00:00');
        $check($here)->assertOk()->assertJson(['canCheckIn' => false, 'schedule' => ['ok' => false], 'location' => ['ok' => true], 'wifi' => ['ok' => false]]);

        $this->travelTo(AttendanceRules::opensAt($duty->event)->addMinute());
        $check($here)->assertJson(['canCheckIn' => true, 'schedule' => ['ok' => true]]);
        $check()->assertJson(['canCheckIn' => false, 'location' => ['ok' => false]]);
        $check(['latitude' => -6.9, 'longitude' => 107.6, 'accuracy' => 10])->assertJson(['canCheckIn' => false]);
        $this->assertDatabaseCount('attendance_checkins', 0);

        $other = User::factory()->create();
        $this->postJson($url, $here, ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($other, 'HP')['token']])->assertForbidden();
    }

    public function test_the_app_checks_wifi_by_the_routers_mac_address(): void
    {
        $duty = $this->duty($this->servant, '2027-01-10');
        $headers = ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($this->servant, 'HP')['token']];
        $url = "/api/v1/pelayanan/absen/{$duty->id}";
        Site::query()->withoutGlobalScopes()->first()->update(['wifi_macs' => ['a4:2b:b0:12:34:56']]);
        $this->travelTo(AttendanceRules::opensAt($duty->event)->addMinute());
        // On the church's public address the whole time: the router decides.
        $post = fn (string $path, array $body) => $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.5'])->postJson($url.$path, $body, $headers);

        $post('/cek', ['wifi_mac' => 'a4:2b:b0:99:99:99'])->assertJson(['canCheckIn' => false, 'wifi' => ['ok' => false]]);
        $post('/cek', ['wifi_mac' => null])->assertJson(['wifi' => ['ok' => false]]);
        $post('/cek', ['wifi_mac' => '02:00:00:00:00:00'])->assertJson(['wifi' => ['ok' => false]]);
        $post('', ['wifi_mac' => 'a4:2b:b0:99:99:99'])->assertUnprocessable();
        $post('/cek', ['wifi_mac' => 'A4-2B-B0-12-34-56'])->assertJson(['canCheckIn' => true, 'wifi' => ['ok' => true]]);
        $post('', ['wifi_mac' => 'A4:2B:B0:12:34:56'])->assertCreated();
        $this->assertSame('wifi', Checkin::query()->sole()->method);
    }
}
