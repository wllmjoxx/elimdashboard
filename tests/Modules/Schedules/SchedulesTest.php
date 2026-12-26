<?php

namespace Tests\Modules\Schedules;

use App\Models\User;
use App\Modules\Members\Models\Member;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Position;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Models\Swap;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Schedules\Support\RosterImage;
use App\Modules\Schedules\Support\Rosters;
use App\Modules\Schedules\Support\RosterSheet;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Schedules\Support\ScheduleView;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\Team;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Reader\XLSX\Reader;
use OpenSpout\Writer\XLSX\Writer;
use Tests\Modules\Teams\TeamsTestCase;

class SchedulesTest extends TeamsTestCase
{
    private User $leader;

    private User $coordinator;

    private Position $slides;

    protected function setUp(): void
    {
        parent::setUp();

        // Monday 14 Dec 2026, 10.00 WIB; next month is January 2027 (5 Sundays).
        Carbon::setTestNow(Carbon::parse('2026-12-14 10:00', 'Asia/Jakarta'));

        $this->leader = $this->serving(TeamLevel::Leader);
        $this->coordinator = $this->serving(TeamLevel::Coordinator);
        $this->slides = new Position(['name' => 'Operator Slide', 'default_slots' => 2]);
        $this->slides->team_id = $this->team->id;
        $this->slides->save();
    }

    private function generate(): Roster
    {
        $this->actingAs($this->leader)->post(route('schedules.generate', ['team' => $this->team, 'bulan' => '2027-01']))->assertSessionHasNoErrors();

        return Roster::query()->firstOrFail();
    }

    private function firstEvent(): ScheduleEvent
    {
        return ScheduleEvent::query()->orderBy('starts_at')->firstOrFail();
    }

