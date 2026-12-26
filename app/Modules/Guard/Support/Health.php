<?php

namespace App\Modules\Guard\Support;

use App\Models\User;
use App\Modules\Backup\Support\Backups;
use App\Modules\Backup\Support\Plan;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/** The security of the site in a few lines, each good or with what to do. */
class Health
{
    public function __construct(private readonly Guard $guard, private readonly Domain $domain) {}

    /**
     * @return list<array{key: string, title: string, state: 'good'|'warn'|'bad', value: string, todo: string|null, items: list<string>}>
     */
    public function lines(): array
    {
        return array_values(array_filter([$this->files(), $this->backup(), $this->cron(), $this->queue(), $this->domain(), $this->twoFactor(), $this->attacks(), $this->server()]));
    }

    private function files(): array
    {
        $known = $this->guard->known();
        $at = $known['at'] ?? null;

        if ($at === null) {
            return $this->line('files', 'File situs', 'warn', 'Belum diperiksa', 'Tekan Periksa sekarang.');
        }

        $findings = $known['findings'] ?? [];

        return $findings === []
            ? $this->line('files', 'File situs', 'good', 'Sama dengan rilis, '.$this->ago($at))
            : $this->line('files', 'File situs', 'bad', count($findings).' file berubah atau asing', 'Bila bukan Anda yang mengubahnya, ganti password cPanel lalu pasang ulang zip rilis terakhir.', $findings);
    }

    private function backup(): ?array
    {
        if (! config('modules.backup.enabled')) {
            return null;
        }

        $last = app(Backups::class)->kept()[0]['at'] ?? null;

        return match (true) {
            $last === null => $this->line('backup', 'Cadangan database', 'bad', 'Belum ada', 'Buat di Pengaturan, Cadangan database.'),
            $last->lt(now()->subHours(Plan::every() + 1)) => $this->line('backup', 'Cadangan database', 'warn', 'Terakhir '.$this->ago($last->getTimestamp()), 'Seharusnya tiap '.Plan::every().' jam. Periksa cron di cPanel.'),
            Backups::recipients() === [] => $this->line('backup', 'Cadangan database', 'warn', 'Hanya tersimpan di server', 'Isi BACKUP_EMAIL di .env server.'),
            default => $this->line('backup', 'Cadangan database', 'good', 'Terakhir '.$this->ago($last->getTimestamp())),
        };
    }

    /** Tasks run only in the very minute they are planned for. */
    private function cron(): array
    {
        $beats = $this->guard->lastBeats();
        $last = $beats['last'] ?? null;
        $every = $last !== null && ($beats['before'] ?? null) !== null ? (int) round(($last - $beats['before']) / 60) : null;

        return match (true) {
            $last === null => $this->line('cron', 'Tugas otomatis', 'bad', 'Belum pernah berjalan', 'Pasang cron schedule:run setiap menit di cPanel.'),
            $last < now()->subMinutes(20)->getTimestamp() => $this->line('cron', 'Tugas otomatis', 'bad', 'Berhenti sejak '.$this->ago($last), 'Periksa cron schedule:run di cPanel.'),
            $every !== null && $every > 1 && $every !== 5 => $this->line('cron', 'Tugas otomatis', 'warn', "Berjalan tiap {$every} menit", 'Ubah cron schedule:run di cPanel menjadi setiap menit. Bila tidak bisa, pakai */5.'),
            default => $this->line('cron', 'Tugas otomatis', 'good', 'Berjalan, '.$this->ago($last)),
        };
    }

    /** Emails and notifications wait here until the queue cron takes them. */
    private function queue(): ?array
    {
        if (config('queue.default') !== 'database') {
            return null;
        }

        $waiting = DB::table((string) config('queue.connections.database.table', 'jobs'))->where('available_at', '<=', now()->subMinutes(10)->getTimestamp());
        $count = (clone $waiting)->count();

        return $count === 0
            ? $this->line('queue', 'Pengiriman email', 'good', 'Lancar')
            : $this->line('queue', 'Pengiriman email', 'bad', "{$count} email dan notifikasi tertahan sejak ".$this->ago((int) $waiting->min('available_at')), 'Pasang cron queue:work setiap menit di cPanel (deploy/CPANEL.md bagian 9).');
    }

