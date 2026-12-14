<?php

namespace Tests\Modules\Teams;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamDivision;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

abstract class TeamsTestCase extends TestCase
{
    use RefreshDatabase;

    protected Church $elim;

    protected TeamDivision $division;

    protected Team $team;

    protected function setUp(): void
    {
        parent::setUp();

        app(SyncRolesAndPermissions::class)->handle();
        $this->elim = Church::query()->create(['name' => 'GGP Elim', 'slug' => 'ggp-elim']);
        $this->division = TeamDivision::query()->create(['name' => 'Bidang Ibadah', 'church_id' => $this->elim->id]);
        $this->team = Team::query()->create(['name' => 'Multimedia', 'division_id' => $this->division->id, 'church_id' => $this->elim->id]);
    }

    protected function user(Role $role = Role::Member, array $attributes = []): User
    {
        $user = User::factory()->create(['church_id' => $this->elim->id, ...$attributes]);
        $user->assignRole($role->value);

        return $user;
    }

    protected function serving(TeamLevel $level, ?Team $team = null, ?User $user = null): User
    {
        $user ??= $this->user();

        ($team ?? $this->team)->members()->create([
            'user_id' => $user->id,
            'email' => mb_strtolower($user->email),
            'level' => $level,
            'status' => 'active',
            'joined_at' => now()->subYears(2)->subMonths(3),
        ]);

        return $user;
    }
}
