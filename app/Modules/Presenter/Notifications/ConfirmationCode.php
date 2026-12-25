<?php

namespace App\Modules\Presenter\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\HtmlString;

/**
 * Six-digit code (see Support\Codes). Not queued: it is sent right after the
 * response so it never waits for a queue worker.
 */
class ConfirmationCode extends Notification
{
    public function __construct(
        public readonly string $code,
        public readonly string $about,
        public readonly int $minutes,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Kode konfirmasi Elim Presenter')
            ->greeting('Shalom!')
            ->line("Kode untuk {$this->about}:")
            ->line(new HtmlString('<p class="otp">'.e($this->code).'</p>'))
            ->line("Berlaku {$this->minutes} menit dan hanya bisa dipakai sekali.")
            ->line('Jika Anda tidak memintanya, abaikan email ini. Jangan berikan kode kepada siapa pun.')
            ->salutation('Elim Presenter');
    }
}
