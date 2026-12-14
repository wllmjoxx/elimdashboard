<?php

namespace App\Modules\Teams\Notifications;

use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamRole;

/**
 * To the Koordinator / Kepala Bidang: a custom role waits for approval.
 */
class TeamRoleSubmitted extends TeamNotification
{
    public function __construct(public readonly Team $team, public readonly TeamRole $role, public readonly string $by) {}

    protected function title(): string
    {
        return "Akses lanjutan baru menunggu persetujuan: {$this->role->name}";
    }

    protected function body(): string
    {
        return "{$this->by} mengajukan akses lanjutan \"{$this->role->name}\" di {$this->team->name}. Tinjau aksesnya lalu setujui atau tolak.";
    }

    protected function url(): string
    {
        return route('teams.show', ['team' => $this->team, 'tab' => 'peran']);
    }

    protected function screen(): ?string
    {
        return "/tim/{$this->team->id}";
    }

    protected function actionText(): string
    {
        return 'Tinjau akses';
    }
}
