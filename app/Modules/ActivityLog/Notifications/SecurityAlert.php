<?php

namespace App\Modules\ActivityLog\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class SecurityAlert extends Notification
{
    public function __construct(
        public readonly string $title,
        public readonly string $body,
        public readonly string $advice,
        public readonly bool $mail,
        /** One attack: its next warning replaces this one. */
        public readonly ?string $source = null,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return $this->mail ? ['database', 'mail'] : ['database'];
    }

    /**
     * @return array{title: string, body: string, screen: null, url: string, source: string|null}
     */
    public function toArray(object $notifiable): array
    {
        return ['title' => $this->title, 'body' => $this->body, 'screen' => null, 'url' => route('activity-log.index', ['kind' => 'security'], false), 'source' => $this->source];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Peringatan: {$this->title}")
            ->greeting($this->title)
            ->line($this->body)
            ->line($this->advice)
            ->action('Buka Riwayat Aktivitas', route('activity-log.index', ['kind' => 'security']));
    }
}
