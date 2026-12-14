<?php

namespace Tests\Modules\Teams;

use App\Models\User;
use App\Modules\Attendance\Models\Checkin;
use App\Modules\Attendance\Models\Site;
use App\Modules\Attendance\Support\Reminders;
use App\Modules\Kpi\Models\KpiNote;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Position;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Models\Swap;
use App\Modules\Schedules\Support\Rosters;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Notifications\TeamNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

/**
 * Attacks on the Pelayanan features: other teams' data by id, other people's
 * duties, missing rights, floods, bad uploads and links in emails.
 */
class SecurityTest extends TeamsTestCase
{
    private Team $other;

    private User $leader;

    private User $servant;

    private User $outsider;

    private Position $otherPosition;

    private ScheduleEvent $otherEvent;

    private Assignment $otherDuty;

    private Leave $otherLeave;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow(Carbon::parse('2027-01-01 09:00', 'Asia/Jakarta'));

        $this->other = Team::query()->create(['name' => 'Musik', 'division_id' => $this->division->id, 'church_id' => $this->elim->id]);
        $this->leader = $this->serving(TeamLevel::Leader);
        $this->servant = $this->serving(TeamLevel::Member);
        $this->outsider = $this->serving(TeamLevel::Member, $this->other);

        $this->otherPosition = new Position(['name' => 'Gitar']);
        $this->otherPosition->team_id = $this->other->id;
        $this->otherPosition->save();
        $this->otherDuty = $this->duty($this->other, $this->otherPosition, $this->outsider);
        $this->otherEvent = $this->otherDuty->event;

        $this->otherLeave = new Leave(['starts_on' => '2027-01-20', 'ends_on' => '2027-01-20', 'reason' => 'Tugas kantor']);
        $this->otherLeave->forceFill(['team_id' => $this->other->id, 'user_id' => $this->outsider->id])->save();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function duty(Team $team, Position $position, User $user): Assignment
    {
        $roster = Rosters::find($team, Carbon::parse('2027-01-10'));
        $roster->forceFill(['status' => RosterStatus::Published])->save();

        $event = new ScheduleEvent(['name' => 'Ibadah Raya', 'starts_at' => Carbon::parse('2027-01-10 08:00', 'Asia/Jakarta')->utc(), 'arrive_by' => Carbon::parse('2027-01-10 06:30', 'Asia/Jakarta')->utc()]);
        $event->roster_id = $roster->id;
        $event->team_id = $team->id;
        $event->save();

        return $event->assignments()->create(['position_id' => $position->id, 'user_id' => $user->id]);
    }

    public function test_a_leader_cannot_open_or_change_another_team(): void
    {
        $this->actingAs($this->leader);

        $this->get(route('teams.show', $this->other))->assertForbidden();
        $this->post(route('teams.members.store', $this->other), ['emails' => 'x@example.com'])->assertForbidden();
        $this->put(route('schedules.settings', $this->other), [])->assertForbidden();
        $this->post(route('schedules.positions.store', $this->other), ['name' => 'Bass'])->assertForbidden();
        $this->post(route('schedules.approve', $this->other))->assertForbidden();
        $this->get(route('schedules.leaves', $this->other))->assertForbidden();
        $this->post(route('schedules.leaves.review', [$this->other, $this->otherLeave]), ['decision' => 'approve'])->assertForbidden();
        $this->get(route('attendance.team', $this->other))->assertForbidden();
        $this->post(route('attendance.correct', [$this->other, $this->otherDuty]), ['present' => true, 'note' => 'x'])->assertForbidden();
        $this->get(route('kpi.team', $this->other))->assertForbidden();
        $this->put(route('kpi.weights', $this->other), config('modules.kpi.defaults'))->assertForbidden();
        $this->post(route('kpi.notes.store', $this->other), ['user_id' => $this->outsider->id, 'type' => 'fatal', 'occurred_on' => '2027-01-01', 'note' => 'x'])->assertForbidden();

        $this->assertSame(0, KpiNote::query()->count());
    }

    public function test_ids_of_another_team_cannot_be_reached_through_own_team(): void
    {
        $this->actingAs($this->leader);
        $member = TeamMember::query()->where('team_id', $this->other->id)->firstOrFail();

        $this->put(route('teams.members.update', [$this->team, $member]), ['level' => 'officer'])->assertNotFound();
        $this->delete(route('teams.members.destroy', [$this->team, $member]))->assertNotFound();
        $this->put(route('schedules.positions.update', [$this->team, $this->otherPosition]), ['name' => 'Hack'])->assertNotFound();
        $this->delete(route('schedules.positions.destroy', [$this->team, $this->otherPosition]))->assertNotFound();
        $this->delete(route('schedules.events.destroy', [$this->team, $this->otherEvent]))->assertNotFound();
        $this->put(route('schedules.events.assign', [$this->team, $this->otherEvent]), ['position_id' => $this->otherPosition->id, 'user_ids' => [$this->servant->id]])->assertNotFound();
        $this->post(route('schedules.leaves.review', [$this->team, $this->otherLeave]), ['decision' => 'approve'])->assertNotFound();
        $this->post(route('attendance.correct', [$this->team, $this->otherDuty]), ['present' => true, 'note' => 'x'])->assertNotFound();

        $note = new KpiNote(['user_id' => $this->outsider->id, 'type' => 'warning', 'occurred_on' => '2027-01-01', 'note' => 'x']);
        $note->team_id = $this->other->id;
        $note->save();
        $this->delete(route('kpi.notes.destroy', [$this->team, $note]))->assertNotFound();

        // Nobody outside the team can be written up, assigned or swapped with.
        $this->post(route('kpi.notes.store', $this->team), ['user_id' => $this->outsider->id, 'type' => 'fatal', 'occurred_on' => '2027-01-01', 'note' => 'x'])->assertSessionHasErrors('user_id');

        $this->assertModelExists($note);
        $this->assertSame('Gitar', $this->otherPosition->fresh()->name);
    }

