<?php

namespace App\Modules\Presenter\Support;

/**
 * The PC's code as the app shows it: 16 letters and digits, XXXX-XXXX-XXXX-XXXX.
 */
class HardwareId
{
    public const PATTERN = '/^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/';

    /**
     * Accepts the code typed without dashes or in lower case.
     */
    public static function normalize(mixed $value): string
    {
        if (! is_string($value)) {
            return '';
        }

        $plain = strtoupper((string) preg_replace('/[\s-]+/', '', $value));

        return implode('-', str_split($plain, 4));
    }
}
