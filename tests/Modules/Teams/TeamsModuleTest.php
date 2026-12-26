<?php

namespace Tests\Modules\Teams;

use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Enums\TeamRoleStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Models\TeamRole;
use App\Modules\Teams\Notifications\AddedToTeam;
use App\Modules\Teams\Notifications\TeamAccessChanged;
use App\Modules\Teams\Notifications\TeamInvitation;
use App\Modules\Teams\Notifications\TeamRoleReviewed;
use App\Modules\Teams\Notifications\TeamRoleSubmitted;
use App\Modules\Teams\Support\TeamActions;
use App\Support\Modules\ModuleRegistry;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

class TeamsModuleTest extends TeamsTestCase
{
    public function test_module_is_registered(): void
    {
        $this->assertNotNull(app(ModuleRegistry::class)->find('teams'));
    }

    public function test_only_admins_manage_teams(): void
    {
        $this->actingAs($this->user())->get(route('teams.index'))->assertForbidden();

        $this->actingAs($this->user(Role::Admin))
            ->get(route('teams.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('teams/index')->has('teams', 1)->has('divisions', 1));
    }

    public function test_admin_creates_a_team_with_its_leader_and_coordinator(): void
    {
        Notification::fake();
        $leader = $this->user();

        $this->actingAs($this->user(Role::Admin))
            ->post(route('teams.store'), [
                'name' => 'Penerima Tamu',
                'division_id' => $this->division->id,
                'leader_email' => strtoupper($leader->email),
                'coordinator_email' => 'baru@example.com',
            ])
            ->assertRedirect();

        $team = Team::query()->where('name', 'Penerima Tamu')->firstOrFail();
        $this->assertSame('penerima-tamu', $team->slug);

        $row = TeamMember::query()->where('team_id', $team->id)->where('user_id', $leader->id)->firstOrFail();
        $this->assertSame(TeamLevel::Leader, $row->level);
        $this->assertSame(TeamMemberStatus::Active, $row->status);

        $invite = TeamMember::query()->where('team_id', $team->id)->where('email', 'baru@example.com')->firstOrFail();
        $this->assertSame(TeamMemberStatus::Invited, $invite->status);
        $this->assertSame(TeamLevel::Coordinator, $invite->level);

        Notification::assertSentTo(Member::query()->findOrFail($leader->id), AddedToTeam::class);
        Notification::assertSentTo(new AnonymousNotifiable, TeamInvitation::class, fn ($n, $channels, $notifiable) => $notifiable->routes['mail'] === 'baru@example.com');
    }

    public function test_admin_manages_divisions_with_an_active_head(): void
    {
        $admin = $this->user(Role::Admin);
        $head = $this->user();

        $this->actingAs($admin)->post(route('teams.divisions.store'), ['name' => 'Bidang Pemuda', 'head_email' => 'tidak.ada@example.com'])
            ->assertSessionHasErrors('head_email');

        $this->actingAs($admin)->post(route('teams.divisions.store'), ['name' => 'Bidang Pemuda', 'head_email' => $head->email])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('team_divisions', ['name' => 'Bidang Pemuda', 'head_user_id' => $head->id]);
    }

    public function test_email_check_warns_per_email(): void
    {
        $leader = $this->serving(TeamLevel::Leader);
        $ready = $this->user();
        $pending = $this->user(attributes: ['status' => MemberStatus::Pending->value]);
        $rejected = $this->user(attributes: ['status' => MemberStatus::Rejected->value]);
        $already = $this->serving(TeamLevel::Member);

        $results = app(TeamActions::class)->check($this->team, $leader, "{$ready->email}, {$pending->email}\n{$rejected->email} {$already->email} belum@example.com salah-format");

        $this->assertSame(['ready', 'pending', 'blocked', 'already', 'unregistered', 'invalid'], array_column($results, 'status'));
    }

    public function test_the_picker_lists_who_can_still_be_added(): void
    {
        $admin = $this->user(Role::Admin, ['name' => 'Zz Admin']);
        $this->user(attributes: ['name' => 'Budi Santoso', 'email' => 'budi.santoso@example.com']);
        $this->user(attributes: ['name' => 'Ani Menunggu', 'status' => MemberStatus::Pending->value]);
        $this->user(attributes: ['name' => 'Ditolak', 'status' => MemberStatus::Rejected->value]);
        $this->serving(TeamLevel::Member, user: $this->user(attributes: ['name' => 'Sudah Anggota']));
        $other = Church::query()->create(['name' => 'Cabang Lain', 'slug' => 'lain']);
        $this->user(attributes: ['name' => 'Orang Cabang Lain', 'church_id' => $other->id]);
        $url = fn (string $search = '') => route('teams.members.candidates', [$this->team, 'cari' => $search]);

        $this->actingAs($admin)->getJson($url())->assertOk()
            ->assertJsonPath('people.*.name', ['Ani Menunggu', 'Budi Santoso', 'Zz Admin'])
            ->assertJsonPath('people.0.pending', true)
            ->assertJsonPath('people.1.email', 'budi.santoso@example.com');
        $this->getJson($url('santoso@ex'))->assertJsonPath('people.*.name', ['Budi Santoso']);
        $this->getJson($url('%'))->assertJsonCount(0, 'people');
        $this->getJson($url('baru@example.com'))->assertJsonPath('email.status', 'unregistered')->assertJsonPath('email.canAdd', true);
    }

    public function test_leaders_pick_from_their_own_branch_only(): void
    {
        Notification::fake();
        $leader = $this->serving(TeamLevel::Leader);
        $budi = $this->user(attributes: ['name' => 'Budi Santoso', 'email' => 'budi.santoso@example.com']);
        $rejected = $this->user(attributes: ['status' => MemberStatus::Rejected->value]);
        $url = fn (string $search) => route('teams.members.candidates', [$this->team, 'cari' => $search]);

        $this->actingAs($leader)->getJson($url('budi'))->assertOk()
            ->assertJsonPath('people.0.email', 'budi.santoso@example.com');
        $this->getJson($url('santoso@example'))->assertJsonPath('people.*.id', [$budi->id]);
        $other = Church::query()->create(['name' => 'Cabang Lain', 'slug' => 'lain']);
        $elsewhere = $this->user(attributes: ['name' => 'Budi Jauh', 'church_id' => $other->id]);
        $this->getJson($url('budi jauh'))->assertJsonCount(0, 'people');
        $this->post(route('teams.members.store', $this->team), ['user_ids' => [$elsewhere->id]])->assertSessionHasErrors('emails');
        $this->getJson($url('budi.santoso@example.com'))->assertJsonPath('people.*.id', [$budi->id]);

        $this->post(route('teams.members.store', $this->team), ['user_ids' => [$rejected->id]])->assertSessionHasErrors('emails');
        $this->post(route('teams.members.store', $this->team), [])->assertSessionHasErrors('user_ids');
        $this->post(route('teams.members.store', $this->team), ['user_ids' => [$budi->id], 'emails' => ['calon@example.com'], 'level' => 'member'])
            ->assertSessionHas('status', '2 orang ditambahkan sebagai Anggota. 1 undangan pendaftaran dikirim.');
        $this->assertDatabaseHas('team_members', ['user_id' => $budi->id, 'status' => 'active']);

        $this->actingAs($this->serving(TeamLevel::Member))->getJson($url('a'))->assertForbidden();
        $this->actingAs($this->user())->getJson($url('a'))->assertForbidden();
    }

    public function test_leader_adds_members_and_invites_unregistered_emails(): void
    {
        Notification::fake();
        $leader = $this->serving(TeamLevel::Leader);
        $ready = $this->user();

        $this->actingAs($leader)
            ->post(route('teams.members.store', $this->team), ['emails' => [$ready->email, 'calon@example.com'], 'level' => 'officer'])
            ->assertSessionHas('status', '2 orang ditambahkan sebagai Pengurus. 1 undangan pendaftaran dikirim.');

        $this->assertDatabaseHas('team_members', ['email' => mb_strtolower($ready->email), 'level' => 'officer', 'status' => 'active']);
        $this->assertDatabaseHas('team_members', ['email' => 'calon@example.com', 'status' => 'invited', 'user_id' => null]);
    }

    public function test_people_only_place_others_below_themselves(): void
    {
        $leader = $this->serving(TeamLevel::Leader);
        $officer = $this->serving(TeamLevel::Officer);
        $member = $this->serving(TeamLevel::Member);

        $this->actingAs($leader)
            ->post(route('teams.members.store', $this->team), ['emails' => 'a@example.com', 'level' => 'coordinator'])
            ->assertSessionHasErrors('level');

        // Pengurus have "members" by default, but only add Anggota.
        $this->actingAs($officer)
            ->post(route('teams.members.store', $this->team), ['emails' => 'b@example.com', 'level' => 'officer'])
            ->assertSessionHasErrors('level');
        $this->actingAs($officer)
            ->post(route('teams.members.store', $this->team), ['emails' => 'b@example.com', 'level' => 'member'])
            ->assertSessionHasNoErrors();

        // Plain Anggota have no team abilities.
        $this->actingAs($member)
            ->post(route('teams.members.store', $this->team), ['emails' => 'c@example.com'])
            ->assertForbidden();

        // Nobody manages someone at their own level.
        $row = TeamMember::query()->where('user_id', $officer->id)->firstOrFail();
        $other = $this->serving(TeamLevel::Officer);
        $this->actingAs($other)->delete(route('teams.members.destroy', [$this->team, $row]))->assertForbidden();
        $this->actingAs($leader)->delete(route('teams.members.destroy', [$this->team, $row]))->assertRedirect();
        $this->assertSame(TeamMemberStatus::Left, $row->fresh()->status);
    }

    public function test_invitation_becomes_active_once_the_account_is_active(): void
    {
        $leader = $this->serving(TeamLevel::Leader);
        $this->actingAs($leader)->post(route('teams.members.store', $this->team), ['emails' => 'nanti@example.com']);

        $user = $this->user(attributes: ['email' => 'Nanti@example.com']);

        $this->actingAs($user)->get(route('teams.home'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('teams/home')->has('teams', 1)->where('teams.0.position', 'Anggota'));

        $row = TeamMember::query()->where('email', 'nanti@example.com')->firstOrFail();
        $this->assertSame($user->id, $row->user_id);
        $this->assertSame(TeamMemberStatus::Active, $row->status);
        $this->assertTrue($row->joined_at->isToday());
    }

    public function test_custom_roles_need_coordinator_approval(): void
    {
        Notification::fake();
        $super = $this->user(Role::Superadmin);
        $coordinator = $this->serving(TeamLevel::Coordinator);
        $leader = $this->serving(TeamLevel::Leader);
        $member = $this->serving(TeamLevel::Member);

        $this->actingAs($leader)
            ->post(route('teams.roles.store', $this->team), ['name' => 'Koordinator Jadwal', 'abilities' => ['schedule', 'leave']])
            ->assertSessionHas('status', 'Akses lanjutan "Koordinator Jadwal" dikirim ke Koordinator untuk disetujui.');

        $role = TeamRole::query()->firstOrFail();
        $this->assertSame(TeamRoleStatus::Pending, $role->status);
        Notification::assertSentTo(Member::query()->findOrFail($coordinator->id), TeamRoleSubmitted::class);
        // Superadmins always hear about it; the asker does not.
        Notification::assertSentTo($super, TeamAccessChanged::class, fn (TeamAccessChanged $n) => str_contains($n->text, 'Koordinator Jadwal'));
        Notification::assertNotSentTo($leader, TeamAccessChanged::class);

        // Holding a pending role gives nothing yet.
        TeamMember::query()->where('user_id', $member->id)->update(['team_role_id' => $role->id]);
        $this->actingAs($member)->get(route('teams.show', $this->team))
            ->assertInertia(fn (Assert $page) => $page->where('team.abilities', []));

        // Ketua cannot approve; Koordinator can.
        $this->actingAs($leader)->post(route('teams.roles.review', [$this->team, $role]), ['decision' => 'approve'])->assertForbidden();
        $this->actingAs($coordinator)->post(route('teams.roles.review', [$this->team, $role]), ['decision' => 'reject'])->assertSessionHasErrors('note');
        $this->actingAs($coordinator)->post(route('teams.roles.review', [$this->team, $role]), ['decision' => 'approve'])->assertSessionHasNoErrors();

        Notification::assertSentTo($leader, TeamRoleReviewed::class);
        $this->actingAs($member)->get(route('teams.show', $this->team))
            ->assertInertia(fn (Assert $page) => $page->where('team.abilities', ['schedule', 'leave'])->where('team.position', 'Anggota · Koordinator Jadwal'));
    }

    public function test_a_role_cannot_give_more_than_its_maker_has(): void
    {
        $officer = $this->serving(TeamLevel::Officer);
        $this->team->update(['settings' => ['officer_abilities' => ['roles', 'schedule']]]);

        $this->actingAs($officer)
            ->post(route('teams.roles.store', $this->team), ['name' => 'Penilai', 'abilities' => ['kpi_weights']])
            ->assertSessionHasErrors('abilities');
    }

    public function test_leader_sets_what_officers_may_do(): void
    {
        $leader = $this->serving(TeamLevel::Leader);
        $officer = $this->serving(TeamLevel::Officer);

        $this->actingAs($officer)->put(route('teams.officer-access', $this->team), ['abilities' => ['kpi']])->assertForbidden();
        $this->actingAs($leader)->put(route('teams.officer-access', $this->team), ['abilities' => ['schedule', 'kpi', 'bukan-akses']])->assertRedirect();

        $this->actingAs($officer)->get(route('teams.show', $this->team))
            ->assertInertia(fn (Assert $page) => $page->where('team.abilities', ['schedule', 'kpi']));
    }

    public function test_division_head_acts_on_every_team_of_the_division(): void
    {
        $head = $this->user();
        $this->division->update(['head_user_id' => $head->id]);
        $other = Team::query()->create(['name' => 'Kolektan', 'church_id' => $this->elim->id]);

        $this->actingAs($head)->get(route('teams.show', $this->team))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('team.position', 'Kepala Bidang')->where('team.can.approveRoles', true));
        $this->actingAs($head)->get(route('teams.show', $other))->assertForbidden();
    }

    public function test_people_with_several_portals_choose_one_after_sign_in(): void
    {
        $servant = $this->serving(TeamLevel::Member);

        $this->actingAs($servant)->get(route('dashboard'))->assertRedirect(route('teams.portal'));
        $this->actingAs($servant)->get(route('teams.portal'))
            ->assertInertia(fn (Assert $page) => $page->component('teams/auth/portal')->has('portals', 2));

        $this->actingAs($servant)->post(route('teams.portal.store'), ['portal' => 'staf'])->assertSessionHasErrors('portal');
        $this->actingAs($servant)->post(route('teams.portal.store'), ['portal' => 'pelayanan'])->assertRedirect(route('teams.home'));
        $this->actingAs($servant)->get(route('dashboard'))->assertRedirect(route('teams.home'));

        // Sidebar shows only the Pelayanan menu in that portal.
        $this->actingAs($servant)->get(route('teams.home'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('portal', 'pelayanan')
                ->where('navigation', fn ($items) => collect($items)->every(fn ($item) => $item['group'] === 'Pelayanan')));

        $this->actingAs($servant)->post(route('teams.portal.store'), ['portal' => 'jemaat'])->assertRedirect(route('dashboard'));
        $this->actingAs($servant)->get(route('dashboard'))->assertOk();
    }

    public function test_members_without_other_access_go_straight_to_the_dashboard(): void
    {
        $this->actingAs($this->user())->get(route('dashboard'))->assertOk();
        $this->actingAs($this->user())->get(route('teams.portal'))->assertRedirect(route('dashboard'));
        $this->actingAs($this->user())->get(route('teams.home'))->assertForbidden();
    }

    public function test_servant_profile_shows_tenure(): void
    {
        $servant = $this->serving(TeamLevel::Officer);

        $this->actingAs($servant)->get(route('teams.profile'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('teams/profile')
                ->where('servant.teams.0.name', 'Multimedia')
                ->where('servant.teams.0.level', 'Pengurus')
                ->where('servant.teams.0.tenure', '2 tahun 3 bulan'));
    }

    public function test_superadmins_hear_about_a_changed_level(): void
    {
        Notification::fake();
        $super = $this->user(Role::Superadmin);
        $coordinator = $this->serving(TeamLevel::Coordinator);
        $this->serving(TeamLevel::Member);
        $member = TeamMember::query()->where('level', TeamLevel::Member->value)->sole();
        $url = route('teams.members.update', [$this->team, $member]);

        $this->actingAs($coordinator)->put($url, ['level' => 'member'])->assertSessionHasNoErrors();
        Notification::assertNotSentTo($super, TeamAccessChanged::class);
        $this->put($url, ['level' => 'officer'])->assertSessionHasNoErrors();
        Notification::assertSentTo($super, TeamAccessChanged::class, fn (TeamAccessChanged $n) => str_contains($n->text, 'dari Anggota menjadi Pengurus'));
    }
}
