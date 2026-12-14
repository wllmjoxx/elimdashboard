<?php

namespace App\Modules\Teams\Notifications;

use App\Modules\Teams\Models\Team;

/**
 * Sent to an email that has no account yet: register first, then the team
 * membership becomes active once the account is approved.
 */
class TeamInvitation extends TeamNotification
{
    public function __construct(public readonly Team $team, public readonly string $inviter) {}

    protected function title(): string
    {
        return "Undangan bergabung di {$this->team->name}";
    }

    protected function body(): string
    {
        return "{$this->inviter} mengundang Anda melayani di {$this->team->name} GGP Elim. Daftarkan akun dengan email ini; setelah disetujui Admin, Anda langsung tercatat di tim.";
    }

    protected function url(): string
    {
        return route('register');
    }

    protected function screen(): ?string
    {
        return '/daftar';
    }

    protected function actionText(): string
    {
        return 'Daftar sekarang';
    }
}
