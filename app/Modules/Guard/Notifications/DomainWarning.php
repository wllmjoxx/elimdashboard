<?php

namespace App\Modules\Guard\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class DomainWarning extends Notification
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
        return ['database', 'mail'];
    }

    /**
     * @return array{title: string, body: string, screen: null, url: string}
     */
    public function toArray(object $notifiable): array
    {
        return ['title' => 'Domain perlu dicek', 'body' => implode(' ', $this->findings), 'screen' => null, 'url' => route('guard.index', absolute: false)];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)->subject('Peringatan: domain GGP Elim')->greeting('Domain perlu dicek');

        foreach ($this->findings as $finding) {
            $mail->line($finding);
        }

        return $mail->line('Bila bukan Anda atau pihak hosting yang mengubahnya, segera masuk ke akun DomaiNesia, ganti passwordnya, dan periksa DNS domain.');
    }
}
