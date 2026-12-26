<?php

namespace App\Modules\ActivityLog\Support;

use App\Models\User;
use App\Modules\ActivityLog\Notifications\SecurityAlert;
use App\Modules\Core\Enums\Role;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;

use function Illuminate\Support\defer;

/**
 * Tells Superadmins about attacks as they happen. Each source has one
 * warning in the bell that comes back up with the new count at every try,
 * so nothing is missed and the bell does not fill up; emails come at most
 * once an hour per source.
 */
class Alarm
{
    /** Failed sign-ins on one account or from one address, in ten minutes. */
    private const GUESSES = 5;

    /** Tries from one address in an hour that make it more than a passer-by. */
    private const INSISTS = 10;

    /** Times a minute one source may ring: an attack must not wear out the database. */
    private const RINGS = 20;

    /**
     * @param  array<string, mixed>  $metadata
     */
    public function hear(string $action, array $metadata): void
    {
        rescue(function () use ($action, $metadata): void {
            $ip = (string) request()->ip();

            if ($action === 'security.login_failed') {
                $this->guess($ip, $metadata['email'] ?? null);

                return;
            }

            $tries = RateLimiter::hit("alarm:{$action}:".sha1($ip), 3600);

            if ($action === 'security.probe') {
                $path = mb_substr((string) ($metadata['path'] ?? ''), 0, 80);
                $this->warn("probe:{$ip}", new SecurityAlert(
                    $tries < self::INSISTS ? 'Percobaan serangan' : 'Percobaan serangan berulang',
                    ($tries === 1 ? "IP {$ip} mencari celah" : "{$tries} percobaan mencari celah dari IP {$ip} dalam satu jam").", terakhir lewat {$path}. Semuanya ditolak.",
                    'IP ini diminta verifikasi. Bila terus berlanjut, blokir di Riwayat Aktivitas, tab Keamanan.',
                    mail: $tries >= self::INSISTS,
                ));

                return;
            }

            // Everyone opens a wrong page now and then.
            if ($tries >= self::INSISTS) {
                $this->warn("{$action}:{$ip}", new SecurityAlert(
                    $action === 'security.forbidden' ? 'Percobaan membuka halaman tanpa izin' : 'Permintaan berlebihan',
                    "{$tries} kali dalam satu jam dari IP {$ip}. Semuanya ditolak.",
                    '',
                    mail: false,
                ));
            }
        });
    }

    private function guess(string $ip, mixed $email): void
    {
        $account = is_string($email) ? "akun {$email}" : 'sebuah akun';

        // By account first: guesses from many addresses are one attack.
        foreach (array_filter(['akun' => is_string($email) ? $email : null, 'ip' => $ip]) as $kind => $who) {
            $tries[$kind] = RateLimiter::hit("alarm:guess:{$kind}:".sha1($who), 600);
        }

        foreach ($tries ?? [] as $kind => $count) {
            if ($count >= self::GUESSES) {
                $this->warn("guess:{$kind}:".($kind === 'ip' ? $ip : $email), new SecurityAlert(
                    'Percobaan masuk berulang',
                    "{$count} kali gagal masuk ke {$account} dalam 10 menit, terakhir dari IP {$ip}.",
                    'Bila bukan pemilik akun, minta ia mengganti password dan menyalakan autentikasi dua langkah.',
                    mail: true,
                ));

                return;
            }
        }
    }

    /**
     * Someone was given the run of the admin pages.
     *
     * @param  list<string>  $roles
     */
    public function access(User $actor, ?string $name, array $roles): void
    {
        $given = array_values(array_intersect($roles, [Role::Superadmin->value, Role::Admin->value]));

        if ($given === []) {
            return;
        }

        $label = implode(', ', array_map(fn (string $role) => Role::from($role)->label(), $given));
        $this->warn('access:'.sha1($actor->id.$name.$label), new SecurityAlert(
            'Akses Admin diberikan',
            "{$actor->name} memberi peran {$label} kepada {$name}.",
            'Bila tidak dikenal, cabut perannya.',
            mail: true,
        ));
    }

    private function warn(string $source, SecurityAlert $alert): void
    {
        $key = sha1($source);

        if (! RateLimiter::attempt("alarm:ring:{$key}", self::RINGS, fn () => true, 60)) {
            return;
        }

        // Many addresses at once: enough warnings to know, not hundreds.
        if (RateLimiter::attempts("alarm:known:{$key}") === 0 && ! RateLimiter::attempt('alarm:new', 60, fn () => true, 3600)) {
            return;
        }

        RateLimiter::hit("alarm:known:{$key}", 86_400);
        $mail = $alert->mail
            && RateLimiter::attempt("alarm:mail:{$key}", 1, fn () => true, 3600)
            && RateLimiter::attempt('alarm:mails', 15, fn () => true, 3600);
        $alert = new SecurityAlert($alert->title, $alert->body, $alert->advice, $mail, $key);

        // After the answer, so an attacker cannot make the site slow; also
        // when that answer is a refusal.
        defer(fn () => rescue(function () use ($alert, $key): void {
            $people = User::query()->whereHas('roles', fn ($role) => $role->where('name', Role::Superadmin->value))->get();

            // The new count takes the place of the last one, on top and unread.
            DatabaseNotification::query()
                ->where('type', SecurityAlert::class)
                ->whereIn('notifiable_id', $people->modelKeys())
                ->where('data->source', $key)
                ->where('created_at', '>=', now()->subDay())
                ->delete();
            Notification::sendNow($people, $alert);
        }), always: true);
    }
}
