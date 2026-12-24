<?php

namespace Tests\Modules\Schedules;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class StartingDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeding_gives_teams_positions_and_demo_members_and_can_run_twice(): void
    {
        config(['modules.core.default_church' => 'ggp-elim']);

        $this->seed(DatabaseSeeder::class);
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(11, DB::table('schedule_positions')->count());
        $this->assertSame(6, DB::table('team_members')->count());
        $this->assertSame('leader', DB::table('team_members')
            ->join('users', 'users.id', '=', 'team_members.user_id')
            ->join('teams', 'teams.id', '=', 'team_members.team_id')
            ->where('users.email', 'pelayan@example.com')->where('teams.slug', 'musik-worship')
            ->value('level'));
    }
}
