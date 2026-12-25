<?php

namespace App\Modules\Core\Notifications;

use Illuminate\Notifications\Notification;

/**
 * Something waits for staff (a new registration, a testimony to review).
 * Only for the bell on the website and in the app: no email, and written at
 * once, so it does not need the queue.
 */
class StaffAlert extends Notification
{
    public function __construct(
        public readonly string $title,
        public readonly string $body,
        public readonly string $url,
        public readonly ?string $screen = null,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array{title: string, body: string, screen: string|null, url: string}
     */
    public function toArray(object $notifiable): array
    {
        return ['title' => $this->title, 'body' => $this->body, 'screen' => $this->screen, 'url' => $this->url];
    }
}
