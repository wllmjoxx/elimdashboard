<?php

namespace App\Modules\Backup\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** The locked copy itself, or word that it is too large for email. */
class DatabaseBackup extends Notification
{
    public function __construct(
        public readonly string $file,
        public readonly int $size,
        public readonly ?string $path,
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
        $mail = (new MailMessage)
            ->subject('Cadangan database '.now('Asia/Jakarta')->locale('id')->translatedFormat('j M Y, H.i').' WIB')
            ->greeting('Cadangan database')
            ->line("File: {$this->file} (".str_replace('.', ',', (string) round($this->size / 1048576, 1)).' MB)');

        return $this->path === null
            ? $mail->line('File terlalu besar untuk email, jadi hanya tersimpan di server: storage/app/private/backups.')
            : $mail->line('Buka dengan password cadangan yang ada di server.')->attach($this->path, ['as' => $this->file, 'mime' => 'application/zip']);
    }
}
