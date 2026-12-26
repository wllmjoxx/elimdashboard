<?php

namespace App\Modules\Schedules\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Position;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Support\TeamAccess;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * A month's schedule: services, how many people each position needs, who
 * serves, and the approval by both the Ketua and the Koordinator.
 */
class Rosters
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly Conflicts $conflicts,
    ) {}

    public function forMonth(Team $team, CarbonInterface $month, ?User $by = null): Roster
    {
        $roster = self::find($team, $month);

        if (! $roster->exists) {
            $roster->created_by = $by?->id;
            $roster->save();
        }

        return $roster;
    }

    /**
     * The month's roster, or an unsaved one.
     */
    public static function find(Team $team, CarbonInterface $month): Roster
    {
        $date = $month->copy()->startOfMonth()->toDateString();
        $roster = Roster::query()->where('team_id', $team->id)->whereDate('month', $date)->first();

        if ($roster === null) {
            $roster = new Roster(['month' => $date]);
            $roster->team_id = $team->id;
        }

        return $roster;
    }

    /**
     * Fills an empty month with the team's regular services, each with its
     * master posts (Pagi and Sore can differ), or every position's default
     * number of people when the service has none set.
     */
    public function generate(Roster $roster): int
    {
        $this->ensureEditable($roster);

        if ($roster->events()->exists()) {
            throw ValidationException::withMessages(['roster' => 'Bulan ini sudah berisi ibadah. Hapus dulu jika ingin membuat ulang.']);
        }

        $team = $roster->team;
        $tz = ScheduleSettings::timezone();
        $services = (array) ScheduleSettings::get($team, 'services');
        $positions = Position::query()->where('team_id', $team->id)->orderBy('sort')->get();
        $count = 0;

        $day = Carbon::parse($roster->month->toDateString(), $tz)->startOfMonth();
        $end = $day->copy()->endOfMonth();

        DB::transaction(function () use ($roster, $services, $positions, $tz, $day, $end, &$count) {
            for (; $day->lte($end); $day = $day->addDay()) {
                foreach ($services as $service) {
                    if (! ScheduleSettings::fallsOn($service, $day)) {
                        continue;
                    }

                    $startsAt = Carbon::parse($day->toDateString().' '.($service['time'] ?? '08:00'), $tz);
                    $this->addEvent($roster, (string) ($service['name'] ?? 'Ibadah'), $startsAt, null, null, $this->posts($service, $positions), $service['kind'] ?? null);
                    $count++;
                }
            }
        });

        return $count;
    }

    /**
     * Brings a month that is still being made in line with changed regular
     * services. Services changed by hand, or that already have people, keep
     * what they have.
     *
     * @param  list<array<string, mixed>>  $before
     */
    public function sync(Roster $roster, array $before): void
    {
        if (! in_array($roster->status, [RosterStatus::Draft, RosterStatus::Rejected], true)) {
            return;
        }

        if (! $roster->events()->exists()) {
            $this->generate($roster);

            return;
        }

        $tz = ScheduleSettings::timezone();
        $positions = Position::query()->where('team_id', $roster->team_id)->orderBy('sort')->get();
        $after = array_values((array) ScheduleSettings::get($roster->team, 'services'));
        $before = array_values($before);
        $same = fn (array $a, array $b, array $keys): bool => collect($keys)->every(fn ($key) => (string) ($a[$key] ?? '') === (string) ($b[$key] ?? ''));
        $all = ['name', 'weekday', 'time', 'week', 'date'];
        $first = Carbon::parse($roster->month->toDateString(), $tz)->startOfMonth();
        $days = collect(range(0, $first->daysInMonth - 1))->map(fn (int $i) => $first->copy()->addDays($i));
        $events = $roster->events()->with(['needs', 'assignments'])->get();
        $of = fn (array $service) => $events->filter(fn (ScheduleEvent $event) => $event->name === ($service['name'] ?? null)
            && $event->local('starts_at')->format('H:i') === ($service['time'] ?? null)
            && ScheduleSettings::fallsOn($service, $event->local('starts_at')));

        DB::transaction(function () use ($roster, $before, $after, $same, $all, $of, $days, $positions, $tz) {
            $kept = [];

            foreach ($before as $i => $old) {
                $match = collect($after)->search(fn (array $new) => $same($old, $new, $all));

                // Only its name or time changed: the same service, renamed.
                if ($match === false && isset($after[$i]) && $same($old, $after[$i], ['weekday', 'week', 'date'])
                    && ! collect($before)->contains(fn (array $other) => $same($other, $after[$i], $all))) {
                    $match = $i;
                }

                $new = $match === false ? null : $after[$match];
                $kept[] = $match;

                foreach ($of($old) as $event) {
                    $untouched = $event->needs->pluck('needed', 'position_id')->sortKeys()->all() === collect($this->posts($old, $positions))->filter()->sortKeys()->all();

                    if ($new === null) {
                        if ($untouched && $event->assignments->isEmpty()) {
                            $event->delete();
                        }

                        continue;
                    }

                    if (! $same($old, $new, ['kind'])) {
                        $event->update(['kind' => $new['kind'] ?? null]);
                    }

                    if (! $same($old, $new, ['name', 'time'])) {
                        $startsAt = Carbon::parse($event->local('starts_at')->toDateString().' '.$new['time'], $tz);
                        $event->update([
                            'name' => $new['name'],
                            'starts_at' => $startsAt->copy()->utc(),
                            'arrive_by' => ScheduleSettings::arriveBy($roster->team, $startsAt, $event->rehearsal_at)->copy()->utc(),
                        ]);
                    }

                    if ($untouched) {
                        foreach ($positions as $position) {
                            $this->setNeed($event, $position, (int) ($this->posts($new, $positions)[$position->id] ?? 0));
                        }
                    }
                }
            }

            foreach ($after as $i => $new) {
                if (in_array($i, $kept, true)) {
                    continue;
                }

                foreach ($days->filter(fn (CarbonInterface $day) => ScheduleSettings::fallsOn($new, $day)) as $day) {
                    $this->addEvent($roster, $new['name'], Carbon::parse("{$day->toDateString()} {$new['time']}", $tz), null, null, $this->posts($new, $positions), $new['kind'] ?? null);
                }
            }
        });
    }

    /**
     * A regular service's own posts, else every position.
     *
     * @param  array<string, mixed>  $service
     * @param  Collection<int, Position>  $positions
     * @return array<int, int>
     */
    private function posts(array $service, Collection $positions): array
    {
        return isset($service['positions']) && is_array($service['positions'])
            ? array_map('intval', array_intersect_key($service['positions'], $positions->keyBy('id')->all()))
            : $positions->pluck('default_slots', 'id')->map(fn ($slots) => (int) $slots)->all();
    }

    /**
     * @param  array<int, int>  $needs  position id => people needed
     */
    public function addEvent(Roster $roster, string $name, CarbonInterface $startsAt, ?CarbonInterface $rehearsalAt, ?CarbonInterface $arriveBy, array $needs = [], ?string $kind = null): ScheduleEvent
    {
        $this->ensureEditable($roster);

        $event = new ScheduleEvent([
            'name' => $name,
            'kind' => $kind,
            'starts_at' => $startsAt->copy()->utc(),
            'rehearsal_at' => $rehearsalAt?->copy()->utc(),
            'arrive_by' => ($arriveBy ?? ScheduleSettings::arriveBy($roster->team, $startsAt, $rehearsalAt))->copy()->utc(),
        ]);
        $event->roster_id = $roster->id;
        $event->team_id = $roster->team_id;
        $event->save();

        foreach ($needs as $positionId => $needed) {
            if ((int) $needed > 0) {
                $event->needs()->create(['position_id' => $positionId, 'needed' => (int) $needed]);
            }
        }

        return $event;
    }

    /**
     * Takes a service away. Whoever was told to serve there hears of it, and
     * a month without services is a draft again, not "Terbit".
     */
    public function removeEvent(ScheduleEvent $event, User $by): void
    {
        $this->ensureEditable($event->roster);
        $roster = $event->roster;
        $people = $roster->isPublished() && $event->starts_at->isFuture()
            ? User::query()->whereIn('id', $event->assignments()->where('status', AssignmentStatus::Assigned->value)->select('user_id'))->get()
            : collect();
        $when = "{$event->name}, {$event->local('starts_at')->translatedFormat('l j F, H.i')}";

        DB::transaction(function () use ($event, $roster) {
            $event->delete();

            if ($roster->status !== RosterStatus::Draft && ! $roster->events()->exists()) {
                $this->backToDraft($roster);
            }
        });

        AuditLog::record('schedules.event.deleted', $roster, ['label' => $when]);
        Notification::send(TeamPeople::except($people, $by), new ScheduleNotification(
            "Tugas dibatalkan: {$event->name}",
            "{$by->name} menghapus {$when} dari jadwal. Anda tidak lagi bertugas di sini.",
            route('schedules.mine'),
        ));
    }

    /** Status, approvals and dates of a month that is not decided yet. */
    private function backToDraft(Roster $roster): void
    {
        $roster->forceFill([
            'status' => RosterStatus::Draft,
            'published_at' => null,
            'submitted_at' => null,
            'leader_approved_by' => null,
            'leader_approved_at' => null,
            'coordinator_approved_by' => null,
            'coordinator_approved_at' => null,
            'rejected_by' => null,
            'rejection_note' => null,
        ])->save();
    }

    public function setNeed(ScheduleEvent $event, Position $position, int $needed): void
    {
        $this->ensureEditable($event->roster);

        if ($needed <= 0) {
            $event->needs()->where('position_id', $position->id)->delete();
            $event->assignments()->where('position_id', $position->id)->delete();

            return;
        }

        $event->needs()->updateOrCreate(['position_id' => $position->id], ['needed' => $needed]);
    }

    /**
     * Sets who serves at one position of a service. Returns warnings
     * (double duty, izin) that do not block.
     *
     * @param  list<int>  $userIds
     * @return list<string>
     */
    public function assign(ScheduleEvent $event, Position $position, array $userIds, User $by): array
    {
        $roster = $event->roster;
        $this->ensureEditable($roster);

        $userIds = array_values(array_unique(array_map('intval', $userIds)));
        $needed = (int) ($event->needs()->where('position_id', $position->id)->value('needed') ?? 0);

        if (count($userIds) > $needed) {
            throw ValidationException::withMessages(['user_ids' => "{$position->name} hanya butuh {$needed} orang."]);
        }

        $members = $event->team->members()
            ->where('status', TeamMemberStatus::Active->value)
            ->whereIn('user_id', $userIds)
            ->pluck('user_id')
            ->all();
        $outsiders = array_diff($userIds, $members);

        if ($outsiders !== []) {
            throw ValidationException::withMessages(['user_ids' => 'Hanya anggota aktif tim yang bisa ditugaskan. Tambahkan emailnya ke tim dulu.']);
        }

        $current = $event->assignments()->where('position_id', $position->id)->where('status', AssignmentStatus::Assigned->value)->get();
        $removed = $current->whereNotIn('user_id', $userIds);
        $added = array_diff($userIds, $current->pluck('user_id')->all());
        $warnings = [];

        foreach ($added as $userId) {
            foreach ($this->conflicts->for($userId, $event) as $warning) {
                $name = User::query()->whereKey($userId)->value('name');
                $warnings[] = "{$name}: {$warning}";
            }
        }

        DB::transaction(function () use ($event, $position, $removed, $added) {
            Assignment::query()->whereKey($removed->pluck('id'))->delete();

            foreach ($added as $userId) {
                $event->assignments()->create(['position_id' => $position->id, 'user_id' => $userId]);
            }
        });

        if ($roster->isPublished()) {
            $this->tellChanged($event, $position, $added, $removed->pluck('user_id')->all(), $by);
        }

        return $warnings;
    }

    /**
     * Sends the month for approval. The sender's own approval counts: a
     * Ketua approves as Ketua, a Koordinator (or above) as Koordinator.
     */
    public function submit(Roster $roster, User $by): void
    {
        if (! in_array($roster->status, [RosterStatus::Draft, RosterStatus::Rejected], true)) {
            throw ValidationException::withMessages(['roster' => 'Jadwal ini sudah dikirim.']);
        }

        if ($roster->draft !== null) {
            throw ValidationException::withMessages(['roster' => 'Masih ada draf yang belum disimpan. Selesaikan drafnya dulu.']);
        }

        if (! $roster->events()->exists()) {
            throw ValidationException::withMessages(['roster' => 'Belum ada ibadah di bulan ini.']);
        }

        $roster->forceFill([
            'status' => RosterStatus::Submitted,
            'submitted_at' => now(),
            'leader_approved_by' => null,
            'leader_approved_at' => null,
            'coordinator_approved_by' => null,
            'coordinator_approved_at' => null,
            'rejected_by' => null,
            'rejection_note' => null,
        ]);

        $this->recordApproval($roster, $by, silentIfNone: true);
        AuditLog::record('schedules.roster.submitted', $roster);

        if ($roster->status === RosterStatus::Submitted) {
            Notification::send(
                TeamPeople::except($this->pendingApprovers($roster), $by),
                new ScheduleNotification(
                    "Jadwal {$roster->team->name} {$roster->label()} menunggu persetujuan",
                    "{$by->name} mengirim jadwal {$roster->label()}. Periksa lalu setujui atau kembalikan untuk diperbaiki.",
                    route('schedules.roster', ['team' => $roster->team_id, 'bulan' => $roster->month->format('Y-m')]),
                    "/jadwal-tim/{$roster->team_id}?bulan={$roster->month->format('Y-m')}",
                    'Periksa jadwal',
                ),
            );
        }
    }

    public function approve(Roster $roster, User $by): void
    {
        $this->ensureApprover($roster, $by);

        if ($roster->status !== RosterStatus::Submitted) {
            throw ValidationException::withMessages(['roster' => 'Jadwal ini tidak sedang menunggu persetujuan.']);
        }

        $this->recordApproval($roster, $by);
        AuditLog::record('schedules.roster.approved', $roster);
    }

    public function reject(Roster $roster, User $by, string $note): void
    {
        $this->ensureApprover($roster, $by);

        if ($roster->status !== RosterStatus::Submitted) {
            throw ValidationException::withMessages(['roster' => 'Jadwal ini tidak sedang menunggu persetujuan.']);
        }
        $roster->forceFill([
            'status' => RosterStatus::Rejected,
            'rejected_by' => $by->id,
            'rejection_note' => $note,
            'leader_approved_by' => null,
            'leader_approved_at' => null,
            'coordinator_approved_by' => null,
            'coordinator_approved_at' => null,
        ])->save();

        AuditLog::record('schedules.roster.rejected', $roster, ['note' => $note]);

        $creator = User::query()->find($roster->created_by);
        Notification::send(
            TeamPeople::except([$creator, ...TeamPeople::level($roster->team, TeamLevel::Leader)], $by),
            new ScheduleNotification(
                "Jadwal {$roster->label()} perlu diperbaiki",
                "{$by->name} mengembalikan jadwal {$roster->team->name} {$roster->label()}: {$note}",
                route('schedules.roster', ['team' => $roster->team_id, 'bulan' => $roster->month->format('Y-m')]),
                "/jadwal-tim/{$roster->team_id}?bulan={$roster->month->format('Y-m')}",
                'Perbaiki jadwal',
            ),
        );
    }

    /**
     * A published month goes back to draft, with its services and people:
     * for Ketua and up, until the first duty has started. After that single
     * duties are changed instead, so attendance stays right.
     */
    public function canWithdraw(Roster $roster, User $user): bool
    {
        return $roster->isPublished()
            && $this->access->rank($user, $roster->team) >= TeamLevel::Leader->rank()
            && $roster->events()->exists()
            && ! $this->started($roster);
    }

    public function withdraw(Roster $roster, User $by): void
    {
        $this->ensureApprover($roster, $by);

        if (! $roster->isPublished()) {
            throw ValidationException::withMessages(['roster' => 'Jadwal ini belum terbit.']);
        }

        if ($this->started($roster)) {
            throw ValidationException::withMessages(['roster' => 'Jadwal ini sudah berjalan, jadi tidak bisa ditarik. Ubah petugas atau ibadahnya langsung.']);
        }

        $this->backToDraft($roster);
        AuditLog::record('schedules.roster.withdrawn', $roster);

        $servants = User::query()
            ->whereIn('id', Assignment::query()
                ->select('user_id')
                ->whereHas('event', fn ($query) => $query->where('roster_id', $roster->id))
                ->where('status', AssignmentStatus::Assigned->value))
            ->get();
        Notification::send(TeamPeople::except($servants->all(), $by), new ScheduleNotification(
            "Jadwal {$roster->team->name} {$roster->label()} ditarik",
            "{$by->name} menarik jadwal {$roster->label()} untuk diperbaiki. Tunggu jadwal barunya terbit.",
            route('schedules.mine'),
        ));
    }

    /** Someone's duty of this month is already behind us. */
    private function started(Roster $roster): bool
    {
        return $roster->events()->where('starts_at', '<=', now()->utc())->whereHas('assignments')->exists();
    }

    /**
     * Sending counts as the sender's own approval; in a team without a
     * Ketua a Koordinator (or above) approves for both, so the month is
     * published at once.
     */
    public function submitPublishes(Roster $roster, User $user): bool
    {
        return $this->access->rank($user, $roster->team) >= TeamLevel::Coordinator->rank()
            && ! $this->hasLevel($roster->team, TeamLevel::Leader);
    }

    /**
     * Which approval this person can give now: 'leader', 'coordinator' or null.
     */
    public function approvalSlot(Roster $roster, User $user): ?string
    {
        if ($roster->status !== RosterStatus::Submitted) {
            return null;
        }

        $team = $roster->team;
        $level = $this->access->membership($user, $team)?->level;
        $rank = $this->access->rank($user, $team);

        if ($roster->leader_approved_at === null && ($level === TeamLevel::Leader || ($rank >= TeamLevel::Coordinator->rank() && ! $this->hasLevel($team, TeamLevel::Leader)))) {
            return 'leader';
        }

        if ($roster->coordinator_approved_at === null && $rank >= TeamLevel::Coordinator->rank() && $roster->leader_approved_by !== $user->id) {
            return 'coordinator';
        }

        return null;
    }

    /**
     * @return list<User>
     */
    public function pendingApprovers(Roster $roster): array
    {
        $team = $roster->team;
        $people = [];

        if ($roster->leader_approved_at === null) {
            array_push($people, ...TeamPeople::level($team, TeamLevel::Leader));
        }

        if ($roster->coordinator_approved_at === null) {
            $coordinators = TeamPeople::level($team, TeamLevel::Coordinator);
            array_push($people, ...($coordinators->isEmpty() ? array_filter([$team->division?->head]) : $coordinators));
        }

        return $people;
    }

    public function ensureEditable(Roster $roster): void
    {
        if ($roster->status === RosterStatus::Submitted) {
            throw ValidationException::withMessages(['roster' => 'Jadwal sedang menunggu persetujuan dan tidak bisa diubah. Minta penyetuju mengembalikannya dulu.']);
        }
    }

    private function recordApproval(Roster $roster, User $by, bool $silentIfNone = false): void
    {
        $slot = $this->approvalSlot($roster, $by);

        if ($slot === null) {
            if ($silentIfNone) {
                $roster->save();

                return;
            }

            throw ValidationException::withMessages(['roster' => 'Anda tidak dapat menyetujui jadwal ini (atau sudah menyetujuinya).']);
        }

        $roster->forceFill(["{$slot}_approved_by" => $by->id, "{$slot}_approved_at" => now()]);

        // A team without a Ketua: the Koordinator (or above) approves for both.
        if (! $this->hasLevel($roster->team, TeamLevel::Leader) && $this->access->rank($by, $roster->team) >= TeamLevel::Coordinator->rank()) {
            $roster->leader_approved_at ??= now();
            $roster->leader_approved_by ??= $by->id;
            $roster->coordinator_approved_at ??= now();
            $roster->coordinator_approved_by ??= $by->id;
        }

        $roster->save();

        if ($roster->leader_approved_at !== null && $roster->coordinator_approved_at !== null) {
            $this->publish($roster);
        }
    }

    private function ensureApprover(Roster $roster, User $by): void
    {
        $rank = $this->access->rank($by, $roster->team);

        abort_unless($rank >= TeamLevel::Leader->rank(), 403, 'Hanya Ketua dan Koordinator yang dapat memutuskan jadwal.');
    }

    private function publish(Roster $roster): void
    {
        $roster->forceFill(['status' => RosterStatus::Published, 'published_at' => now()])->save();
        AuditLog::record('schedules.roster.published', $roster);

        $assignments = Assignment::query()
            ->with(['event', 'position', 'user'])
            ->whereHas('event', fn ($query) => $query->where('roster_id', $roster->id))
            ->where('status', AssignmentStatus::Assigned->value)
            ->get()
            ->groupBy('user_id');

        foreach ($assignments as $duties) {
            $user = $duties->first()->user;
            $lines = $duties->sortBy(fn (Assignment $a) => $a->event->starts_at)
                ->map(fn (Assignment $a) => "{$a->event->local('starts_at')->translatedFormat('l j M, H.i')} {$a->event->name}: {$a->position->name}")
                ->implode('; ');

            $user?->notify(new ScheduleNotification(
                "Jadwal {$roster->team->name} {$roster->label()} sudah terbit",
                "Tugas Anda ({$duties->count()}): {$lines}.",
                route('schedules.mine'),
            ));
        }

        Notification::send(TeamPeople::leaders($roster->team), new ScheduleNotification(
            "Jadwal {$roster->team->name} {$roster->label()} terbit",
            'Jadwal sudah disetujui Ketua dan Koordinator dan dikirim ke semua petugas.',
            route('schedules.roster', ['team' => $roster->team_id, 'bulan' => $roster->month->format('Y-m')]),
            "/jadwal-tim/{$roster->team_id}?bulan={$roster->month->format('Y-m')}",
        ));
    }

    /**
     * @param  list<int>  $added
     * @param  list<int>  $removed
     */
    private function tellChanged(ScheduleEvent $event, Position $position, array $added, array $removed, User $by): void
    {
        $when = "{$event->local('starts_at')->translatedFormat('l j F, H.i')} {$event->name}";

        foreach (User::query()->whereKey($added)->get() as $user) {
            $user->notify(new ScheduleNotification("Tugas baru: {$position->name}", "{$by->name} menugaskan Anda sebagai {$position->name} pada {$when}.", route('schedules.mine')));
        }

        foreach (User::query()->whereKey($removed)->get() as $user) {
            $user->notify(new ScheduleNotification("Tugas dibatalkan: {$position->name}", "{$by->name} mengganti petugas {$position->name} pada {$when}. Anda tidak lagi bertugas di sini.", route('schedules.mine')));
        }

        AuditLog::record('schedules.assignment.changed', $event, ['position' => $position->id, 'added' => $added, 'removed' => $removed]);
    }

    private function hasLevel(Team $team, TeamLevel $level): bool
    {
        return $team->members()->where('status', TeamMemberStatus::Active->value)->where('level', $level->value)->exists();
    }
}
