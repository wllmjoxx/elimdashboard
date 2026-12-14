<?php

namespace App\Modules\Teams\Notifications;

use App\Modules\Teams\Http\Controllers\InviteController;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;

/**
 * Sent to an email that has no account yet. The link opens "Gabung tim":
 * name, phone and password, and the account is active in the team at once.
 */
class TeamInvitation extends TeamNotification
{
    public function __construct(
        public readonly Team $team,
        public readonly string $inviter,
        public readonly ?TeamMember $invite = null,
    ) {}

    protected function title(): string
    {
        return "Undangan bergabung di {$this->team->name}";
    }

    protected function body(): string
    {
        return "{$this->inviter} mengundang Anda melayani di {$this->team->name} GGP Elim. Buka tautan di bawah, isi nama dan password, dan Anda langsung tercatat di tim. Tautan berlaku {$this->days()} hari.";
    }

    protected function url(): string
    {
        return $this->invite ? InviteController::link($this->invite) : route('register');
    }

    protected function screen(): ?string
    {
        return '/daftar';
    }

    protected function actionText(): string
    {
        return 'Gabung tim';
    }

    private function days(): int
    {
        return (int) config('modules.teams.invite_link_days');
    }
}
