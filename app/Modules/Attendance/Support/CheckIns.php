<?php

namespace App\Modules\Attendance\Support;

use App\Models\User;
use App\Modules\Attendance\Models\Checkin;
use App\Modules\Attendance\Models\Confirmation;
use App\Modules\Attendance\Models\Site;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Schedules\Support\TeamPeople;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\IpUtils;

/**
 * Check-in at church: only inside the window, and only near the church
 * (GPS within the radius, with a precise enough reading) or on its WiFi.
 */
class CheckIns
{
    public function __construct(private readonly ManualRequests $requests) {}

    /**
     * @param  array{latitude?: float|null, longitude?: float|null, accuracy?: float|null, mocked?: bool|null, wifi_mac?: string|null}  $location
     */
    public function checkIn(Assignment $assignment, User $user, array $location, ?string $ip): Checkin
    {
        $assignment->loadMissing('event.team', 'position');
        abort_unless($assignment->user_id === $user->id, 403, 'Ini bukan tugas Anda.');

        if ($assignment->status !== AssignmentStatus::Assigned) {
            throw ValidationException::withMessages(['assignment' => 'Tugas ini tidak perlu absen.']);
        }

        if (Checkin::query()->where('assignment_id', $assignment->id)->exists()) {
            throw ValidationException::withMessages(['assignment' => 'Anda sudah absen untuk tugas ini.']);
        }

        $event = $assignment->event;
        $now = now();

        if ($now->lt(AttendanceRules::opensAt($event))) {
            throw ValidationException::withMessages(['assignment' => 'Absen dibuka pukul '.AttendanceRules::opensAt($event)->setTimezone((string) config('modules.schedules.timezone'))->format('H.i').'.']);
        }

        if ($now->gt(AttendanceRules::closesAt($event))) {
            throw ValidationException::withMessages(['assignment' => 'Waktu absen sudah lewat. Ajukan absen manual jika Anda hadir.']);
        }

        $site = $this->site($assignment);
        [$method, $distance] = $this->verify($site, $location, $ip);
        $late = max(0, (int) ceil($event->arrive_by->diffInSeconds($now, false) / 60));

        $checkin = Checkin::query()->create([
            'assignment_id' => $assignment->id,
            'user_id' => $user->id,
            'checked_in_at' => $now,
            'method' => $method,
            'latitude' => $location['latitude'] ?? null,
            'longitude' => $location['longitude'] ?? null,
            'accuracy_m' => isset($location['accuracy']) ? (int) round((float) $location['accuracy']) : null,
            'distance_m' => $distance,
            'ip' => $ip,
            'late_minutes' => $late,
        ]);

        Confirmation::query()->firstOrCreate(['assignment_id' => $assignment->id], ['confirmed_at' => $now, 'via' => 'checkin']);

        $time = $now->copy()->setTimezone((string) config('modules.schedules.timezone'))->format('H.i');
        $user->notify(new ScheduleNotification(
            'Absen tercatat',
            "Absen {$assignment->position->name} pukul {$time}".($late > 0 ? ", telat {$late} menit." : ', tepat waktu. Terima kasih!'),
            route('attendance.mine'),
            '/pelayan/absen',
        ));

        if ($late > 0) {
            Notification::send(TeamPeople::except(TeamPeople::leaders($event->team), $user), new ScheduleNotification(
                "Telat {$late} menit: {$user->name}",
                "{$user->name} ({$assignment->position->name}) absen pukul {$time}, harus tiba ".$event->local('arrive_by')->format('H.i').'.',
                route('attendance.team', ['team' => $event->team_id, 'bulan' => $event->local('starts_at')->format('Y-m')]),
                "/jadwal-tim/{$event->team_id}",
            ));
        }

        return $checkin;
    }

    /**
     * What the servant sees before pressing Absen: is it the right duty and
     * time, are they at church, are they on its WiFi. The same rules decide
     * again when they really check in.
     *
     * @param  array{latitude?: float|null, longitude?: float|null, accuracy?: float|null, mocked?: bool|null, wifi_mac?: string|null}  $location
     * @return array{canCheckIn: bool, schedule: array{ok: bool, message: string}, location: array{ok: bool, message: string}, wifi: array{ok: bool, message: string}}
     */
    public function check(Assignment $assignment, array $location, ?string $ip): array
    {
        $assignment->loadMissing('event.team', 'position');
        $event = $assignment->event;
        $time = fn ($moment): string => $moment->copy()->setTimezone((string) config('modules.schedules.timezone'))->format('H.i');
        $status = AttendanceRules::status($assignment, Checkin::query()->where('assignment_id', $assignment->id)->first());
        $open = $status === AttendanceRules::OPEN;

        $schedule = ['ok' => $open, 'message' => match ($status) {
            AttendanceRules::OPEN => 'Absen dibuka sampai '.$time(AttendanceRules::closesAt($event)).'.',
            AttendanceRules::UPCOMING => 'Belum dibuka. Absen mulai '.$event->local('starts_at')->translatedFormat('l, j F').' pukul '.$time(AttendanceRules::opensAt($event)).'.',
            AttendanceRules::ABSENT => 'Waktu absen sudah lewat. Ajukan absen manual jika Anda hadir.',
            AttendanceRules::EXCUSED => 'Anda izin untuk tugas ini.',
            default => 'Anda sudah absen untuk tugas ini.',
        }];

        try {
            $site = $this->site($assignment);
        } catch (ValidationException $error) {
            $missing = ['ok' => false, 'message' => $error->getMessage()];

            return ['canCheckIn' => false, 'schedule' => $schedule, 'location' => $missing, 'wifi' => $missing];
        }

        $onWifi = $this->onWifi($site, $location, $ip);

        try {
            $distance = $this->distance($site, $location);
            $place = ['ok' => true, 'message' => "Di {$site->name}, {$distance} m dari titik absen."];
        } catch (ValidationException $error) {
            $place = ['ok' => false, 'message' => $error->getMessage()];
        }

        return [
            'canCheckIn' => $open && ($onWifi || $place['ok']),
            'schedule' => $schedule,
            'location' => $place,
            'wifi' => ['ok' => $onWifi, 'message' => $onWifi ? 'Tersambung ke WiFi gereja.' : 'Bukan WiFi gereja.'],
        ];
    }

