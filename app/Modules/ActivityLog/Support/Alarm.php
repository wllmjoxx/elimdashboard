<?php

namespace App\Modules\ActivityLog\Support;

use App\Models\User;
use App\Modules\ActivityLog\Notifications\SecurityAlert;
use App\Modules\Core\Enums\Role;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;

use function Illuminate\Support\defer;

/**
 * Tells Superadmins about attacks as they happen. One warning per source
 * and day: robots knock on every website all day, and a flood of warnings
 * would hide the one that matters.
 */
class Alarm
{
    private const DAY = 86_400;

    /** Failed sign-ins on one account or from one address, in ten minutes. */
    private const GUESSES = 5;

    /** Tries from one address in an hour that make it more than a passer-by. */
    private const INSISTS = 10;

    /**
     * @param  array<string, mixed>  $metadata
     */
    public function hear(string $action, array $metadata): void
    {
        rescue(function () use ($action, $metadata): void {
            $ip = (string) request()->ip();

            if ($action === 'security.login_failed') {
                $email = $metadata['email'] ?? null;
                $account = is_string($email) ? "akun {$email}" : 'sebuah akun';

                foreach (array_filter(['ip' => $ip, 'akun' => $email]) as $kind => $who) {
                    if (RateLimiter::hit("alarm:guess:{$kind}:".sha1((string) $who), 600) === self::GUESSES) {
                        $this->warn("guess:{$kind}:{$who}", new SecurityAlert(
                            'Percobaan masuk berulang',
                            self::GUESSES." kali gagal masuk ke {$account} dalam 10 menit, terakhir dari IP {$ip}.",
                            'Bila bukan pemilik akun, minta ia mengganti password dan menyalakan autentikasi dua langkah.',
                            mail: true,
                        ));

                        return;
                    }
                }

                return;
            }

            if ($action === 'security.probe') {
                $tries = RateLimiter::hit('alarm:probe:'.sha1($ip), 3600);
                $path = mb_substr((string) ($metadata['path'] ?? ''), 0, 80);

                if ($tries === 1) {
                    $this->warn("probe:{$ip}", new SecurityAlert('Percobaan serangan', "IP {$ip} mencari celah lewat {$path}. Permintaannya ditolak.", '', mail: false));
                } elseif ($tries === self::INSISTS) {
                    $this->warn("probes:{$ip}", new SecurityAlert(
                        'Percobaan serangan berulang',
                        self::INSISTS." percobaan mencari celah dari IP {$ip} dalam satu jam, terakhir lewat {$path}. Semuanya ditolak.",
                        'Blokir IP ini di cPanel › IP Blocker bila terus berlanjut.',
                        mail: true,
                    ));
                }

                return;
            }

            if (RateLimiter::hit("alarm:{$action}:".sha1($ip), 3600) === self::INSISTS) {
                $this->warn("{$action}:{$ip}", new SecurityAlert(
                    $action === 'security.forbidden' ? 'Percobaan membuka halaman tanpa izin' : 'Permintaan berlebihan',
                    self::INSISTS." kali dalam satu jam dari IP {$ip}. Semuanya ditolak.",
                    '',
                    mail: false,
                ));
            }
        });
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
            'Bila tidak dikenal, cabut perannya di Cabang & Akses.',
            mail: true,
        ));
    }

    private function warn(string $source, SecurityAlert $alert): void
    {
        // Many addresses at once: enough warnings to know, not hundreds.
        if (! RateLimiter::attempt('alarm:told:'.sha1($source), 1, fn () => true, self::DAY)
            || ! RateLimiter::attempt('alarm:hour:'.($alert->mail ? 'mail' : 'bell'), 15, fn () => true, 3600)) {
            return;
        }

        // After the answer, so an attacker cannot make the site slow; also
        // when that answer is a refusal.
        defer(fn () => rescue(fn () => Notification::sendNow(
            User::query()->whereHas('roles', fn ($role) => $role->where('name', Role::Superadmin->value))->get(),
            $alert,
        )))->always();
    }
}
