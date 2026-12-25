<?php

namespace App\Modules\Presenter\Support;

use App\Modules\Presenter\Models\Code;
use App\Modules\Presenter\Notifications\ConfirmationCode;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

use function Illuminate\Support\defer;

/**
 * Six-digit codes sent by email. A code works once, for one purpose and one
 * address, for a few minutes and a few guesses. Only a keyed hash is stored.
 */
class Codes
{
    /**
     * @param  string  $purpose  what the code confirms, e.g. "license:5:user:2"
     * @param  string  $about  the same for the reader of the email
     * @param  array<string, mixed>|null  $payload  data kept until confirmed
     */
    public function send(string $purpose, string $email, string $about, ?array $payload = null): void
    {
        $email = Str::lower(trim($email));
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        $minutes = (int) config('modules.presenter.code.minutes');

        Code::query()->updateOrCreate(['purpose' => $purpose, 'email' => $email], [
            'code_hash' => $this->hash($purpose, $code),
            'payload' => $payload,
            'attempts' => 0,
            'expires_at' => now()->addMinutes($minutes),
        ]);

        $send = fn () => Notification::route('mail', $email)->notifyNow(new ConfirmationCode($code, $about, $minutes));

        // Same delivery as the sign-in codes (Core): right after the response,
        // except under `php artisan serve`, which cannot do that.
        PHP_SAPI === 'cli-server' ? dispatch($send) : defer($send);
    }

    /**
     * The code when it is right, and used up by that; null when it is not.
     */
    public function use(string $purpose, string $email, string $code): ?Code
    {
        return DB::transaction(function () use ($purpose, $email, $code) {
            $found = Code::query()
                ->where('purpose', $purpose)
                ->where('email', Str::lower(trim($email)))
                ->lockForUpdate()
                ->first();

            if (! $found || ! $found->isUsable()) {
                return null;
            }

            if (! hash_equals($found->code_hash, $this->hash($purpose, preg_replace('/\D/', '', $code) ?? ''))) {
                $found->increment('attempts');

                return null;
            }

            $found->delete();

            return $found;
        });
    }

    private function hash(string $purpose, string $code): string
    {
        return hash_hmac('sha256', $purpose.'|'.$code, (string) config('app.key'));
    }
}