    public function test_a_servant_cannot_use_someone_elses_duty_leave_or_swap(): void
    {
        $swap = new Swap(['assignment_id' => $this->otherDuty->id, 'target_user_id' => $this->leader->id]);
        $swap->forceFill(['team_id' => $this->other->id, 'requester_id' => $this->outsider->id])->save();

        $this->actingAs($this->servant);

        $this->post(route('attendance.confirm', $this->otherDuty))->assertForbidden();
        $this->post(route('attendance.checkin', $this->otherDuty), ['latitude' => 0, 'longitude' => 0])->assertForbidden();
        $this->post(route('schedules.leaves.cancel', $this->otherLeave))->assertForbidden();
        $this->post(route('schedules.swaps.answer', $swap), ['decision' => 'accept'])->assertForbidden();
        $this->post(route('schedules.swaps.cancel', $swap))->assertForbidden();
        $this->post(route('schedules.swaps.store'), ['assignment_id' => $this->otherDuty->id, 'target_user_id' => $this->servant->id])->assertForbidden();

        $this->assertSame($this->outsider->id, $this->otherDuty->fresh()->user_id);
    }

    public function test_a_plain_member_cannot_do_leader_work_in_own_team(): void
    {
        $this->actingAs($this->servant);

        $this->post(route('teams.members.store', $this->team), ['emails' => 'x@example.com'])->assertForbidden();
        $this->put(route('teams.officer-access', $this->team), ['abilities' => ['kpi']])->assertForbidden();
        $this->post(route('schedules.positions.store', $this->team), ['name' => 'Bass'])->assertForbidden();
        $this->post(route('schedules.approve', $this->team))->assertForbidden();
        $this->get(route('attendance.team', $this->team))->assertForbidden();
        $this->get(route('kpi.team', $this->team))->assertForbidden();
        $this->put(route('kpi.weights', $this->team), config('modules.kpi.defaults'))->assertForbidden();
    }

    public function test_guests_and_apps_without_token_are_turned_away(): void
    {
        $this->get(route('kpi.team', $this->team))->assertRedirect(route('login'));
        $this->post(route('attendance.checkin', $this->otherDuty))->assertRedirect(route('login'));
        $this->getJson('/api/v1/pelayanan/dasbor')->assertUnauthorized();
        $this->getJson("/api/v1/pelayanan/tim/{$this->team->id}/kpi")->assertUnauthorized();
    }

    public function test_the_ready_link_cannot_be_forged(): void
    {
        $link = app(Reminders::class)->confirmLink($this->otherDuty);

        $this->get($link.'0')->assertForbidden();
        $this->get(str_replace('expires=', 'expires=9', $link))->assertForbidden();
        $this->get(route('attendance.confirm.link', $this->otherDuty))->assertForbidden();
        $this->get($link)->assertOk();
    }

    public function test_floods_are_rate_limited(): void
    {
        Notification::fake();
        $this->actingAs($this->leader);

        for ($i = 0; $i < 10; $i++) {
            $this->post(route('teams.members.check', $this->team), ['emails' => "a{$i}@example.com"])->assertStatus(302);
        }
        $this->post(route('teams.members.check', $this->team), ['emails' => 'b@example.com'])->assertTooManyRequests();

        $token = app(MobileTokens::class)->issue($this->servant, 'Tes')['token'];
        for ($i = 0; $i < 10; $i++) {
            $this->withToken($token)->postJson('/api/v1/pelayanan/jadwal/izin', ['starts_on' => '2027-03-01', 'ends_on' => '2027-03-01', 'reason' => 'x'.$i]);
        }
        $this->withToken($token)->postJson('/api/v1/pelayanan/jadwal/izin', ['starts_on' => '2027-03-01', 'ends_on' => '2027-03-01', 'reason' => 'y'])->assertTooManyRequests();
    }

    public function test_fake_gps_is_refused(): void
    {
        $site = new Site(['name' => 'GGP Elim', 'latitude' => -6.2, 'longitude' => 106.816666, 'radius_m' => 50, 'max_accuracy_m' => 50]);
        $site->church_id = $this->elim->id;
        $site->save();
        Carbon::setTestNow(Carbon::parse('2027-01-10 06:10', 'Asia/Jakarta'));

        $this->actingAs($this->outsider)
            ->post(route('attendance.checkin', $this->otherDuty), ['latitude' => -6.2, 'longitude' => 106.816666, 'accuracy' => 5, 'mocked' => true])
            ->assertSessionHasErrors('location');

        $this->assertNull(Checkin::query()->first());
    }

    public function test_only_real_xlsx_files_are_read(): void
    {
        $this->actingAs($this->leader);

        $this->post(route('schedules.import', $this->team), ['file' => UploadedFile::fake()->createWithContent('jadwal.xlsx', '<?php system($_GET["c"]);')])
            ->assertSessionHasErrors('file');
        $this->post(route('schedules.import', $this->team), ['file' => UploadedFile::fake()->create('jadwal.php', 10, 'application/x-php')])
            ->assertSessionHasErrors('file');
    }

    public function test_text_typed_by_people_cannot_add_links_to_emails(): void
    {
        $this->assertSame('Sakit \[klik\]\(https://evil.test\)', TeamNotification::plain('Sakit [klik](https://evil.test)'));
    }
}