    /**
     * A leader records or removes attendance by hand, with a reason.
     */
    public function correct(Assignment $assignment, User $by, ?int $lateMinutes, string $note): void
    {
        $checkin = Checkin::query()->where('assignment_id', $assignment->id)->first();

        if ($lateMinutes === null) {
            $checkin?->delete();
        } else {
            $checkin ??= new Checkin(['assignment_id' => $assignment->id, 'user_id' => $assignment->user_id]);
            $checkin->fill([
                'checked_in_at' => $checkin->checked_in_at ?? $assignment->event->arrive_by->copy()->addMinutes($lateMinutes),
                'method' => $checkin->method ?? 'manual',
                'late_minutes' => $lateMinutes,
                'corrected_by' => $by->id,
                'correction_note' => $note,
            ])->save();
        }

        $this->requests->settle($assignment, $by, $lateMinutes !== null, $note);

        AuditLog::record('attendance.corrected', $assignment, ['late_minutes' => $lateMinutes, 'note' => $note]);

        $assignment->user?->notify(new ScheduleNotification(
            'Kehadiran Anda dikoreksi',
            "{$by->name} mengoreksi kehadiran Anda: ".($lateMinutes === null ? 'tidak hadir' : ($lateMinutes > 0 ? "hadir, telat {$lateMinutes} menit" : 'hadir tepat waktu'))." ({$note}).",
            route('attendance.mine'),
            '/pelayan/absen',
        ));
    }

    public function confirm(Assignment $assignment, string $via): Confirmation
    {
        return Confirmation::query()->firstOrCreate(['assignment_id' => $assignment->id], ['confirmed_at' => now(), 'via' => $via]);
    }

    public function site(Assignment $assignment): Site
    {
        $site = Site::query()->withoutGlobalScopes()
            ->where(fn ($query) => $query->where('church_id', $assignment->event->team->church_id)->orWhereNull('church_id'))
            ->orderByRaw('church_id is null')
            ->first();

        if ($site === null) {
            throw ValidationException::withMessages(['location' => 'Lokasi gereja untuk absen belum diatur Admin.']);
        }

        return $site;
    }

    /**
     * The app names the router it is on; a browser cannot, so there (and
     * where no router is listed yet) the network's public address counts.
     *
     * @param  array{wifi_mac?: string|null}  $location
     */
    private function onWifi(Site $site, array $location, ?string $ip): bool
    {
        if ($site->wifi_macs && array_key_exists('wifi_mac', $location)) {
            return in_array(Site::mac($location['wifi_mac']), $site->wifi_macs, true);
        }

        return $ip !== null && $site->wifi_ips && IpUtils::checkIp($ip, $site->wifi_ips);
    }

    /**
     * @param  array{latitude?: float|null, longitude?: float|null, accuracy?: float|null, mocked?: bool|null, wifi_mac?: string|null}  $location
     * @return array{0: string, 1: int|null}
     */
    private function verify(Site $site, array $location, ?string $ip): array
    {
        return $this->onWifi($site, $location, $ip) ? ['wifi', null] : ['gps', $this->distance($site, $location)];
    }

    /**
     * Meters from the church; refused when too far or not to be trusted.
     *
     * @param  array{latitude?: float|null, longitude?: float|null, accuracy?: float|null, mocked?: bool|null}  $location
     */
    private function distance(Site $site, array $location): int
    {
        if (! empty($location['mocked'])) {
            throw ValidationException::withMessages(['location' => 'Lokasi palsu (fake GPS) terdeteksi. Matikan aplikasinya, atau sambungkan ke WiFi gereja.']);
        }

        if (! isset($location['latitude'], $location['longitude'])) {
            throw ValidationException::withMessages(['location' => 'Nyalakan lokasi (GPS) atau sambungkan ke WiFi gereja untuk absen.']);
        }

        $distance = $site->distanceTo((float) $location['latitude'], (float) $location['longitude']);
        $accuracy = (float) ($location['accuracy'] ?? PHP_INT_MAX);

        if ($accuracy > $site->max_accuracy_m) {
            throw ValidationException::withMessages(['location' => 'Lokasi kurang akurat ('.round($accuracy).' m). Tunggu sebentar di area terbuka lalu coba lagi, atau sambungkan ke WiFi gereja.']);
        }

        if ($distance > $site->radius_m) {
            throw ValidationException::withMessages(['location' => "Anda {$distance} m dari {$site->name}. Absen hanya bisa dalam {$site->radius_m} m."]);
        }

        return $distance;
    }
}
