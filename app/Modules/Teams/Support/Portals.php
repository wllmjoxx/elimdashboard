<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use Illuminate\Http\Request;

/**
 * The "app" a person works in after signing in: Jemaat (everyone), Pelayanan
 * (people in a team) and Staf (accounts with a staff role). The choice is
 * asked only when someone has more than one.
 */
class Portals
{
    public const MEMBER = 'jemaat';

    public const SERVICE = 'pelayanan';

    public const STAFF = 'staf';

    public const SESSION_KEY = 'portal';

    public function __construct(private readonly TeamAccess $access) {}

    /**
     * @return list<array{key: string, title: string, description: string}>
     */
    public function for(User $user): array
    {
        $portals = [[
            'key' => self::MEMBER,
            'title' => 'Jemaat',
            'description' => 'Renungan, kegiatan, pokok doa, dan profil Anda.',
        ]];

        if ($this->access->hasServiceAccess($user)) {
            $teams = $this->access->teams($user)->pluck('name')->take(3)->implode(', ');

            $portals[] = [
                'key' => self::SERVICE,
                'title' => 'Pelayanan',
                'description' => $teams !== '' ? "Jadwal, kehadiran, dan tim Anda: {$teams}." : 'Jadwal, kehadiran, dan tim pelayanan Anda.',
            ];
        }

        if ($this->access->isStaff($user)) {
            $portals[] = [
                'key' => self::STAFF,
                'title' => 'Staf',
                'description' => 'Panel pengelolaan sesuai peran Anda.',
            ];
        }

        return $portals;
    }

    /**
     * @return list<string>
     */
    public function keys(User $user): array
    {
        return array_column($this->for($user), 'key');
    }

    public function current(Request $request): ?string
    {
        $user = $request->user();
        $portal = $request->hasSession() ? $request->session()->get(self::SESSION_KEY) : null;

        return $user && is_string($portal) && in_array($portal, $this->keys($user), true) ? $portal : null;
    }

    /**
     * Where a portal starts on the web.
     */
    public function home(string $portal): string
    {
        return $portal === self::SERVICE ? route('teams.home') : route('dashboard');
    }
}
