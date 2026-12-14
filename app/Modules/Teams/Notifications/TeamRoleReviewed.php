<?php

namespace App\Modules\Teams\Notifications;

use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamRole;

class TeamRoleReviewed extends TeamNotification
{
    public function __construct(public readonly Team $team, public readonly TeamRole $role) {}

    protected function title(): string
    {
        return "Peran {$this->role->name}: {$this->role->status->label()}";
    }

    protected function body(): string
    {
        $note = $this->role->review_note ? " Catatan: {$this->role->review_note}" : '';

        return "Peran \"{$this->role->name}\" di {$this->team->name} {$this->role->status->label()}.{$note}";
    }

    protected function url(): string
    {
        return route('teams.show', ['team' => $this->team, 'tab' => 'peran']);
    }

    protected function screen(): ?string
    {
        return "/tim/{$this->team->id}";
    }
}
