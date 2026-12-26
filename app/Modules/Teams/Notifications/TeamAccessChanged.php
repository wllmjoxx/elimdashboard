<?php

namespace App\Modules\Teams\Notifications;

use App\Modules\Teams\Models\Team;

/**
 * To every Superadmin and Gembala: who may do what was changed, or asked for.
 */
class TeamAccessChanged extends TeamNotification
{
    public function __construct(
        public readonly ?Team $team,
        public readonly string $subject,
        public readonly string $text,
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
        return $this->team ? route('teams.show', $this->team) : route('members.index', ['status' => 'peran']);
    }

    protected function screen(): ?string
    {
        return $this->team ? "/kelola/tim/{$this->team->id}" : null;
    }

    protected function actionText(): string
    {
        return $this->team ? 'Buka tim' : 'Buka peran';
    }
}
