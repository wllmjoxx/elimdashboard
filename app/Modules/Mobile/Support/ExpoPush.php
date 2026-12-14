<?php

namespace App\Modules\Mobile\Support;

use App\Modules\Mobile\Models\MobileDevice;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Sends messages through Expo's push service, in batches of at most 100.
 * Phones that Expo reports as unregistered (app removed) are forgotten.
 */
class ExpoPush
{
    /**
     * @param  list<string>  $tokens
     * @param  array<string, mixed>  $data
     * @return int messages accepted by Expo
     */
    public function send(array $tokens, string $title, string $body, array $data = []): int
    {
        if (! config('modules.mobile.push.enabled') || $tokens === []) {
            return 0;
        }

        $accepted = 0;

        foreach (array_chunk(array_values(array_unique($tokens)), (int) config('modules.mobile.push.batch_size')) as $batch) {
            $messages = array_map(fn (string $token) => [
                'to' => $token,
                'title' => $title,
                'body' => $body,
                'data' => $data === [] ? new \stdClass : $data,
                'sound' => 'default',
                'channelId' => 'default',
            ], $batch);

            try {
                $request = Http::acceptJson()->asJson()->timeout(15)->retry(2, 500, throw: false);

                if (filled($accessToken = config('modules.mobile.push.access_token'))) {
                    $request = $request->withToken((string) $accessToken);
                }

                $response = $request->post((string) config('modules.mobile.push.url'), $messages);
            } catch (Throwable $exception) {
                Log::warning('Expo push failed.', ['error' => $exception->getMessage()]);

                continue;
            }

            if (! $response->successful()) {
                Log::warning('Expo push rejected a batch.', ['status' => $response->status(), 'body' => $response->body()]);

                continue;
            }

            $gone = [];

            foreach ((array) $response->json('data', []) as $index => $ticket) {
                if (($ticket['status'] ?? null) === 'ok') {
                    $accepted++;
                } elseif (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered' && isset($batch[$index])) {
                    $gone[] = $batch[$index];
                }
            }

            if ($gone !== []) {
                MobileDevice::query()->whereIn('push_token', $gone)->delete();
            }
        }

        return $accepted;
    }
}
