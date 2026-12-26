<?php

namespace Tests\Modules\Teams;

use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Notifications\TeamAccessChanged;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

class PeopleTest extends TeamsTestCase
{
    public function test_a_superadmin_gives_every_role_below(): void
    {
        Notification::fake();
        $super = $this->user(Role::Superadmin);
        $other = $this->user(Role::Superadmin);
        $person = $this->user();
        $url = route('teams.people.store');

        $this->actingAs($super)->get(route('members.index', ['q' => $person->email]))->assertInertia(fn (Assert $page) => $page->has('members.data', 1)->where('members.data.0.positions', []));
        $this->post($url, ['user_id' => $person->id, 'role' => 'pastor'])->assertSessionHasNoErrors();
        $this->post($url, ['user_id' => $person->id, 'role' => 'head', 'target' => $this->division->id])->assertSessionHasNoErrors();
        $this->post($url, ['user_id' => $person->id, 'role' => 'member', 'target' => $this->team->id])->assertSessionHasNoErrors();
        // Again in the same team: the level changes.
        $this->post($url, ['user_id' => $person->id, 'role' => 'leader', 'target' => $this->team->id])->assertSessionHasNoErrors();

        $this->assertTrue($person->fresh()->hasRole('pastor'));
        $this->assertSame($person->id, $this->division->fresh()->head_user_id);
        $this->assertSame(TeamLevel::Leader, TeamMember::query()->sole()->level);
        Notification::assertSentToTimes($other, TeamAccessChanged::class, 3);

        $list = fn (array $filter) => $this->get(route('members.index', ['status' => 'active', ...$filter]));
        $list(['role' => 'leader', 'team' => $this->team->id])->assertInertia(fn (Assert $page) => $page
            ->has('members.data', 1)->where('members.data.0.id', $person->id)
            ->has('members.data.0.positions', 3)->where('members.data.0.positions.0.label', 'Gembala')->where('members.data.0.positions.0.canRemove', true));
        $list(['role' => 'head'])->assertInertia(fn (Assert $page) => $page->has('members.data', 1));
        $list(['role' => 'none'])->assertInertia(fn (Assert $page) => $page->has('members.data', 0));
        $list(['role' => 'coordinator'])->assertInertia(fn (Assert $page) => $page->has('members.data', 0));
        $list(['role' => 'superadmin'])->assertInertia(fn (Assert $page) => $page->has('members.data', 2)->where('members.data.0.positions.0.canRemove', false));
        $list(['role' => ['x'], 'team' => 'abc', 'q' => '%'])->assertOk();

        $this->delete($url, ['user_id' => $person->id, 'role' => 'pastor'])->assertSessionHasNoErrors();
        $this->delete($url, ['user_id' => $person->id, 'role' => 'head', 'target' => $this->division->id])->assertSessionHasNoErrors();
        $this->delete($url, ['user_id' => $person->id, 'role' => 'leader', 'target' => $this->team->id])->assertSessionHasNoErrors();
        $this->assertFalse($person->fresh()->hasRole('pastor'));
        $this->assertNull($this->division->fresh()->head_user_id);

        // Superadmin is made on the server only.
        $this->post($url, ['user_id' => $person->id, 'role' => 'superadmin'])->assertSessionHasErrors('role');
        $this->post($url, ['user_id' => $person->id, 'role' => 'leader'])->assertSessionHasErrors(['target' => 'Pilih timnya.']);
    }

    public function test_an_admin_does_all_but_touch_superadmins_and_admins(): void
    {
        Notification::fake();
        $super = $this->serving(TeamLevel::Member, null, $this->user(Role::Superadmin));
        $admin = $this->user();
        $person = $this->user();
        $url = route('teams.people.store');

        $this->actingAs($super)->post($url, ['user_id' => $admin->id, 'role' => 'admin'])->assertSessionHasNoErrors();
        $this->assertTrue($admin->fresh()->hasRole('admin'));
        $other = $this->user(Role::Admin);

        $this->actingAs($admin->fresh());
        foreach (['backup.index', 'guard.index', 'presenter.index'] as $page) {
            $this->assertNotSame(403, $this->get(route($page))->status(), $page);
        }

        // Gembala and below, yes.
        $this->post($url, ['user_id' => $person->id, 'role' => 'pastor'])->assertSessionHasNoErrors();
        $this->post($url, ['user_id' => $person->id, 'role' => 'coordinator', 'target' => $this->team->id])->assertSessionHasNoErrors();
        $this->delete($url, ['user_id' => $person->id, 'role' => 'pastor'])->assertSessionHasNoErrors();

        // Not Admins, and nothing at all of a Superadmin.
        $this->post($url, ['user_id' => $person->id, 'role' => 'admin'])->assertForbidden();
        $this->delete($url, ['user_id' => $other->id, 'role' => 'admin'])->assertForbidden();
        $this->post(route('members.status', $other), ['status' => 'inactive'])->assertForbidden();
        $this->post(route('members.status', $super), ['status' => 'inactive'])->assertForbidden();
        $this->post($url, ['user_id' => $super->id, 'role' => 'leader', 'target' => $this->team->id])->assertForbidden();
        $this->delete($url, ['user_id' => $super->id, 'role' => 'member', 'target' => $this->team->id])->assertForbidden();
        $row = TeamMember::query()->where('user_id', $super->id)->sole();
        $this->put(route('teams.members.update', [$this->team, $row]), ['level' => 'officer'])->assertForbidden();
        $this->delete(route('teams.members.destroy', [$this->team, $row]))->assertForbidden();

        $this->get(route('members.index', ['status' => 'active', 'role' => 'superadmin']))->assertInertia(fn (Assert $page) => $page
            ->where('members.data.0.can.assign', false)->where('members.data.0.can.deactivate', false)
            ->where('positions.gives', [['value' => 'pastor', 'label' => 'Gembala']]));

        $this->actingAs($super)->delete($url, ['user_id' => $admin->id, 'role' => 'admin'])->assertSessionHasNoErrors();
        $this->assertFalse($admin->fresh()->hasRole('admin'));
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
        $this->get(route('members.index'))->assertForbidden();
        $this->post($url, ['user_id' => $leader->id, 'role' => 'coordinator', 'target' => $this->team->id])->assertForbidden();
    }

    public function test_people_of_another_branch_are_out_of_reach(): void
    {
        $pastor = $this->user(Role::Pastor);
        $church = Church::query()->create(['name' => 'Cabang Lain', 'slug' => 'lain']);
        $far = $this->user(attributes: ['church_id' => $church->id]);

        $this->actingAs($pastor)->post(route('teams.people.store'), ['user_id' => $far->id, 'role' => 'head', 'target' => $this->division->id])->assertSessionHasErrors('user_id');
        $this->get(route('members.index', ['q' => $far->email, 'church' => $church->id]))->assertInertia(fn (Assert $page) => $page->has('members.data', 0));
    }
}
