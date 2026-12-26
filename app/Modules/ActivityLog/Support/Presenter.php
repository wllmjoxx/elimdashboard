<?php

namespace App\Modules\ActivityLog\Support;

use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Support\UserAgent;
use Illuminate\Support\Str;

/** Turns audit log entries into sentences for the page. */
class Presenter
{
    private const ACTIONS = [
        'auth.login' => 'Masuk',
        'auth.logout' => 'Keluar',
        'auth.password_reset' => 'Mengganti password lewat email',
        'access.role_added' => 'Memberi peran',
        'access.role_removed' => 'Mencabut peran',
        'security.login_failed' => 'Gagal masuk',
        'security.probe' => 'Mencari celah keamanan',
        'security.throttled' => 'Terlalu banyak permintaan',
        'security.forbidden' => 'Membuka halaman tanpa izin',
        'app-download.release.uploaded' => 'Mengunggah versi aplikasi',
        'attendance.corrected' => 'Mengoreksi absen',
        'attendance.request.approved' => 'Menyetujui absen manual',
        'attendance.request.rejected' => 'Menolak absen manual',
        'attendance.request.sent' => 'Mengajukan absen manual',
        'attendance.reminders.updated' => 'Mengubah pengingat absen',
        'attendance.site.created' => 'Menambah lokasi absen',
        'attendance.site.deleted' => 'Menghapus lokasi absen',
        'attendance.site.updated' => 'Mengubah lokasi absen',
        'backup.plan' => 'Mengubah jeda cadangan',
        'backup.sent' => 'Mengirim cadangan database',
        'core.branding.updated' => 'Mengubah logo cabang',
        'core.church.created' => 'Menambah cabang',
        'core.church.deleted' => 'Menghapus cabang',
        'core.church.updated' => 'Mengubah cabang',
        'guard.ip.blocked' => 'Memblokir IP',
        'guard.ip.released' => 'Melepas IP',
        'guard.ip.trusted' => 'Menambah IP ke daftar aman',
        'kpi.note.created' => 'Menambah catatan KPI',
        'kpi.note.deleted' => 'Menghapus catatan KPI',
        'kpi.weights.updated' => 'Mengubah bobot KPI',
        'landing.background.removed' => 'Menghapus latar beranda',
        'landing.background.updated' => 'Mengubah latar beranda',
        'mobile.crashed' => 'Halaman aplikasi HP bermasalah',
        'prayer.deleted' => 'Menghapus pokok doa',
        'prayer.status.changed' => 'Mengubah status pokok doa',
        'prayer.week.exported' => 'Mengekspor pokok doa mingguan',
        'prayer.week.viewed' => 'Membuka pokok doa mingguan',
        'schedules.assignment.changed' => 'Mengubah petugas jadwal',
        'schedules.leave.requested' => 'Mengajukan izin',
        'schedules.roster.approved' => 'Menyetujui jadwal',
        'schedules.roster.published' => 'Menerbitkan jadwal',
        'members.invited' => 'Mengundang jemaat',
        'members.invite_resent' => 'Mengirim ulang undangan jemaat',
        'schedules.event.deleted' => 'Menghapus ibadah dari jadwal',
        'schedules.roster.rejected' => 'Menolak jadwal',
        'schedules.roster.withdrawn' => 'Menarik jadwal yang sudah terbit',
        'schedules.roster.submitted' => 'Mengajukan jadwal',
        'schedules.settings.updated' => 'Mengubah pengaturan jadwal',
        'schedules.swap.requested' => 'Mengirim Request Switch Schedule',
        'teams.division.created' => 'Menambah bidang',
        'teams.division.deleted' => 'Menghapus bidang',
        'teams.division.updated' => 'Mengubah bidang',
        'teams.invite.accepted' => 'Menerima undangan tim',
        'teams.member.added' => 'Menambah anggota tim',
        'teams.member.invite_resent' => 'Mengirim ulang undangan tim',
        'teams.member.removed' => 'Mengeluarkan anggota tim',
        'teams.member.updated' => 'Mengubah anggota tim',
        'teams.officer_access.updated' => 'Mengubah akses pengurus tim',
        'teams.role.deleted' => 'Menghapus posisi tim',
        'teams.role.reviewed' => 'Meninjau posisi tim',
        'teams.role.saved' => 'Menyimpan posisi tim',
        'teams.team.created' => 'Menambah tim',
        'teams.team.updated' => 'Mengubah tim',
    ];

