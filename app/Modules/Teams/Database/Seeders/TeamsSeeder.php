<?php

namespace App\Modules\Teams\Database\Seeders;

use App\Modules\Core\Models\Church;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamDivision;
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

        if (! $church || Team::query()->withoutGlobalScopes()->where('church_id', $church->id)->exists()) {
            return;
        }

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
}
