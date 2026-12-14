<?php

namespace App\Modules\Mobile\Notifications;

use App\Modules\Mobile\Jobs\SendPushNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Notifications\Notification;

/**
 * Notification channel "expo": sends a personal push to the phones of the
 * notifiable account. A notification opts in by listing 'expo' in via() and
 * returning toExpo(): ['title' => ..., 'body' => ..., 'data' => [...], 'topic' => ...].
 */
class ExpoChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        if (! $notifiable instanceof Model || ! method_exists($notification, 'toExpo')) {
            return;
        }

        /** @var array{title: string, body: string, data?: array<string, mixed>, topic?: string} $message */
        $message = $notification->toExpo($notifiable);

        SendPushNotification::dispatch(
            $message['topic'] ?? 'service',
            $message['title'],
            $message['body'],
            $message['data'] ?? [],
            null,
            (int) $notifiable->getKey(),
        );
    }

    /**
     * Whether other modules may add 'expo' to via().
     */
    public static function available(): bool
    {
        return (bool) config('modules.mobile.enabled', false) && (bool) config('modules.mobile.push.enabled', false);
    }
}
