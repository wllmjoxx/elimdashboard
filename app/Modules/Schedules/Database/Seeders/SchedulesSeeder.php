<?php

namespace App\Modules\Schedules\Database\Seeders;

use App\Modules\Core\Models\Church;
use App\Modules\Schedules\Models\Position;
use App\Modules\Teams\Database\Seeders\TeamsSeeder;
use App\Modules\Teams\Models\Team;
use Illuminate\Database\Seeder;

class SchedulesSeeder extends Seeder
{
    /**
     * Starting positions for the starting teams, so a schedule can be made
     * right away. Only teams without positions get them; Ketua Tim can
     * rename or remove them.
     */
    private const POSITIONS = [
        'musik-worship' => [['Worship leader', 1], ['Singer', 2], ['Keyboard', 1], ['Gitar', 1], ['Bass', 1], ['Drum', 1]],
        'multimedia' => [['Operator slide', 1], ['Kamera', 1], ['Sound', 1]],
        'penerima-tamu' => [['Usher', 4]],
        'kolektan' => [['Kolektan', 4]],
    ];

    public function run(): void
    {
        // Teams come first (module seeders run in alphabetical order).
        $this->call(TeamsSeeder::class);

        $church = Church::default();

        if (! $church) {
            return;
        }

        $teams = Team::query()->withoutGlobalScopes()->where('church_id', $church->id)->get();

        foreach ($teams as $team) {
            if (! isset(self::POSITIONS[$team->slug]) || Position::query()->where('team_id', $team->id)->exists()) {
                continue;
            }

            foreach (self::POSITIONS[$team->slug] as $sort => [$name, $slots]) {
                $position = new Position(['name' => $name, 'default_slots' => $slots, 'sort' => $sort]);
                $position->team_id = $team->id;
                $position->save();
            }
        }
    }
}
