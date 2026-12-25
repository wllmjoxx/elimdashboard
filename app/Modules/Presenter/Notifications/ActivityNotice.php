<?php

namespace App\Modules\Presenter\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells every approver about a step that gave something away.
 */
class ActivityNotice extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 60];

    public function __construct(
        public readonly string $what,
        public readonly string $about,
        public readonly string $actor,
    ) {
        $this->afterCommit();
    }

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
            ->subject("Elim Presenter: {$this->what}")
            ->greeting("Shalom, {$notifiable->name}!")
            ->line("{$this->what}: {$this->about}.")
            ->line("Oleh {$this->actor}.")
            ->line('Kalau ini tidak wajar, segera periksa di dashboard.')
            ->action('Buka Lisensi Cabang', route('presenter.branches.index'))
            ->salutation('Elim Presenter');
    }
}
