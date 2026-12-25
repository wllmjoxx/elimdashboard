<?php

namespace App\Modules\Guard\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Not queued: whoever broke in may have stopped the queue. */
class FilesChanged extends Notification
{
    /**
     * @param  list<string>  $findings
     */
    public function __construct(public readonly array $findings) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        // The bell first: it works without the mail server.
        return ['database', 'mail'];
    }

    /**
     * @return array{title: string, body: string, screen: null, url: string}
     */
    public function toArray(object $notifiable): array
    {
        return [
            'title' => 'File situs berubah',
            'body' => count($this->findings).' temuan, bisa jadi peretasan. Daftarnya ada di email.',
            'screen' => null,
            'url' => '/dashboard',
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject('File situs GGP Elim berubah')
            ->greeting('File situs berubah')
            ->line(count($this->findings).' file tidak sama dengan rilis resmi. Bila bukan Anda yang mengubahnya, bisa jadi situs diretas.');

        foreach (array_slice($this->findings, 0, 20) as $finding) {
            $mail->line($finding);
        }

        return $mail
            ->line('1. Ganti password cPanel dan email.')
            ->line('2. Unggah dan extract ulang zip rilis terakhir.')
            ->line('3. Kirim daftar di atas ke pengelola website.');
    }
}
