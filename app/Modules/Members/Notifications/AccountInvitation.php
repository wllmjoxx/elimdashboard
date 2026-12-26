<?php

namespace App\Modules\Members\Notifications;

use App\Modules\Members\Http\Controllers\SetPasswordController;
use App\Modules\Teams\Notifications\TeamNotification;
use Illuminate\Notifications\Messages\MailMessage;

/**
 * An account made by Admin for someone: choose a password and it is ready.
 */
class AccountInvitation extends RegistrationApproved
{
    public function __construct(public readonly string $inviter) {}

    public function toMail(object $notifiable): MailMessage
    {
        $days = (int) config('modules.members.password_link_days');

        return (new MailMessage)
            ->subject('Undangan akun GGP Elim')
            ->greeting('Shalom, '.TeamNotification::plain($notifiable->name).'!')
            ->line(TeamNotification::plain($this->inviter).' sudah menyiapkan akun GGP Elim untuk Anda. Tinggal satu langkah: buat password.')
            ->action('Buat password', SetPasswordController::link($notifiable))
            ->line("Setelah itu, masuk dengan email ini di website atau aplikasi GGP Elim. Tautan berlaku {$days} hari dan hanya bisa dipakai sekali.")
            ->line('Bila Anda tidak mengenal pengirimnya, abaikan email ini.')
            ->salutation('Tuhan Yesus memberkati, GGP Elim');
    }
}