    private function domain(): array
    {
        $known = $this->domain->known();
        $until = isset($known['until']) ? CarbonImmutable::createFromTimestamp((int) $known['until'])->locale('id') : null;

        return match (true) {
            ! isset($known['at']) => $this->line('domain', 'Domain dan HTTPS', 'warn', 'Belum diperiksa', 'Tekan Periksa sekarang.'),
            $until === null || ($known['ip'] ?? []) === [] => $this->line('domain', 'Domain dan HTTPS', 'warn', 'Belum bisa diperiksa dari server'),
            $until->lt(now()->addDays(Domain::DAYS)) => $this->line('domain', 'Domain dan HTTPS', 'bad', $until->isPast() ? 'Sertifikat sudah habis' : 'Sertifikat habis '.$until->translatedFormat('j F Y'), 'Jalankan AutoSSL di cPanel, SSL/TLS Status.'),
            default => $this->line('domain', 'Domain dan HTTPS', 'good', 'Sertifikat berlaku sampai '.$until->translatedFormat('j F Y')),
        };
    }

    private function twoFactor(): array
    {
        $staff = User::query()
            ->whereHas('roles', fn ($role) => $role->whereIn('name', [Role::Superadmin->value, Role::Admin->value]))
            ->withCount('passkeys')
            ->get();
        $open = $staff->filter(fn (User $user) => $user->two_factor_confirmed_at === null && (int) $user->getAttribute('passkeys_count') === 0);

        return $open->isEmpty()
            ? $this->line('two-factor', 'Pengaman akun Admin', 'good', 'Semua memakai verifikasi dua langkah atau passkey')
            : $this->line('two-factor', 'Pengaman akun Admin', 'warn', "{$open->count()} dari {$staff->count()} akun hanya memakai password", 'Nyalakan di Pengaturan, Keamanan, Autentikasi dua langkah.', $open->pluck('name')->values()->all());
    }

    private function attacks(): array
    {
        $since = AuditLog::query()->where('created_at', '>=', now()->subDay());
        $failed = (clone $since)->where('action', 'security.login_failed')->count();
        $probes = (clone $since)->where('action', 'security.probe')->count();

        return $this->line('attacks', '24 jam terakhir', $failed >= 50 ? 'warn' : 'good', $failed + $probes === 0
            ? 'Tidak ada percobaan serangan'
            : "{$probes} percobaan serangan ditolak, {$failed} kali gagal masuk", $failed >= 50 ? 'Lihat akun mana yang dicoba di Riwayat Aktivitas.' : null);
    }

    private function server(): array
    {
        $wrong = array_values(array_filter([
            config('app.debug') ? 'APP_DEBUG menyala: pesan galat bisa membocorkan data. Ubah ke false di .env.' : null,
            ! str_starts_with((string) config('app.url'), 'https://') ? 'APP_URL belum memakai https.' : null,
            ! config('session.secure') && ! request()->isSecure() ? 'Situs dibuka tanpa https.' : null,
            is_file(base_path('.env')) && DIRECTORY_SEPARATOR === '/' && (fileperms(base_path('.env')) & 0004) !== 0 ? 'File .env bisa dibaca akun lain di server. Ubah izinnya menjadi 600 di File Manager.' : null,
        ]));

        return $wrong === []
            ? $this->line('server', 'Pengaturan server', 'good', 'Aman')
            : $this->line('server', 'Pengaturan server', 'warn', count($wrong).' perlu diperbaiki', null, $wrong);
    }

    private function ago(int $time): string
    {
        return CarbonImmutable::createFromTimestamp($time)->locale('id')->diffForHumans();
    }

    /**
     * @param  'good'|'warn'|'bad'  $state
     * @param  list<string>  $items
     */
    private function line(string $key, string $title, string $state, string $value, ?string $todo = null, array $items = []): array
    {
        return ['key' => $key, 'title' => $title, 'state' => $state, 'value' => $value, 'todo' => $todo, 'items' => $items];
    }
}
