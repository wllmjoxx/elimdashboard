<?php

namespace Tests\Modules\Teams;

use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Notifications\TeamAccessChanged;
use Illuminate\Support\Facades\Notification;

class PeopleTest extends TeamsTestCase
{
    public function test_a_superadmin_gives_every_role_below(): void
    {
        Notification::fake();
        $super = $this->user(Role::Superadmin);
        $other = $this->user(Role::Superadmin);
        $person = $this->user();
        $url = route('teams.people.store');

        $this->actingAs($super)->getJson(route('teams.people.candidates', ['cari' => $person->email]))->assertJsonPath('people.0.id', $person->id);
        $this->post($url, ['user_id' => $person->id, 'role' => 'pastor'])->assertSessionHasNoErrors();
        $this->post($url, ['user_id' => $person->id, 'role' => 'head', 'target' => $this->division->id])->assertSessionHasNoErrors();
        $this->post($url, ['user_id' => $person->id, 'role' => 'member', 'target' => $this->team->id])->assertSessionHasNoErrors();
        // Again in the same team: the level changes.
        $this->post($url, ['user_id' => $person->id, 'role' => 'leader', 'target' => $this->team->id])->assertSessionHasNoErrors();

        $this->assertTrue($person->fresh()->hasRole('pastor'));
        $this->assertSame($person->id, $this->division->fresh()->head_user_id);
        $this->assertSame(TeamLevel::Leader, TeamMember::query()->sole()->level);
        Notification::assertSentToTimes($other, TeamAccessChanged::class, 3);

        $this->getJson(route('teams.people.index'))->assertOk()
            ->assertJsonPath('people.0.roles.0.label', 'Superadmin')
            ->assertJsonPath('people.0.roles.0.canRemove', false)
            ->assertJsonPath('people.2.id', $person->id)
            ->assertJsonCount(3, 'people.2.roles');

        $this->delete($url, ['user_id' => $person->id, 'role' => 'pastor'])->assertSessionHasNoErrors();
        $this->delete($url, ['user_id' => $person->id, 'role' => 'head', 'target' => $this->division->id])->assertSessionHasNoErrors();
        $this->delete($url, ['user_id' => $person->id, 'role' => 'leader', 'target' => $this->team->id])->assertSessionHasNoErrors();
        $this->assertFalse($person->fresh()->hasRole('pastor'));
        $this->assertNull($this->division->fresh()->head_user_id);

        // Superadmin is made on the server only.
        $this->post($url, ['user_id' => $person->id, 'role' => 'superadmin'])->assertSessionHasErrors('role');
        $this->post($url, ['user_id' => $person->id, 'role' => 'leader'])->assertSessionHasErrors(['target' => 'Pilih timnya.']);
    }

    public function test_a_pastor_manages_teams_but_makes_no_pastor(): void
    {
        Notification::fake();
        $pastor = $this->user(Role::Pastor);
        $person = $this->user();
        $url = route('teams.people.store');

        $this->actingAs($pastor)->get(route('members.index'))->assertOk();
        $this->post($url, ['user_id' => $person->id, 'role' => 'coordinator', 'target' => $this->team->id])->assertSessionHasNoErrors();
        $this->post($url, ['user_id' => $person->id, 'role' => 'pastor'])->assertForbidden();
        $this->delete($url, ['user_id' => $pastor->id, 'role' => 'pastor'])->assertSessionHasErrors('user_id');
        $this->get(route('core.index'))->assertForbidden();

        // What a Ketua asks for reaches the Gembala.
        $leader = $this->serving(TeamLevel::Leader);
        $this->actingAs($leader)->post(route('teams.roles.store', $this->team), ['name' => 'Penjadwal', 'abilities' => ['schedule']])->assertSessionHasNoErrors();
        Notification::assertSentTo($pastor, TeamAccessChanged::class);
        $this->getJson(route('teams.people.index'))->assertForbidden();
        $this->post($url, ['user_id' => $leader->id, 'role' => 'coordinator', 'target' => $this->team->id])->assertForbidden();
    }

    public function test_people_of_another_branch_are_out_of_reach(): void
    {
        $pastor = $this->user(Role::Pastor);
        $church = Church::query()->create(['name' => 'Cabang Lain', 'slug' => 'lain']);
        $far = $this->user(attributes: ['church_id' => $church->id]);

        $this->actingAs($pastor)->post(route('teams.people.store'), ['user_id' => $far->id, 'role' => 'head', 'target' => $this->division->id])->assertSessionHasErrors('user_id');
        $this->getJson(route('teams.people.candidates', ['cari' => $far->email]))->assertJsonCount(0, 'people');
    }
}