    private const MODELS = [
        'Album' => 'album galeri', 'AlbumPhoto' => 'foto galeri', 'Announcement' => 'pengumuman',
        'AppRelease' => 'versi aplikasi', 'Assignment' => 'petugas jadwal', 'Checkin' => 'absen',
        'Church' => 'cabang', 'Confirmation' => 'konfirmasi hadir', 'Devotional' => 'renungan',
        'Event' => 'kegiatan', 'EventPosition' => 'posisi jadwal', 'GallerySetting' => 'pengaturan galeri',
        'HeroVideo' => 'video beranda', 'KpiNote' => 'catatan KPI', 'Leave' => 'izin',
        'Member' => 'akun', 'MemberProfile' => 'profil jemaat', 'Position' => 'posisi',
        'Roster' => 'jadwal', 'ScheduleEvent' => 'ibadah di jadwal', 'ServiceSchedule' => 'jam ibadah',
        'Site' => 'lokasi absen', 'SiteSection' => 'bagian halaman depan', 'Swap' => 'tukar jadwal',
        'Team' => 'tim', 'TeamDivision' => 'bidang', 'TeamMember' => 'anggota tim', 'TeamRole' => 'posisi tim',
        'Testimony' => 'kesaksian', 'User' => 'akun',
    ];

    /**
     * @return array<string, mixed>
     */
    public function present(AuditLog $log): array
    {
        $data = $log->metadata ?? [];
        $agent = $data['agent'] ?? null;

        return [
            'id' => $log->id,
            'at' => $log->created_at->toIso8601String(),
            'kind' => $this->kind($log->action),
            'action' => $this->action($log->action, $data),
            'detail' => $this->detail($data),
            'user' => $log->user ? ['name' => $log->user->name, 'email' => $log->user->email] : null,
            'email' => $data['email'] ?? null,
            'ip' => $log->ip,
            'device' => UserAgent::describe(is_string($agent) ? $agent : null),
        ];
    }

    private function kind(string $action): string
    {
        return match (Str::before($action, '.')) {
            'auth' => 'login',
            'security' => 'security',
            default => 'change',
        };
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function action(string $action, array $data): string
    {
        $verb = ['data.created' => 'Menambah', 'data.updated' => 'Mengubah', 'data.deleted' => 'Menghapus'][$action] ?? null;

        if ($verb !== null) {
            $model = (string) ($data['model'] ?? 'data');

            return $verb.' '.(self::MODELS[$model] ?? Str::lower(Str::headline($model)));
        }

        return self::ACTIONS[$action] ?? Str::headline(str_replace('.', ' ', $action));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function detail(array $data): ?string
    {
        $fields = $data['fields'] ?? [];
        $roles = $data['roles'] ?? [];

        $parts = array_filter([
            $data['label'] ?? null,
            is_array($roles) && $roles !== [] ? implode(', ', array_map(fn ($role) => Role::tryFrom((string) $role)?->label() ?? $role, $roles)) : null,
            is_array($fields) && $fields !== [] ? 'Kolom: '.implode(', ', $fields) : null,
            isset($data['path']) ? trim(($data['method'] ?? '').' '.$data['path']) : null,
            $data['reason'] ?? null,
            $data['via'] ?? null,
        ], is_string(...));

        return $parts === [] ? null : implode(' · ', $parts);
    }
}
