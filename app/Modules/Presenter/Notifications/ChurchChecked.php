<?php

namespace App\Modules\Presenter\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * The outcome of the church check, for the customer.
 */
class ChurchChecked extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 60];

    public function __construct(
        public readonly string $church,
        public readonly string $url,
        public readonly ?string $reason = null,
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
        $mail = (new MailMessage)->greeting('Shalom!')->salutation('Elim Presenter');

        return $this->reason === null
            ? $mail->subject('Data gereja sudah terverifikasi')
                ->line("Data {$this->church} sudah kami periksa. Harga Gereja sekarang berlaku untuk Anda.")
                ->action('Lihat paket', $this->url)
            : $mail->subject('Data gereja perlu diperbaiki')
                ->line("Data {$this->church} belum bisa kami pastikan: {$this->reason}")
                ->line('Anda bisa memperbaikinya lalu mengirim lagi.')
                ->action('Perbaiki data', $this->url);
    }
}
