<?php

namespace App\Modules\Teams\Database\Seeders;

use App\Models\User;
use App\Modules\Core\Models\Church;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamDivision;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class TeamsSeeder extends Seeder
{
    /**
     * A starting bidang and service teams for the default branch, only when
     * it has none. DatabaseSeeder runs without model events, so church and
     * slug are set here.
     */
    public function run(): void
    {
        $church = Church::default();

        if (! $church) {
            return;
        }

        if (! Team::query()->withoutGlobalScopes()->where('church_id', $church->id)->exists()) {
            $this->createTeams($church);
        }

        $this->demoMembers($church);
    }

    private function createTeams(Church $church): void
    {

        $division = new TeamDivision(['name' => 'Bidang Ibadah']);
        $division->church_id = $church->id;
        $division->save();

        foreach ([
            ['Musik & Worship', 'Worship leader, singer, dan pemusik ibadah raya.'],
            ['Multimedia', 'Operator slide, kamera, live streaming, dan sound.'],
            ['Penerima Tamu', 'Usher dan penyambut jemaat.'],
            ['Kolektan', 'Petugas persembahan.'],
        ] as [$name, $description]) {
            $team = new Team(['name' => $name, 'description' => $description, 'division_id' => $division->id]);
            $team->church_id = $church->id;
            $team->slug = Str::slug($name);
            $team->save();
        }
    }

    /**
     * Developer machines and tests: the dummy accounts serve in a team, so
     * the Pelayanan features (schedule, attendance, leave, swap) can be
     * tried right away.
     */
    private function demoMembers(Church $church): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $teams = Team::query()->withoutGlobalScopes()->where('church_id', $church->id)->get()->keyBy('slug');

        foreach ([
            ['musik-worship', 'pelayan@example.com', TeamLevel::Leader],
            ['musik-worship', 'admin@example.com', TeamLevel::Coordinator],
            ['musik-worship', 'doa@example.com', TeamLevel::Member],
            ['musik-worship', 'jemaat@example.com', TeamLevel::Member],
            ['musik-worship', 'test@example.com', TeamLevel::Member],
            ['multimedia', 'pelayan@example.com', TeamLevel::Member],
        ] as [$slug, $email, $level]) {
            $team = $teams->get($slug);
            $user = User::query()->where('email', $email)->first();

            if (! $team || ! $user) {
                continue;
            }

            $member = TeamMember::query()->where('team_id', $team->id)->where('user_id', $user->id)->first()
                ?? (new TeamMember)->forceFill(['team_id' => $team->id, 'user_id' => $user->id]);
            $member->fill([
                'email' => $user->email,
                'level' => $level,
                'status' => TeamMemberStatus::Active,
                'joined_at' => $member->joined_at ?? now(),
            ])->save();
        }
    }
}
