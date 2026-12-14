<?php

namespace App\Modules\Teams\Notifications;

use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\Team;

class AddedToTeam extends TeamNotification
{
    public function __construct(public readonly Team $team, public readonly TeamLevel $level, public readonly string $by) {}

    protected function title(): string
    {
        return "Anda ditambahkan ke {$this->team->name}";
    }

    protected function body(): string
    {
        return "{$this->by} menambahkan Anda sebagai {$this->level->label()} di {$this->team->name}. Pilih menu Pelayanan setelah masuk untuk melihat tim Anda.";
    }

    protected function url(): string
    {
        return route('teams.show', $this->team);
    }

    protected function screen(): ?string
    {
        return "/tim/{$this->team->id}";
    }
}
