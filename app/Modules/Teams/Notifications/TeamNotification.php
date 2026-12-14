<?php

namespace App\Modules\Teams\Notifications;

use App\Modules\Mobile\Notifications\ExpoChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Base for every service-team message: the same text goes out by email, to
 * the in-app inbox and (when the app module is on) as a push.
 */
abstract class TeamNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 60];

    abstract protected function title(): string;

    abstract protected function body(): string;

    /**
     * Web page the email button opens.
     */
    abstract protected function url(): string;

    /**
     * App screen the push and inbox item open, e.g. "/pelayanan/tim/3".
     */
    abstract protected function screen(): ?string;

    protected function actionText(): string
    {
        return 'Buka';
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        if (! $notifiable instanceof Model) {
            return ['mail'];
        }

        return [
            'mail',
            'database',
            ...(class_exists(ExpoChannel::class) && ExpoChannel::available() ? ['expo'] : []),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $name = $notifiable instanceof Model ? (string) $notifiable->getAttribute('name') : '';

        return (new MailMessage)
            ->subject($this->title())
            ->greeting($name !== '' ? 'Shalom, '.self::plain($name).'!' : 'Shalom!')
            ->line(self::plain($this->body()))
            ->action($this->actionText(), $this->url())
            ->salutation('Tuhan Yesus memberkati, GGP Elim');
    }

    /**
     * Text typed by people (reasons, notes, names) goes into a Markdown
     * email: escape Markdown so it cannot add links, images or formatting.
     */
    public static function plain(string $text): string
    {
        return (string) preg_replace('/([\\\\`*_\[\]()!#|~])/', '\\\\$1', $text);
    }

    /**
     * @return array{title: string, body: string, screen: string|null, url: string}
     */
    public function toArray(object $notifiable): array
    {
        return [
            'title' => $this->title(),
            'body' => $this->body(),
            'screen' => $this->screen(),
            'url' => $this->url(),
        ];
    }

    /**
     * @return array{title: string, body: string, data: array<string, mixed>, topic: string}
     */
    public function toExpo(object $notifiable): array
    {
        return [
            'title' => $this->title(),
            'body' => $this->body(),
            'data' => ['type' => 'screen', 'screen' => $this->screen()],
            'topic' => 'service',
        ];
    }
}
