<?php

namespace App\Modules\Schedules\Notifications;

use App\Modules\Teams\Notifications\TeamNotification;

/**
 * Every schedule message (published, swaps, izin, changes): one text, sent
 * by email, to the in-app inbox and as a push.
 */
class ScheduleNotification extends TeamNotification
{
    public function __construct(
        public readonly string $subject,
        public readonly string $text,
        public readonly string $link,
        public readonly ?string $appScreen = '/pelayan/jadwal',
        public readonly string $button = 'Buka jadwal',
    ) {}

    protected function title(): string
    {
        return $this->subject;
    }

    protected function body(): string
    {
        return $this->text;
    }

    protected function url(): string
    {
        return $this->link;
    }

    protected function screen(): ?string
    {
        return $this->appScreen;
    }

    protected function actionText(): string
    {
        return $this->button;
    }
}
