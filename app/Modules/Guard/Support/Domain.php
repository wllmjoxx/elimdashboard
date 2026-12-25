<?php

namespace App\Modules\Guard\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Guard\Notifications\DomainWarning;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;

/**
 * Watches where the site's name leads and how long its certificate lasts.
 * Whoever takes over a domain points it at another server first.
 */
class Domain
{
    /** Hosts renew certificates about a month early; this late it failed. */
    public const DAYS = 10;

    /**
     * Looks, remembers, and tells Superadmins what changed.
     *
     * @return list<string> what is wrong or different, in words
     */
    public function check(): array
    {
        $host = (string) parse_url((string) config('app.url'), PHP_URL_HOST);

        if (! str_contains($host, '.') || filter_var($host, FILTER_VALIDATE_IP)) {
            return [];
        }

        $known = $this->known();
        $now = ['ns' => $this->nameservers($host), 'ip' => $this->addresses($host)];
        $until = $this->certificateUntil($host);
        $found = [];

        foreach (['ns' => 'Nameserver', 'ip' => 'Alamat server'] as $key => $name) {
            $before = $known[$key] ?? [];

            // Nothing found is a hiccup of the lookup, not a change.
            if ($now[$key] === []) {
                $now[$key] = $before;
            } elseif ($before !== [] && $before !== $now[$key]) {
                $found[] = "{$name} {$host} berubah dari ".implode(', ', $before).' menjadi '.implode(', ', $now[$key]).'.';
            }
        }

        $expiring = $until !== null && $until->lt(now()->addDays(self::DAYS));
        $day = $until?->toDateString();

        // Once for each certificate, not every hour.
        if ($expiring && ($known['told'] ?? null) !== $day) {
            $found[] = $until->isPast()
                ? "Sertifikat HTTPS {$host} sudah habis masa berlakunya."
                : "Sertifikat HTTPS {$host} habis pada ".$until->locale('id')->translatedFormat('j F Y').'.';
        }

        File::ensureDirectoryExists(dirname($this->notes()));
        File::put($this->notes(), (string) json_encode([
            ...$now,
            'until' => $until?->getTimestamp() ?? $known['until'] ?? null,
            'told' => $expiring ? $day : null,
            'at' => now()->getTimestamp(),
        ]));

        if ($found !== []) {
            rescue(fn () => Notification::send(
                User::query()->whereHas('roles', fn ($role) => $role->where('name', Role::Superadmin->value))->get(),
                new DomainWarning($found),
            ));
        }

        return $found;
    }

    /**
     * @return array{ns?: list<string>, ip?: list<string>, until?: int|null, told?: string|null, at?: int}
     */
    public function known(): array
    {
        return is_file($this->notes()) ? (array) json_decode((string) file_get_contents($this->notes()), true) : [];
    }

    /**
     * @return list<string>
     */
    protected function nameservers(string $host): array
    {
        // "www.ggpelim.com" has none of its own: ask one level up.
        for ($name = $host; substr_count($name, '.') >= 1; $name = substr($name, strpos($name, '.') + 1)) {
            $found = $this->records($name, DNS_NS, 'target');

            if ($found !== []) {
                return $found;
            }
        }

        return [];
    }

    /**
     * @return list<string>
     */
    protected function addresses(string $host): array
    {
        return $this->records($host, DNS_A, 'ip');
    }

    protected function certificateUntil(string $host): ?CarbonImmutable
    {
        if (! function_exists('stream_socket_client') || ! function_exists('openssl_x509_parse')) {
            return null;
        }

        // Also an expired or wrong certificate has to be read.
        $context = stream_context_create(['ssl' => ['capture_peer_cert' => true, 'verify_peer' => false, 'verify_peer_name' => false, 'peer_name' => $host]]);
        $socket = @stream_socket_client("ssl://{$host}:443", $code, $message, 8, STREAM_CLIENT_CONNECT, $context);

        if ($socket === false) {
            return null;
        }

        $certificate = stream_context_get_params($socket)['options']['ssl']['peer_certificate'] ?? null;
        fclose($socket);
        $until = $certificate !== null ? (openssl_x509_parse($certificate)['validTo_time_t'] ?? null) : null;

        return $until !== null ? CarbonImmutable::createFromTimestamp((int) $until) : null;
    }

    /**
     * @return list<string>
     */
    private function records(string $name, int $type, string $field): array
    {
        $records = function_exists('dns_get_record') ? @dns_get_record($name, $type) : false;
        $found = array_map(strtolower(...), array_column(is_array($records) ? $records : [], $field));
        sort($found);

        return $found;
    }

    private function notes(): string
    {
        return storage_path('app/private/domain.json');
    }
}
