<?php

namespace Tests\Modules\Teams;

use App\Modules\Core\Models\Church;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Http\Controllers\InviteController;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Notifications\TeamInvitation;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

class InviteSignupTest extends TeamsTestCase
{
    private function invite(): TeamMember
    {
        Notification::fake();
        $leader = $this->serving(TeamLevel::Leader);

        $this->actingAs($leader)->post(route('teams.members.store', $this->team), ['emails' => 'baru@example.com', 'level' => 'member'])
            ->assertSessionHasNoErrors();
        auth()->logout();

        return TeamMember::query()->where('email', 'baru@example.com')->firstOrFail();
    }

    public function test_the_email_link_makes_an_active_account_inside_the_team(): void
    {
        $invite = $this->invite();
        $link = null;
        Notification::assertSentTo(new AnonymousNotifiable, TeamInvitation::class, function (TeamInvitation $n) use (&$link) {
            $link = $n->toArray(new AnonymousNotifiable)['url'];

            return true;
        });
        $this->assertStringContainsString('/gabung-tim/', $link);

        $this->get($link)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('teams/auth/accept-invite')
            ->where('email', 'baru@example.com')
            ->where('team', 'Multimedia'));

        $this->post($link, ['name' => 'Budi Baru', 'phone' => '081234567890', 'password' => 'Rahasia-Kuat-123', 'password_confirmation' => 'Rahasia-Kuat-123'])
            ->assertRedirect(route('teams.home'));

        $member = Member::query()->where('email', 'baru@example.com')->firstOrFail();
        $this->assertSame(MemberStatus::Active, $member->status);
        $this->assertNotNull($member->email_verified_at);
        $this->assertSame($this->elim->id, $member->church_id);
        $this->assertAuthenticatedAs($member);
        $this->assertSame(TeamMemberStatus::Active, $invite->fresh()->status);
        $this->assertSame($member->id, $invite->fresh()->user_id);
    }

    public function test_a_team_of_another_branch_works_for_a_visitor(): void
    {
        $invite = $this->invite();
        $other = Church::query()->create(['name' => 'GGP Elim Cabang', 'slug' => 'ggp-elim-cabang']);
        $this->team->forceFill(['church_id' => $other->id])->save();
        $link = InviteController::link($invite);

        $this->get($link)->assertOk()->assertInertia(fn (Assert $page) => $page->where('team', 'Multimedia'));
        $this->post($link, ['name' => 'Budi', 'password' => 'Rahasia-Kuat-123', 'password_confirmation' => 'Rahasia-Kuat-123'])
            ->assertRedirect(route('teams.home'));

        $this->assertSame($other->id, Member::query()->where('email', 'baru@example.com')->value('church_id'));
    }

    public function test_the_link_cannot_be_forged_or_reused(): void
    {
        $invite = $this->invite();
        $link = InviteController::link($invite);

        $this->get($link.'x')->assertForbidden();
        $this->post($link, ['name' => 'A', 'password' => 'Rahasia-Kuat-123', 'password_confirmation' => 'Rahasia-Kuat-123'])->assertRedirect();
        auth()->logout();

        // Used: the account exists now, so the link sends to sign in.
        $this->get($link)->assertRedirect(route('login'));

        $invite->forceFill(['status' => TeamMemberStatus::Left])->save();
        Member::query()->where('email', 'baru@example.com')->delete();
        $this->get($link)->assertForbidden();
    }

    public function test_registration_uses_the_only_branch_when_none_is_chosen(): void
    {
        $this->post(route('register.store'), ['name' => 'Ani', 'email' => 'ani@example.com'])->assertSessionHasNoErrors();

        $this->assertSame($this->elim->id, Member::query()->where('email', 'ani@example.com')->value('church_id'));
    }

    public function test_registration_on_a_fresh_install_creates_the_default_branch(): void
    {
        TeamMember::query()->delete();
        $this->team->delete();
        $this->division->delete();
        $this->elim->delete();

        $this->post(route('register.store'), ['name' => 'Ani', 'email' => 'ani@example.com'])->assertSessionHasNoErrors();

        $this->assertSame(Church::default()?->id, Member::query()->where('email', 'ani@example.com')->value('church_id'));
    }
}
