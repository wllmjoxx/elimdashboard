<?php

namespace Tests\Modules\Kpi;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Attendance\Models\Checkin;
use App\Modules\Kpi\Models\KpiNote;
use App\Modules\Kpi\Support\KpiReport;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Position;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Schedules\Support\Rosters;
use App\Modules\Teams\Enums\TeamLevel;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Modules\Teams\TeamsTestCase;

class KpiTest extends TeamsTestCase
{
    private User $leader;

    private User $servant;

    protected function setUp(): void
    {
        parent::setUp();

        $this->leader = $this->serving(TeamLevel::Leader);
        $this->servant = $this->serving(TeamLevel::Member);
        Carbon::setTestNow(Carbon::parse('2027-01-31 12:00', 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function duty(User $user, string $date, ?int $lateMinutes = null, bool $excused = false): Assignment
    {
        $position = Position::query()->firstOrNew(['name' => 'Kamera']);
        $position->team_id = $this->team->id;
        $position->save();

        $roster = Rosters::find($this->team, Carbon::parse($date));
        $roster->forceFill(['status' => RosterStatus::Published])->save();

        $event = new ScheduleEvent(['name' => 'Ibadah Raya', 'starts_at' => Carbon::parse("{$date} 08:00", 'Asia/Jakarta')->utc(), 'arrive_by' => Carbon::parse("{$date} 06:30", 'Asia/Jakarta')->utc()]);
        $event->roster_id = $roster->id;
        $event->team_id = $this->team->id;
        $event->save();

        $assignment = $event->assignments()->create(['position_id' => $position->id, 'user_id' => $user->id]);

        if ($excused) {
            $assignment->forceFill(['status' => AssignmentStatus::Excused])->save();
        }

        if ($lateMinutes !== null) {
            $checkin = new Checkin;
            $checkin->forceFill(['method' => 'gps', 'late_minutes' => $lateMinutes, 'assignment_id' => $assignment->id, 'user_id' => $user->id, 'checked_in_at' => now()->utc()])->save();
        }

        return $assignment;
    }

    private function row(): array
    {
        $report = app(KpiReport::class)->team($this->team, Carbon::parse('2027-01-01', 'Asia/Jakarta'));

        return collect($report['rows'])->firstWhere('userId', $this->servant->id);
    }

    public function test_score_adds_up_late_tiers_absence_izin_and_notes(): void
    {
        $this->duty($this->servant, '2027-01-03', 0);
        $this->duty($this->servant, '2027-01-10', 15);   // tier 11+ = 5
        $this->duty($this->servant, '2027-01-17');       // absent = 15
        $this->duty($this->servant, '2027-01-24', 3);    // tier 1+ = 2

        $leave = new Leave(['starts_on' => '2027-01-20', 'ends_on' => '2027-01-20', 'reason' => 'Sakit']);
        $leave->forceFill(['team_id' => $this->team->id, 'user_id' => $this->servant->id, 'is_sudden' => true, 'is_late' => true])->save();

        $note = new KpiNote(['user_id' => $this->servant->id, 'type' => 'fatal', 'occurred_on' => '2027-01-10', 'note' => 'Slide salah']);
        $note->team_id = $this->team->id;
        $note->save();

        $row = $this->row();

        $this->assertSame(1, $row['present']);
        $this->assertSame(2, $row['late']);
        $this->assertSame(18, $row['lateMinutes']);
        $this->assertSame(1, $row['absent']);
        $this->assertSame(1, $row['suddenLeaves']);
        $this->assertSame(0, $row['lateLeaves']);
        // 100 - 7 (late) - 15 (absent) - 5 (sudden) - 20 (fatal)
        $this->assertSame(53, $row['score']);
        $this->assertTrue($row['attention']);
    }

    public function test_leaders_change_weights_and_score_follows(): void
    {
        $this->duty($this->servant, '2027-01-17');

        $this->actingAs($this->leader)->put(route('kpi.weights', $this->team), [
            ...config('modules.kpi.defaults'),
            'absent' => 30,
            'late_tiers' => [['from' => 5, 'points' => 1]],
        ])->assertSessionHasNoErrors();

        $this->team->refresh();
        $this->assertSame(70, $this->row()['score']);
    }

    public function test_three_izin_in_a_row_are_flagged(): void
    {
        $this->duty($this->servant, '2026-12-27', excused: true);
        $this->duty($this->servant, '2027-01-03', excused: true);
        $this->duty($this->servant, '2027-01-10', excused: true);
        $this->duty($this->servant, '2027-01-17', 0);

        $row = $this->row();

        $this->assertSame(1, $row['streaks']);
        $this->assertSame(90, $row['score']);
    }

    public function test_notes_notify_the_servant_and_members_cannot_see_kpi(): void
    {
        Notification::fake();

        $this->actingAs($this->leader)->post(route('kpi.notes.store', $this->team), [
            'user_id' => $this->servant->id,
            'type' => 'warning',
            'occurred_on' => '2027-01-10',
            'note' => 'Datang tidak rapi',
        ])->assertSessionHasNoErrors();

        Notification::assertSentTo($this->servant, ScheduleNotification::class);
        $this->assertSame(95, $this->row()['score']);

        $this->actingAs($this->servant)->get(route('kpi.team', $this->team))->assertForbidden();
        $this->actingAs($this->servant)->post(route('kpi.notes.store', $this->team), [])->assertForbidden();
    }

    public function test_leader_pages_and_api(): void
    {
        $this->duty($this->servant, '2027-01-17');

        $this->actingAs($this->leader)->withSession(['portal' => 'pelayanan'])
            ->get(route('kpi.team', $this->team).'?bulan=2027-01')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('kpi/team')->where('summary.absent', 1)->where('can.weights', true));

        $this->actingAs($this->leader)->withSession(['portal' => 'pelayanan'])
            ->get(route('kpi.dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('kpi/dashboard')->has('teams', 1)->where('teams.0.summary.absent', 1)->where('teams.0.summary.attention', 0));

        $token = app(MobileTokens::class)->issue($this->leader, 'Pixel')['token'];
        $this->withToken($token)->getJson('/api/v1/pelayanan/dasbor')->assertOk()->assertJsonPath('teams.0.name', 'Multimedia');
        $this->withToken($token)->getJson("/api/v1/pelayanan/tim/{$this->team->id}/kpi?bulan=2027-01")->assertOk()->assertJsonPath('summary.absent', 1);
    }

    public function test_superadmin_and_admin_open_kpi_without_being_in_a_team(): void
    {
        foreach ([Role::Superadmin, Role::Admin] as $role) {
            $this->actingAs($this->user($role))
                ->get(route('kpi.team', $this->team).'?bulan=2027-01')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('kpi/team'));
        }
    }
}
