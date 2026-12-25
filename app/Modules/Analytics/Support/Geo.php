<?php

namespace App\Modules\Analytics\Support;

use MaxMind\Db\Reader;
use Throwable;

/**
 * Rough place of an IP address (country, region, city) from a file on this
 * server. It is where the provider is known to be, not where a person is.
 */
class Geo
{
    private ?Reader $reader = null;

    public function ready(): bool
    {
        return is_file((string) config('modules.analytics.geo_file'));
    }

    /**
     * @return array{country: string|null, region: string|null, city: string|null}
     */
    public function locate(?string $ip): array
    {
        $nowhere = ['country' => null, 'region' => null, 'city' => null];

        if ($ip === null || ! $this->ready() || ! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return $nowhere;
        }

        try {
            $this->reader ??= new Reader((string) config('modules.analytics.geo_file'));
            $found = $this->reader->get($ip);
        } catch (Throwable) {
            return $nowhere;
        }

        $text = fn (string $key): ?string => ($value = data_get($found, $key)) !== null ? mb_substr((string) $value, 0, 80) : null;

        return [
            'country' => $text('country.iso_code'),
            'region' => $text('subdivisions.0.names.en'),
            'city' => $text('city.names.en'),
        ];
    }

    public function forget(): void
    {
        $this->reader = null;
    }
}