    public function test_month_is_generated_from_regular_services(): void
    {
        $roster = $this->generate();

        $this->assertSame(5, $roster->events()->count());
        $event = $this->firstEvent();
        $this->assertSame('2027-01-03 08:00', $event->local('starts_at')->format('Y-m-d H:i'));
        // 90 minutes before the service by default.
        $this->assertSame('06:30', $event->local('arrive_by')->format('H:i'));
        $this->assertSame(2, $event->needs()->first()->needed);

        $this->actingAs($this->leader)->get(route('schedules.roster', ['team' => $this->team, 'bulan' => '2027-01']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('schedules/roster')->has('roster.events', 5)->where('roster.can.manage', true));
    }

    public function test_rehearsal_moves_the_arrival_time(): void
    {
        $roster = $this->generate();

        $this->actingAs($this->leader)->post(route('schedules.events.store', ['team' => $this->team, 'bulan' => '2027-01']), [
            'name' => 'Natal Anak', 'date' => '2027-01-09', 'starts_at' => '08:00', 'rehearsal_at' => '06:30',
        ])->assertSessionHasNoErrors();

        $event = $roster->events()->where('name', 'Natal Anak')->firstOrFail();
        $this->assertSame('06:00', $event->local('arrive_by')->format('H:i'));
    }

    public function test_assigning_checks_quota_membership_and_warns_on_double_duty(): void
    {
        $this->generate();
        $event = $this->firstEvent();
        $a = $this->serving(TeamLevel::Member);
        $b = $this->serving(TeamLevel::Member);
        $outsider = $this->user();
        $url = route('schedules.events.assign', [$this->team, $event]);

        $this->actingAs($this->leader)->put($url, ['position_id' => $this->slides->id, 'user_ids' => [$a->id, $b->id, $this->leader->id]])
            ->assertSessionHasErrors('user_ids');
        $this->actingAs($this->leader)->put($url, ['position_id' => $this->slides->id, 'user_ids' => [$outsider->id]])
            ->assertSessionHasErrors('user_ids');
        $this->actingAs($this->leader)->put($url, ['position_id' => $this->slides->id, 'user_ids' => [$a->id, $b->id]])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('warnings', []);

        // Second position the same day for A: warned, not blocked.
        $sound = new Position(['name' => 'Sound', 'default_slots' => 1]);
        $sound->team_id = $this->team->id;
        $sound->save();
        $this->actingAs($this->leader)->put(route('schedules.events.need', [$this->team, $event]), ['position_id' => $sound->id, 'needed' => 1]);
        $this->actingAs($this->leader)->put($url, ['position_id' => $sound->id, 'user_ids' => [$a->id]])
            ->assertSessionHas('warnings', fn ($warnings) => count($warnings) === 1 && str_contains($warnings[0], 'Sudah bertugas di hari yang sama'));
    }

    public function test_month_needs_both_leader_and_coordinator_and_then_notifies_servants(): void
    {
        Notification::fake();
        $this->generate();
        $servant = $this->serving(TeamLevel::Member);
        $this->actingAs($this->leader)->put(route('schedules.events.assign', [$this->team, $this->firstEvent()]), ['position_id' => $this->slides->id, 'user_ids' => [$servant->id]]);

        $month = ['team' => $this->team, 'bulan' => '2027-01'];

        // The Ketua sends it: his own approval counts.
        $this->actingAs($this->leader)->post(route('schedules.submit', $month))->assertSessionHasNoErrors();
        $roster = Roster::query()->firstOrFail();
        $this->assertSame(RosterStatus::Submitted, $roster->status);
        $this->assertSame($this->leader->id, $roster->leader_approved_by);
        Notification::assertSentTo(Member::query()->findOrFail($this->coordinator->id), ScheduleNotification::class);

        // Locked while waiting; servants cannot see it yet.
        $this->actingAs($this->leader)->put(route('schedules.events.assign', [$this->team, $this->firstEvent()]), ['position_id' => $this->slides->id, 'user_ids' => []])
            ->assertSessionHasErrors('roster');
        $this->actingAs($servant)->get(route('schedules.roster', $month))->assertForbidden();
        $this->actingAs($this->leader)->post(route('schedules.approve', $month))->assertSessionHasErrors('roster');

        $this->actingAs($this->coordinator)->post(route('schedules.approve', $month))->assertSessionHasNoErrors();
        $this->assertSame(RosterStatus::Published, $roster->fresh()->status);

        Notification::assertSentTo(User::query()->findOrFail($servant->id), ScheduleNotification::class, fn ($n) => str_contains($n->text, 'Operator Slide'));
        $this->actingAs($servant)->get(route('schedules.mine'))
            ->assertInertia(fn (Assert $page) => $page->component('schedules/mine')->has('duties', 1)->where('duties.0.position', 'Operator Slide'));
    }

    public function test_coordinator_can_send_it_back_with_a_note(): void
    {
        $this->generate();
        $month = ['team' => $this->team, 'bulan' => '2027-01'];
        $this->actingAs($this->leader)->post(route('schedules.submit', $month));

        $this->actingAs($this->coordinator)->post(route('schedules.reject', $month), ['note' => 'Minggu ke-2 kurang orang'])->assertSessionHasNoErrors();

        $roster = Roster::query()->firstOrFail();
        $this->assertSame(RosterStatus::Rejected, $roster->status);
        $this->assertNull($roster->leader_approved_at);
    }

    public function test_the_template_lists_names_and_comes_back_as_a_draft(): void
    {
        $this->generate();
        $a = $this->serving(TeamLevel::Member, null, $this->user(attributes: ['name' => 'Andi']));
        $b = $this->serving(TeamLevel::Member, null, $this->user(attributes: ['name' => 'Budi']));
        $twin = $this->serving(TeamLevel::Member, null, $this->user(attributes: ['name' => 'budi']));
        $month = ['team' => $this->team, 'bulan' => '2027-01'];

        $file = $this->actingAs($this->leader)->get(route('schedules.template', $month))->assertOk()->baseResponse->getFile()->getPathname();
        $all = $this->readXlsx($file);
        // Services side by side, a line for each person a post takes.
        $this->assertSame('JADWAL', $all[0][0]);
        $this->assertCount(7, $all[0]);
        $this->assertSame(["P{$this->slides->id}", "{$this->slides->name} 1"], array_slice($all[6], 0, 2));
        $this->assertSame("{$this->slides->name} 2", $all[7][1]);
        $rows = array_slice($all, 0, 8);
        // Second sheet: everyone to pick from, leaders too, namesakes apart.
        $names = array_column(array_slice($all, 9), 0);
        $this->assertContains('Andi', $names);
        $this->assertContains($this->leader->name, $names);
        $this->assertContains("Budi ({$b->email})", $names);

        $zip = new \ZipArchive;
        $zip->open($file);
        $xml = (string) $zip->getFromName('xl/worksheets/sheet1.xml');
        $this->assertNotFalse(simplexml_load_string($xml));
        $this->assertStringContainsString('<dataValidation type="list"', $xml);
        $this->assertStringContainsString('Anggota!$A$2:$A$', $xml);
        $zip->close();

        // By name, by label and by (old sheets) email; one name nobody has.
        $rows = array_map(fn (array $row) => array_pad($row, 7, ''), $rows);
        $rows[6][2] = "andi, Budi ({$b->email})";
        $rows[6][3] = strtoupper($twin->email);
        $rows[7][4] = 'Orang Luar';
        $this->post(route('schedules.import', $month), ['file' => $this->xlsx($rows)])->assertSessionHasNoErrors();
        $this->assertSame(0, Assignment::query()->count());

        $this->get(route('schedules.roster', $month))->assertInertia(fn (Assert $page) => $page
            ->where('draft.errors', 1)
            ->where('draft.rows.0.people.0.userId', $a->id)
            ->where('draft.rows.0.people.1.userId', $b->id)
            ->where('draft.rows.1.people.0.userId', $twin->id)
            ->where('draft.rows.2.people.0.message', 'Tidak terdaftar sebagai anggota tim'));
        $this->post(route('schedules.draft.apply', $month))->assertSessionHasErrors('roster');
        $this->post(route('schedules.submit', $month))->assertSessionHasErrors('roster');

        // Fixed on the page: only that row is sent, the rest stays.
        $this->put(route('schedules.draft.save', $month), ['rows' => [['code' => "{$rows[0][4]}-{$rows[6][0]}", 'people' => [$a->email]]]])->assertSessionHasNoErrors();
        $this->post(route('schedules.draft.apply', $month))->assertSessionHasNoErrors();
        $this->assertEqualsCanonicalizing([$a->id, $b->id, $twin->id, $a->id], Assignment::query()->pluck('user_id')->all());
        $this->assertNull(Roster::query()->sole()->draft);
    }

    public function test_the_draft_marks_a_name_used_twice_on_one_day_and_izin(): void
    {
        $roster = $this->generate();
        $a = $this->serving(TeamLevel::Member);
        $event = $roster->events()->firstOrFail();
        $sound = Position::query()->forceCreate(['team_id' => $this->team->id, 'name' => 'Soundman', 'default_slots' => 1]);
        $event->needs()->create(['position_id' => $sound->id, 'needed' => 1]);
        $next = $roster->events()->skip(1)->firstOrFail();
        Leave::query()->forceCreate(['team_id' => $this->team->id, 'user_id' => $a->id, 'starts_on' => $next->local('starts_at')->toDateString(), 'ends_on' => $next->local('starts_at')->toDateString(), 'reason' => 'x', 'status' => 'approved']);
        $month = ['team' => $this->team, 'bulan' => '2027-01'];

        $this->actingAs($this->leader)->put(route('schedules.draft.save', $month), ['rows' => [
            ['code' => "J{$event->id}-P{$this->slides->id}", 'people' => [$a->email]],
            ['code' => "J{$event->id}-P{$sound->id}", 'people' => [$a->email]],
            ['code' => "J{$next->id}-P{$this->slides->id}", 'people' => [$a->email]],
            ['code' => 'J999-P999', 'people' => [$a->email]],
        ]])->assertSessionHasNoErrors();

        $draft = app(RosterSheet::class)->draft($roster->refresh());
        $rows = collect($draft['rows'])->keyBy('code');
        $this->assertSame([1, 0], [$draft['clashes'], $draft['errors']]);
        $this->assertSame('clash', $rows["J{$event->id}-P{$this->slides->id}"]['people'][0]['status']);
        $this->assertSame("Bentrok: {$this->slides->name} dengan Soundman", $rows["J{$event->id}-P{$this->slides->id}"]['people'][0]['message']);
        $this->assertSame('clash', $rows["J{$event->id}-P{$sound->id}"]['people'][0]['status']);
        $this->assertSame('warning', $rows["J{$next->id}-P{$this->slides->id}"]['people'][0]['status']);
        $this->assertFalse($rows->has('J999-P999'));
        $this->assertSame(3, $draft['people'][0]['raya']['total']);

        // Too many for a post is an error.
        $this->put(route('schedules.draft.save', $month), ['rows' => [['code' => "J{$event->id}-P{$sound->id}", 'people' => [$a->email, $this->leader->email]]]]);
        $this->assertSame(1, app(RosterSheet::class)->draft($roster->refresh())['errors']);

        $this->delete(route('schedules.draft.discard', $month))->assertSessionHasNoErrors();
        $this->assertNull($roster->refresh()->draft);
    }

    public function test_draft_can_be_sent_for_approval_and_only_makers_reach_it(): void
    {
        $this->generate();
        $member = $this->serving(TeamLevel::Member);
        $month = ['team' => $this->team, 'bulan' => '2027-01'];
        $code = 'J'.ScheduleEvent::query()->min('id')."-P{$this->slides->id}";
        $rows = ['rows' => [['code' => $code, 'people' => [$member->email]]]];

        $this->actingAs($member)->put(route('schedules.draft.save', $month), $rows)->assertForbidden();
        $this->actingAs($member)->post(route('schedules.draft.apply', $month))->assertForbidden();
        $this->actingAs($member)->delete(route('schedules.draft.discard', $month))->assertForbidden();
        $this->actingAs($member)->get(route('schedules.template', $month))->assertForbidden();
        $this->actingAs($member)->put(route('schedules.posts', $month), [])->assertForbidden();

        $this->actingAs($this->leader)->put(route('schedules.draft.save', $month), $rows)->assertSessionHasNoErrors();
        // The coordinator approves, but does not get the draft's emails.
        $this->post(route('schedules.draft.apply', $month), ['send' => true])->assertSessionHasNoErrors();
        $this->assertSame(RosterStatus::Submitted, Roster::query()->sole()->status);
        $this->put(route('schedules.draft.save', $month), $rows)->assertSessionHasErrors('roster');
    }

    public function test_posts_come_first_and_the_month_follows_them(): void
    {
        $sound = Position::query()->forceCreate(['team_id' => $this->team->id, 'name' => 'Soundman', 'default_slots' => 1]);
        $this->team->forceFill(['settings' => null])->save();
        $month = ['team' => $this->team, 'bulan' => '2027-01'];
        $this->actingAs($this->leader)->get(route('schedules.template', $month))->assertSessionHasErrors('roster');

        $morning = ['name' => 'Ibadah Pagi', 'weekday' => 0, 'time' => '08:00', 'positions' => [$this->slides->id => 2]];
        $prayer = ['name' => 'Doa Impartasi', 'weekday' => 5, 'week' => 5, 'time' => '19:00', 'kind' => 'komisi', 'positions' => [$sound->id => 1]];
        $this->put(route('schedules.posts', $month), ['services' => [[...$morning, 'positions' => [$this->slides->id => 0]]]])->assertSessionHasErrors('services.0.positions');
        $this->put(route('schedules.posts', $month), ['services' => [$morning, $prayer]])->assertSessionHasNoErrors();

        // Five Sundays, and only the last Friday.
        $names = fn () => ScheduleEvent::query()->orderBy('starts_at')->get()->map(fn (ScheduleEvent $e) => $e->name.' '.$e->local('starts_at')->format('j H:i'));
        $this->assertSame(['Doa Impartasi 29 19:00'], $names()->filter(fn ($n) => str_starts_with($n, 'Doa'))->values()->all());
        $this->assertCount(6, $names());
        $this->assertSame('komisi', ScheduleEvent::query()->where('name', 'Doa Impartasi')->sole()->kind);

        // A service with its own numbers keeps them; the others follow.
        $custom = ScheduleEvent::query()->where('name', 'Ibadah Pagi')->firstOrFail();
        $custom->needs()->update(['needed' => 4]);
        $this->put(route('schedules.posts', $month), ['services' => [[...$morning, 'time' => '09:00', 'positions' => [$this->slides->id => 1, $sound->id => 1]]]])->assertSessionHasNoErrors();
        $this->assertCount(5, $names());
        $this->assertTrue($names()->every(fn ($n) => str_ends_with($n, '09:00')));
        $this->assertSame([$this->slides->id => 4], $custom->needs()->pluck('needed', 'position_id')->all());
        $other = ScheduleEvent::query()->whereKeyNot($custom->id)->firstOrFail();
        $this->assertEquals([$this->slides->id => 1, $sound->id => 1], $other->needs()->pluck('needed', 'position_id')->all());

        $this->get(route('schedules.template', $month))->assertOk();
    }

    public function test_month_picture_is_a_jpg_for_team_members_only(): void
    {
        $this->generate();
        $url = route('schedules.image', ['team' => $this->team, 'bulan' => '2027-01']);

        $response = $this->actingAs($this->leader)->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $info = getimagesizefromstring($response->getContent());
        $this->assertSame([1080, IMAGETYPE_JPEG], [$info[0], $info[2]]);
        $this->assertGreaterThanOrEqual(1350, $info[1]);

        if ($dir = getenv('ROSTER_IMAGE_DIR')) {
            // Sample pictures for a visual check (not part of the test run).
            $people = collect(['Yohanes Pratama', 'Maria Angelina Kusuma', 'Daniel Wijaya', 'Ruth Simanjuntak'])
                ->map(fn ($name) => $this->serving(TeamLevel::Member, null, $this->user(attributes: ['name' => $name])));
            $fill = function ($roster) use ($people) {
                foreach (ScheduleEvent::query()->where('roster_id', $roster->id)->with('needs')->get() as $i => $event) {
                    foreach ($event->needs as $need) {
                        foreach ($people->shuffle()->take($need->needed) as $person) {
                            $event->assignments()->create(['position_id' => $need->position_id, 'user_id' => $person->id]);
                        }
                    }
                }
            };
            $first = Rosters::find($this->team, Carbon::create(2027, 1, 1));
            $fill($first);
            file_put_contents("{$dir}/2027-01.jpg", app(RosterImage::class)->render($first->load('team')));

            // A long month (extra services) turns into a 16:9 picture.
            $long = Rosters::find($this->team, Carbon::create(2027, 2, 1));
            $long->save();
            app(Rosters::class)->generate($long);
            foreach ([4, 11, 18, 25] as $day) {
                app(Rosters::class)->addEvent($long, 'Ibadah Sore', Carbon::create(2027, 2, $day, 17, 0, 0, 'Asia/Jakarta')->next(Carbon::SUNDAY)->setTime(17, 0), null, null, [$this->slides->id => 2]);
            }
            app(Rosters::class)->addEvent($long, 'Kaum Wanita', Carbon::create(2027, 2, 4, 18, 0, 0, 'Asia/Jakarta'), null, null, [$this->slides->id => 1]);
            $fill($long);
            file_put_contents("{$dir}/long.jpg", app(RosterImage::class)->render($long->load('team')));
            $long->events()->delete();
            $long->delete();

            foreach (range(2, 12) as $month) {
                $roster = Rosters::find($this->team, Carbon::create(2027, $month, 1));
                $roster->save();
                app(Rosters::class)->generate($roster);
                $fill($roster);
                file_put_contents(sprintf('%s/2027-%02d.jpg', $dir, $month), app(RosterImage::class)->render($roster->load('team')));
            }
        }

        $this->actingAs($this->user())->get($url)->assertForbidden();

        // The app downloads it through the API with its token.
        $token = app(MobileTokens::class)->issue($this->leader, 'Pixel')['token'];
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->get("/api/v1/kelola/tim/{$this->team->id}/jadwal/gambar?bulan=2027-01")
            ->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    }

    public function test_template_of_an_empty_month_is_filled_with_regular_services(): void
    {
        $this->actingAs($this->leader)->put(route('schedules.posts', ['team' => $this->team, 'bulan' => '2027-02']), ['services' => [['name' => 'Ibadah Raya', 'weekday' => 0, 'time' => '08:00', 'positions' => [$this->slides->id => 2]]]])->assertSessionHasNoErrors();
        $response = $this->get(route('schedules.template', ['team' => $this->team, 'bulan' => '2027-01']))->assertOk();
        $rows = $this->readXlsx($response->baseResponse->getFile()->getPathname());

        $this->assertCount(7, $rows[0]);
        $this->assertMatchesRegularExpression('/^J\d+$/', (string) $rows[0][2]);
    }

    public function test_an_excel_file_that_unpacks_too_big_is_refused(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        $zip = new \ZipArchive;
        $zip->open($path, \ZipArchive::OVERWRITE);
        $zip->addFromString('xl/worksheets/sheet1.xml', str_repeat('A', 21 * 1024 * 1024));
        $zip->close();
        $file = new UploadedFile($path, 'jadwal.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', null, true);

        $this->actingAs($this->leader)
            ->post(route('schedules.import', ['team' => $this->team, 'bulan' => '2027-01']), ['file' => $file])
            ->assertSessionHasErrors(['file' => 'Isi berkas terlalu besar untuk jadwal satu bulan. Gunakan template .xlsx dari halaman ini.']);
    }

    public function test_swap_is_accepted_by_the_teammate_and_leaders_are_told(): void
    {
        Notification::fake();
        [$a, $b] = [$this->serving(TeamLevel::Member), $this->serving(TeamLevel::Member)];
        $assignment = $this->published($a);

        $this->actingAs($a)->post(route('schedules.swaps.store'), ['assignment_id' => $assignment->id, 'target_user_id' => $b->id])->assertSessionHasNoErrors();
        $swap = Swap::query()->firstOrFail();
        Notification::assertSentTo(User::query()->findOrFail($b->id), ScheduleNotification::class);

        $this->actingAs($a)->post(route('schedules.swaps.answer', $swap), ['decision' => 'accept'])->assertForbidden();
        $this->actingAs($b)->post(route('schedules.swaps.answer', $swap), ['decision' => 'accept'])->assertSessionHasNoErrors();

        $this->assertSame(AssignmentStatus::Swapped, $assignment->fresh()->status);
        $this->assertTrue(Assignment::query()->where('user_id', $b->id)->where('swapped_from_id', $assignment->id)->exists());
        Notification::assertSentTo(Member::query()->findOrFail($this->leader->id), ScheduleNotification::class, fn ($n) => str_contains($n->subject, 'Switch Schedule'));
    }

    public function test_a_colleague_hears_when_a_swap_is_taken_back(): void
    {
        [$a, $b] = [$this->serving(TeamLevel::Member), $this->serving(TeamLevel::Member)];
        $assignment = $this->published($a);
        $this->actingAs($a)->post(route('schedules.swaps.store'), ['assignment_id' => $assignment->id, 'target_user_id' => $b->id])->assertSessionHasNoErrors();

        Notification::fake();
        $this->post(route('schedules.swaps.cancel', Swap::query()->sole()))->assertSessionHasNoErrors();
        Notification::assertSentTo($b, ScheduleNotification::class, fn (ScheduleNotification $n) => str_contains($n->subject, 'membatalkan'));
    }

    public function test_only_teammates_who_are_free_that_day_can_be_asked(): void
    {
        [$a, $b, $free, $away] = [$this->serving(TeamLevel::Member), $this->serving(TeamLevel::Member), $this->serving(TeamLevel::Member), $this->serving(TeamLevel::Member)];
        $assignment = $this->published($a);
        $event = $assignment->event;
        $sound = new Position(['name' => 'Sound', 'default_slots' => 1]);
        $sound->team_id = $this->team->id;
        $sound->save();
        $busy = $event->assignments()->create(['position_id' => $sound->id, 'user_id' => $b->id]);
        $leave = new Leave(['starts_on' => $event->local('starts_at')->toDateString(), 'ends_on' => $event->local('starts_at')->toDateString(), 'reason' => 'Keluar kota']);
        $leave->forceFill(['team_id' => $this->team->id, 'user_id' => $away->id, 'status' => 'pending'])->save();

        $names = collect($this->app->make(ScheduleView::class)->mine($a)['duties'][0]['candidates'])->pluck('userId');
        $this->assertTrue($names->contains($free->id));
        $this->assertFalse($names->contains($a->id) || $names->contains($b->id) || $names->contains($away->id));

        foreach ([$b, $away] as $person) {
            // Also when an older app says the double duty was confirmed.
            $this->actingAs($a)->post(route('schedules.swaps.store'), ['assignment_id' => $assignment->id, 'target_user_id' => $person->id, 'confirm' => true])
                ->assertSessionHasErrors('target_user_id');
        }

        // Switching two positions of the same service leaves nobody twice.
        $this->actingAs($a)->post(route('schedules.swaps.store'), ['assignment_id' => $assignment->id, 'target_user_id' => $b->id, 'target_assignment_id' => $busy->id])
            ->assertSessionHasNoErrors();
    }

    public function test_a_switch_is_refused_when_the_day_filled_up_meanwhile(): void
    {
        [$a, $b] = [$this->serving(TeamLevel::Member), $this->serving(TeamLevel::Member)];
        $assignment = $this->published($a);
        $this->actingAs($a)->post(route('schedules.swaps.store'), ['assignment_id' => $assignment->id, 'target_user_id' => $b->id])->assertSessionHasNoErrors();
        $assignment->event->assignments()->create(['position_id' => $assignment->position_id, 'user_id' => $b->id]);

        $this->actingAs($b)->post(route('schedules.swaps.answer', Swap::query()->firstOrFail()), ['decision' => 'accept'])->assertSessionHasErrors('target_user_id');
        $this->assertSame(AssignmentStatus::Assigned, $assignment->fresh()->status);
    }

    public function test_leave_is_marked_late_or_sudden_and_excuses_duties_when_approved(): void
    {
        Notification::fake();
        $a = $this->serving(TeamLevel::Member);
        $assignment = $this->published($a);

        // January comes out on 1 Jan; izin is on time until 24 Dec, seven
        // days before the last day of December.
        Carbon::setTestNow(Carbon::parse('2026-12-25 10:00', 'Asia/Jakarta'));
        $this->actingAs($a)->post(route('schedules.leaves.store'), [
            'team_id' => $this->team->id, 'starts_on' => '2027-01-03', 'ends_on' => '2027-01-03', 'reason' => 'Ke luar kota',
        ])->assertSessionHasNoErrors();

        $leave = Leave::query()->firstOrFail();
        $this->assertTrue($leave->is_late);
        $this->assertFalse($leave->is_sudden);
        Notification::assertSentTo(Member::query()->findOrFail($this->leader->id), ScheduleNotification::class, fn ($n) => str_contains($n->subject, 'terlambat'));

        $member = $this->serving(TeamLevel::Member);
        $this->actingAs($member)->post(route('schedules.leaves.review', [$this->team, $leave]), ['decision' => 'approve'])->assertForbidden();
        $this->actingAs($this->leader)->post(route('schedules.leaves.review', [$this->team, $leave]), ['decision' => 'approve'])->assertSessionHasNoErrors();
        $this->assertSame(AssignmentStatus::Excused, $assignment->fresh()->status);

        // On the morning of a duty: sudden.
        Carbon::setTestNow(Carbon::parse('2027-01-10 05:00', 'Asia/Jakarta'));
        $this->published($a, '2027-01-10');
        $this->actingAs($a)->post(route('schedules.leaves.store'), [
            'team_id' => $this->team->id, 'starts_on' => '2027-01-10', 'ends_on' => '2027-01-10', 'reason' => 'Sakit',
        ]);
        $this->assertTrue(Leave::query()->latest('id')->firstOrFail()->is_sudden);

        // The servant follows each izin on its own page.
        $this->actingAs($a)->get(route('schedules.leaves.mine'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('schedules/my-leaves')
                ->has('leaves', 2)
                ->where('leaves.1.status', 'approved')
                ->where('leaves.1.reviewer', $this->leader->name));
    }

    public function test_a_team_chooses_when_its_schedule_comes_out(): void
    {
        $january = Carbon::parse('2027-01-01', 'Asia/Jakarta');
        $dates = fn (): array => [
            ScheduleSettings::publishDate($this->team->fresh(), $january)->toDateString(),
            ScheduleSettings::leaveDeadline($this->team->fresh(), $january)->toDateString(),
        ];
        $this->team->forceFill(['settings' => null])->save();
        $this->assertSame(['2027-01-01', '2026-12-24'], $dates());

        // Chosen before there was a choice: a day of the month before stays.
        $this->team->forceFill(['settings' => ['schedules' => ['publish_day' => 25]]])->save();
        $this->assertSame(['2026-12-25', '2026-12-18'], $dates());

        $rules = ['leave_deadline_days' => 7, 'sudden_leave_hours' => 12, 'arrive_minutes_before_service' => 90, 'arrive_minutes_before_rehearsal' => 30];
        $save = fn (array $data) => $this->actingAs($this->leader)->put(route('schedules.settings', $this->team), [...$rules, ...$data]);

        // The day only matters for the month before.
        $save(['publish_when' => 'first_week', 'publish_day' => 0])->assertSessionHasNoErrors();
        $this->assertSame(['2027-01-07', '2026-12-24'], $dates());
        $save(['publish_when' => 'previous', 'publish_day' => 0])->assertSessionHasErrors('publish_day');
        $save(['publish_when' => 'previous', 'publish_day' => 20])->assertSessionHasNoErrors();
        $this->assertSame(['2026-12-20', '2026-12-13'], $dates());

        // Older apps send only the day.
        $save(['publish_day' => 0])->assertSessionHasErrors('publish_day');
        $save(['publish_day' => 22])->assertSessionHasNoErrors();
        $this->assertSame('2026-12-22', $dates()[0]);
        $save(['publish_when' => 'nanti'])->assertSessionHasErrors('publish_when');
    }

    public function test_a_service_on_one_date_and_older_sheets(): void
    {
        $month = ['team' => $this->team, 'bulan' => '2027-01'];
        $weekly = ['name' => 'Ibadah Raya', 'weekday' => 0, 'time' => '08:00', 'positions' => [$this->slides->id => 1]];
        $once = ['name' => 'Ibadah Awal Tahun', 'weekday' => 0, 'week' => 6, 'time' => '17:00', 'positions' => [$this->slides->id => 2]];

        $this->actingAs($this->leader)->put(route('schedules.posts', $month), ['services' => [$once]])
            ->assertSessionHasErrors(['services.0.date' => 'Pilih tanggal ibadahnya.']);
        $this->put(route('schedules.posts', $month), ['services' => [$weekly, [...$once, 'date' => '2027-01-01']]])->assertSessionHasNoErrors();

        $event = ScheduleEvent::query()->where('name', 'Ibadah Awal Tahun')->sole();
        $this->assertSame('2027-01-01 17:00', $event->local('starts_at')->format('Y-m-d H:i'));
        $this->assertSame(5, ScheduleEvent::query()->where('name', 'Ibadah Raya')->count());

        // Another date moves it, and only it.
        $this->put(route('schedules.posts', $month), ['services' => [$weekly, [...$once, 'date' => '2027-01-02']]])->assertSessionHasNoErrors();
        $event = ScheduleEvent::query()->where('name', 'Ibadah Awal Tahun')->sole();
        $this->assertSame('2027-01-02', $event->local('starts_at')->toDateString());

        // Sheets downloaded before the new layout still work.
        $a = $this->serving(TeamLevel::Member);
        $code = "J{$event->id}-P{$this->slides->id}";
        $this->post(route('schedules.import', $month), ['file' => $this->xlsx([
            ['Kode', 'Tanggal', 'Ibadah', 'Jenis', 'Jam', 'Harus tiba', 'Posisi', 'Butuh', 'Cek', 'Petugas 1', 'Petugas 2'],
            [$code, '', '', '', '', '', '', 2, '', $a->email, ''],
        ])])->assertSessionHasNoErrors();
        $this->assertSame([$a->email], Roster::query()->sole()->draft[$code]);
    }

    public function test_a_published_month_can_be_withdrawn_until_it_starts(): void
    {
        Notification::fake();
        $roster = $this->generate();
        $a = $this->serving(TeamLevel::Member);
        $event = $roster->events()->firstOrFail();
        $event->assignments()->create(['position_id' => $this->slides->id, 'user_id' => $a->id]);
        $roster->forceFill(['status' => RosterStatus::Published, 'published_at' => now()])->save();
        $url = route('schedules.withdraw', ['team' => $this->team, 'bulan' => '2027-01']);

        $this->travelTo($event->starts_at->copy()->subDay());
        $this->actingAs($a)->post($url)->assertForbidden();
        $this->actingAs($this->leader)->post($url)->assertSessionHasNoErrors();
        $roster->refresh();
        $this->assertSame([RosterStatus::Draft, null], [$roster->status, $roster->published_at]);
        $this->assertSame(1, $event->assignments()->count());
        Notification::assertSentTo($a, ScheduleNotification::class);
        $this->post($url)->assertSessionHasErrors('roster');

        // A duty is behind us: attendance counts, so no way back.
        $roster->forceFill(['status' => RosterStatus::Published])->save();
        $this->travelTo($event->starts_at->copy()->addHour());
        $this->post($url)->assertSessionHasErrors('roster');
        $this->assertTrue($roster->refresh()->isPublished());
    }

    public function test_posts_are_put_in_order(): void
    {
        $make = function (string $name, int $sort, ?Team $team = null): Position {
            $position = new Position(['name' => $name, 'sort' => $sort]);
            $position->team_id = ($team ?? $this->team)->id;
            $position->save();

            return $position;
        };
        Position::query()->where('team_id', $this->team->id)->delete();
        [$a, $b, $c] = [$make('Lirik', 0), $make('Streaming', 1), $make('Lighting', 2)];
        $other = Team::query()->create(['name' => 'Usher', 'church_id' => $this->elim->id]);
        $foreign = $make('Pintu', 9, $other);
        $service = ['name' => 'Ibadah Raya', 'weekday' => 0, 'time' => '08:00', 'positions' => [$a->id => 1]];

        $this->actingAs($this->leader)->put(route('schedules.posts', $this->team), ['services' => [$service], 'order' => [$c->id, $foreign->id, $a->id, $b->id]])->assertSessionHasNoErrors();

        $this->get(route('schedules.roster', $this->team))->assertInertia(fn (Assert $page) => $page
            ->where('positions.0.name', 'Lighting')->where('positions.1.name', 'Lirik')->where('positions.2.name', 'Streaming'));
        // Another team's position is left alone.
        $this->assertSame(9, $foreign->fresh()->sort);
    }

    public function test_a_published_month_without_services_is_a_draft_again(): void
    {
        Notification::fake();
        $a = $this->serving(TeamLevel::Member);
        $event = $this->published($a)->event;
        $roster = $event->roster;
        $other = $event->replicate();
        $other->starts_at = $event->starts_at->copy()->addWeek();
        $other->save();

        $this->actingAs($this->leader)->delete(route('schedules.events.destroy', [$this->team, $event]))->assertSessionHasNoErrors();
        Notification::assertSentTo($a, ScheduleNotification::class, fn (ScheduleNotification $n) => str_starts_with($n->subject, 'Tugas dibatalkan'));
        $this->assertTrue($roster->refresh()->isPublished());

        foreach ($roster->events()->get() as $other) {
            $this->delete(route('schedules.events.destroy', [$this->team, $other]))->assertSessionHasNoErrors();
        }

        $this->assertSame([RosterStatus::Draft, null], [$roster->refresh()->status, $roster->published_at]);

        // Months left behind before this was fixed.
        $roster->forceFill(['status' => RosterStatus::Published, 'published_at' => now()])->save();
        (require app_path('Modules/Schedules/Database/Migrations/2026_12_26_900000_reopen_months_without_services.php'))->up();
        $this->assertSame(RosterStatus::Draft, $roster->refresh()->status);
    }

    public function test_izin_takes_any_day_until_the_month_is_out(): void
    {
        $a = $this->serving(TeamLevel::Member);
        $this->published($a);
        $ask = fn (string $from, string $to) => $this->actingAs($a)->post(route('schedules.leaves.store'), [
            'team_id' => $this->team->id, 'starts_on' => $from, 'ends_on' => $to, 'reason' => 'Ke luar kota',
        ]);

        // January is out: only days with a duty.
        $ask('2027-01-05', '2027-01-06')->assertSessionHasErrors(['starts_on' => 'Jadwal bulan itu sudah terbit dan Anda tidak bertugas di tanggal itu.']);
        $ask('2027-01-03', '2027-01-03')->assertSessionHasNoErrors();
        // February is not made yet: any day, services or none.
        $ask('2027-02-02', '2027-02-04')->assertSessionHasNoErrors();
        $ask('2027-01-30', '2027-02-01')->assertSessionHasNoErrors();
        $this->assertSame(3, Leave::query()->count());

        $this->get(route('schedules.leaves.mine'))->assertInertia(fn (Assert $page) => $page
            ->where('teams.0.publishedMonths', ['2027-01'])
            ->has('teams.0.myDuties', 1)->where('teams.0.myDuties.0.date', '2027-01-03')
            ->has('teams.0.leaveDeadlines.2027-02'));

        $this->actingAs($a)->post(route('schedules.leaves.store'), [
            'team_id' => $this->team->id, 'starts_on' => '2027-01-03', 'ends_on' => '2027-01-03', 'reason' => '',
        ])->assertSessionHasErrors('reason');

        $this->actingAs($a)->get(route('schedules.swaps.mine'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('schedules/my-swaps'));
    }

    public function test_service_form_and_izin_respect_access(): void
    {
        $this->generate();
        $event = $this->firstEvent();
        $member = $this->serving(TeamLevel::Member);
        $form = ['name' => 'Ibadah Raya', 'date' => '2027-01-03', 'starts_at' => '08:00'];

        // A plain member cannot change a service or its people per position.
        $this->actingAs($member)->put(route('schedules.events.update', [$this->team, $event]), $form + [
            'needs' => [['position_id' => $this->slides->id, 'needed' => 0]],
        ])->assertForbidden();

        // Another team's position is ignored, not attached.
        $other = $this->team->replicate(['slug']);
        $other->name = 'Tim Lain';
        $other->save();
        $foreign = new Position(['name' => 'Asing', 'default_slots' => 1]);
        $foreign->team_id = $other->id;
        $foreign->save();
        $this->actingAs($this->leader)->put(route('schedules.events.update', [$this->team, $event]), $form + [
            'needs' => [['position_id' => $foreign->id, 'needed' => 4]],
        ])->assertSessionHasNoErrors();
        $this->assertFalse($event->needs()->where('position_id', $foreign->id)->exists());

        // Nobody cancels someone else's izin.
        $this->published($member);
        $this->actingAs($member)->post(route('schedules.leaves.store'), [
            'team_id' => $this->team->id, 'starts_on' => '2027-01-03', 'ends_on' => '2027-01-03', 'reason' => 'Sakit',
        ])->assertSessionHasNoErrors();
        $leave = Leave::query()->latest('id')->firstOrFail();
        $this->actingAs($this->leader)->post(route('schedules.leaves.cancel', $leave))->assertForbidden();

        // Taken back: those who were asked to decide hear of it.
        Notification::fake();
        $this->actingAs($member)->post(route('schedules.leaves.cancel', $leave))->assertSessionHasNoErrors();
        Notification::assertSentTo(Member::query()->findOrFail($this->leader->id), ScheduleNotification::class, fn (ScheduleNotification $n) => str_starts_with($n->subject, 'Izin dibatalkan'));

        // Someone outside the team cannot ask izin for it.
        $outsider = $this->serving(TeamLevel::Member, $other);
        $this->actingAs($outsider)->post(route('schedules.leaves.store'), [
            'team_id' => $this->team->id, 'starts_on' => '2027-01-03', 'ends_on' => '2027-01-03', 'reason' => 'x',
        ])->assertForbidden();
    }

    public function test_service_form_sets_people_per_position(): void
    {
        $roster = $this->generate();
        $camera = new Position(['name' => 'Kamera', 'default_slots' => 1]);
        $camera->team_id = $this->team->id;
        $camera->save();
        $event = $this->firstEvent();

        $this->actingAs($this->leader)->put(route('schedules.events.update', [$this->team, $event]), [
            'name' => 'Ibadah Raya', 'date' => '2027-01-03', 'starts_at' => '08:00',
            'needs' => [['position_id' => $this->slides->id, 'needed' => 0], ['position_id' => $camera->id, 'needed' => 3]],
        ])->assertSessionHasNoErrors();

        $this->assertSame([$camera->id => 3], $event->needs()->pluck('needed', 'position_id')->all());

        $this->actingAs($this->leader)->post(route('schedules.events.store', ['team' => $this->team, 'bulan' => '2027-01']), [
            'name' => 'Doa Malam', 'date' => '2027-01-08', 'starts_at' => '19:00',
            'needs' => [['position_id' => $this->slides->id, 'needed' => 1], ['position_id' => $camera->id, 'needed' => 0]],
        ])->assertSessionHasNoErrors();

        $added = $roster->events()->where('name', 'Doa Malam')->firstOrFail();
        $this->assertSame([$this->slides->id => 1], $added->needs()->pluck('needed', 'position_id')->all());
    }

    public function test_each_regular_service_has_its_own_master_posts(): void
    {
        $sound = new Position(['name' => 'Soundman', 'default_slots' => 1]);
        $sound->team_id = $this->team->id;
        $sound->save();
        $other = Team::query()->create(['name' => 'Musik', 'division_id' => $this->division->id, 'church_id' => $this->elim->id]);
        $foreign = Position::query()->forceCreate(['team_id' => $other->id, 'name' => 'Asing', 'default_slots' => 1]);

        $this->actingAs($this->leader)->put(route('schedules.posts', ['team' => $this->team, 'bulan' => '2027-01']), [
            'services' => [
                ['name' => 'Ibadah Pagi', 'weekday' => 0, 'time' => '08:00', 'positions' => [$this->slides->id => 2, $sound->id => 1]],
                ['name' => 'Ibadah Sore', 'weekday' => 0, 'time' => '17:00', 'positions' => [$this->slides->id => 0, $sound->id => 1, $foreign->id => 3]],
            ],
        ])->assertSessionHasNoErrors();

        $roster = Roster::query()->sole();

        $this->assertSame(10, $roster->events()->count());
        $morning = $roster->events()->where('name', 'Ibadah Pagi')->firstOrFail();
        $evening = $roster->events()->where('name', 'Ibadah Sore')->firstOrFail();
        $this->assertEqualsCanonicalizing([$this->slides->id => 2, $sound->id => 1], $morning->needs()->pluck('needed', 'position_id')->all());
        // 0 = not at this service; another team's position is dropped.
        $this->assertSame([$sound->id => 1], $evening->needs()->pluck('needed', 'position_id')->all());
    }

    public function test_week_view_counts_people_per_week_and_lists_komisi(): void
    {
        $roster = $this->generate();
        $a = $this->serving(TeamLevel::Member);
        $first = $this->firstEvent();

        $this->actingAs($this->leader)->post(route('schedules.events.store', ['team' => $this->team, 'bulan' => '2027-01']), [
            'name' => 'Kaum Wanita', 'date' => '2027-01-07', 'starts_at' => '18:00',
            'venue' => 'Aula Spoude', 'rehearsal_notes' => '1. Sabtu 2 Jan, 14.00', 'songs' => "Sungguh Besar\nBapa Engkau", 'notes' => 'Standby 16.00',
            'needs' => [['position_id' => $this->slides->id, 'needed' => 1]],
        ])->assertSessionHasNoErrors();
        $komisi = $roster->events()->where('name', 'Kaum Wanita')->firstOrFail();
        $this->assertSame('Aula Spoude', $komisi->venue);
        $this->assertSame('Standby 16.00', $komisi->notes);

        // A serves Sunday 3 Jan and Thursday 7 Jan: same Monday–Sunday week? No:
        // 3 Jan is the Sunday closing the week of 28 Dec.
        $this->actingAs($this->leader)->put(route('schedules.events.assign', [$this->team, $first]), ['position_id' => $this->slides->id, 'user_ids' => [$a->id]]);
        $this->actingAs($this->leader)->put(route('schedules.events.assign', [$this->team, $komisi]), ['position_id' => $this->slides->id, 'user_ids' => [$a->id]]);
        $second = $roster->events()->orderBy('starts_at')->get()->firstWhere(fn ($e) => $e->local('starts_at')->toDateString() === '2027-01-10');
        $this->actingAs($this->leader)->put(route('schedules.events.assign', [$this->team, $second]), ['position_id' => $this->slides->id, 'user_ids' => [$a->id]]);

        $this->actingAs($this->leader)->get(route('schedules.roster', ['team' => $this->team, 'bulan' => '2027-01']))
            ->assertInertia(fn (Assert $page) => $page
                ->has('roster.weeks', 5)
                ->where('roster.weeks.0.key', '2026-12-28')
                ->where('roster.events', fn ($events) => collect($events)->firstWhere('name', 'Kaum Wanita')['regular'] === false
                    && collect($events)->firstWhere('name', 'Kaum Wanita')['venue'] === 'Aula Spoude'
                    && collect($events)->firstWhere('name', 'Ibadah Raya')['regular'] === true)
                ->where('roster.people.0.userId', $a->id)
                ->where('roster.people.0.total', 3)
                ->where('roster.people.0.weeks', ['2026-12-28' => 1, '2027-01-04' => 2])
                ->where('roster.people.0.raya', ['total' => 2, 'weeks' => ['2026-12-28' => 1, '2027-01-04' => 1]])
                ->where('roster.people.0.komisi', ['total' => 1, 'weeks' => ['2027-01-04' => 1]])
                ->where('roster.people.0.topPositions.0', ['position' => 'Operator Slide', 'count' => 3]));

        // Members see the published month, without the counters.
        Roster::query()->whereKey($roster->id)->update(['status' => RosterStatus::Published->value]);
        $this->actingAs($a)->get(route('schedules.roster', ['team' => $this->team, 'bulan' => '2027-01']))
            ->assertInertia(fn (Assert $page) => $page->has('roster.events', 6)->where('roster.people', []));
    }

    public function test_app_endpoints(): void
    {
        $a = $this->serving(TeamLevel::Member);
        $this->published($a);
        $token = ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($a, 'Tes')['token']];

        $this->getJson('/api/v1/pelayanan/jadwal', $token)
            ->assertOk()
            ->assertJsonPath('duties.0.position', 'Operator Slide')
            ->assertJsonPath('duties.0.arriveBy', '06:30')
            ->assertJsonPath('teams.0.name', 'Multimedia');

        $this->getJson("/api/v1/pelayanan/tim/{$this->team->id}/jadwal?bulan=2027-01", $token)
            ->assertOk()
            ->assertJsonPath('roster.status', 'published');
    }

    /**
     * A published January with $user as Operator Slide on the given Sunday.
     */
    private function published(User $user, string $date = '2027-01-03'): Assignment
    {
        $roster = Rosters::find($this->team, Carbon::parse('2027-01-01'));
        $roster->forceFill(['status' => RosterStatus::Published, 'published_at' => now()])->save();

        $event = new ScheduleEvent([
            'name' => 'Ibadah Raya',
            'starts_at' => Carbon::parse("{$date} 08:00", 'Asia/Jakarta')->utc(),
            'arrive_by' => Carbon::parse("{$date} 06:30", 'Asia/Jakarta')->utc(),
        ]);
        $event->roster_id = $roster->id;
        $event->team_id = $this->team->id;
        $event->save();
        $event->needs()->create(['position_id' => $this->slides->id, 'needed' => 2]);

        return $event->assignments()->create(['position_id' => $this->slides->id, 'user_id' => $user->id]);
    }

    /**
     * @return list<list<mixed>>
     */
    private function readXlsx(string $path): array
    {
        $reader = new Reader;
        $reader->open($path);
        $rows = [];

        foreach ($reader->getSheetIterator() as $sheet) {
            foreach ($sheet->getRowIterator() as $row) {
                $rows[] = $row->toArray();
            }
        }

        $reader->close();

        return $rows;
    }

    /**
     * @param  list<list<mixed>>  $rows
     */
    private function xlsx(array $rows): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'tes').'.xlsx';
        $writer = new Writer;
        $writer->openToFile($path);

        foreach ($rows as $row) {
            $writer->addRow(Row::fromValues($row));
        }

        $writer->close();

        return new UploadedFile($path, 'jadwal.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', null, true);
    }
}
