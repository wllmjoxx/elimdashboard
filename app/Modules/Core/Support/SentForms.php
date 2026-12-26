<?php

namespace App\Modules\Core\Support;

use Illuminate\Cache\RateLimiting\Limit;
use Symfony\Component\HttpFoundation\Response;

/**
 * A limit that counts only forms that were accepted: a field that has to be
 * corrected does not use one up.
 */
class SentForms
{
    public static function perHour(int $times, string $key): Limit
    {
        return Limit::perHour($times)->by($key)->after(fn (Response $response): bool => $response->isSuccessful()
            || ($response->isRedirection() && ! self::refused()));
    }

    /** Errors of this answer; those of the page before it are still there too. */
    private static function refused(): bool
    {
        return request()->hasSession() && in_array('errors', (array) request()->session()->get('_flash.new', []), true);
    }
}
