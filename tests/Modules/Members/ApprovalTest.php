<?php

namespace Tests\Modules\Members;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Http\Controllers\SetPasswordController;
use App\Modules\Members\Models\Member;
use App\Modules\Members\Notifications\AccountInvitation;
use App\Modules\Members\Notifications\RegistrationApproved;
use App\Modules\Members\Notifications\RegistrationNeedsInfo;
use App\Modules\Members\Notifications\RegistrationRejected;
use App\Modules\Members\Support\EmailCheck;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ApprovalTest extends TestCase
{
    use RefreshDatabase;

    private Church $elim;

    private Church $other;

    protected function setUp(): void
    {
        parent::setUp();

        Notification::fake();
        app(SyncRolesAndPermissions::class)->handle();

        // Never asks real mail servers.
        $this->mock(EmailCheck::class)->shouldReceive('check')->andReturnUsing(fn (string $email) => str_starts_with($email, 'salah')
            ? ['state' => EmailCheck::MISSING, 'message' => 'Email ini tidak ada. Periksa ejaannya.']
            : ['state' => EmailCheck::UNKNOWN, 'message' => 'Belum bisa dipastikan.']);

        $this->elim = Church::query()->create(['name' => 'GGP Elim', 'slug' => 'ggp-elim']);
        $this->other = Church::query()->create(['name' => 'GGP Lain', 'slug' => 'ggp-lain']);
    }

    public function test_admin_sees_only_pending_registrations_of_their_branch(): void
    {
        $this->pending($this->elim, 'elim@example.com');
        $this->pending($this->other, 'lain@example.com');

        $this->actingAs($this->staff(Role::Admin, $this->elim))
            ->get(route('members.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('status', 'pending')
                ->has('members.data', 1)
                ->where('members.data.0.email', 'elim@example.com')
                ->where('members.data.0.can.review', true)
                ->where('statuses.0.count', 1)
                ->where('showChurch', false));
    }

    public function test_superadmin_sees_every_branch(): void
    {
        $this->pending($this->elim, 'elim@example.com');
        $this->pending($this->other, 'lain@example.com');

        $this->actingAs($this->staff(Role::Superadmin, null))
            ->get(route('members.index'))
            ->assertInertia(fn (Assert $page) => $page->has('members.data', 2)->where('showChurch', true));
    }

    public function test_approving_activates_the_account_and_emails_a_password_link(): void
    {
        $admin = $this->staff(Role::Admin, $this->elim);
        $member = $this->pending($this->elim);

        $this->actingAs($admin)->post(route('members.approve', $member))->assertRedirect();

        $member->refresh();
        $this->assertSame(MemberStatus::Active, $member->status);
        $this->assertSame($admin->id, $member->approved_by);
        $this->assertNotNull($member->approved_at);
        $this->assertTrue($member->hasRole(Role::Member->value));

        Notification::assertSentTo($member, RegistrationApproved::class, function (RegistrationApproved $notification) use ($member) {
            return str_contains($notification->toMail($member)->actionUrl, '/set-password/'.$member->id);
        });
    }

    public function test_rejecting_needs_a_reason_and_emails_it(): void
    {
        $admin = $this->staff(Role::Admin, $this->elim);
        $member = $this->pending($this->elim);

        $this->actingAs($admin)->post(route('members.reject', $member), ['note' => ''])->assertSessionHasErrors('note');

        $this->actingAs($admin)->post(route('members.reject', $member), ['note' => 'Data tidak cocok.'])->assertRedirect();

        $member->refresh();
        $this->assertSame(MemberStatus::Rejected, $member->status);
        $this->assertSame('Data tidak cocok.', $member->review_note);
        Notification::assertSentTo($member, RegistrationRejected::class, fn ($notification) => $notification->reason === 'Data tidak cocok.');
    }

    public function test_requesting_more_data_keeps_the_registration_pending(): void
    {
        $member = $this->pending($this->elim);

        $this->actingAs($this->staff(Role::Admin, $this->elim))
            ->post(route('members.request-info', $member), ['note' => 'Mohon kirim nomor HP.'])
            ->assertRedirect();

        $member->refresh();
        $this->assertSame(MemberStatus::Pending, $member->status);
        $this->assertSame('Mohon kirim nomor HP.', $member->review_note);
        Notification::assertSentTo($member, RegistrationNeedsInfo::class);
    }

    public function test_admin_cannot_review_another_branch(): void
    {
        $member = $this->pending($this->other);

        $this->actingAs($this->staff(Role::Admin, $this->elim))
            ->post(route('members.approve', $member))
            ->assertForbidden();

        $this->assertSame(MemberStatus::Pending, $member->refresh()->status);
    }

    public function test_roles_without_permission_cannot_review(): void
    {
        $member = $this->pending($this->elim);

        $this->actingAs($this->staff(Role::PrayerTeam, $this->elim))
            ->post(route('members.approve', $member))
            ->assertForbidden();
    }

    public function test_admin_invites_someone_who_only_chooses_a_password(): void
    {
        $admin = $this->staff(Role::Admin, $this->elim);
        $data = ['name' => 'Oma Ruth', 'email' => 'Ruth@example.com', 'phone' => '0812 3456 7890', 'church_id' => $this->other->id];

        $this->actingAs($admin)->post(route('members.invite.store'), $data)->assertSessionHasNoErrors();
        $member = Member::query()->where('email', 'ruth@example.com')->sole();
        // Always the Admin's own branch.
        $this->assertSame([$this->elim->id, MemberStatus::Active, null], [$member->church_id, $member->status, $member->email_verified_at]);
        $this->assertTrue($member->hasRole(Role::Member->value));

        $link = null;
        Notification::assertSentTo($member, AccountInvitation::class, function (AccountInvitation $notification) use ($member, &$link) {
            return str_contains($link = $notification->toMail($member)->actionUrl, '/set-password/'.$member->id);
        });

        $this->post(route('members.invite.store'), $data)->assertSessionHasErrors(['email' => 'Email ini sudah terdaftar.']);
        $this->post(route('members.invite.resend', $member))->assertSessionHasErrors('member');
        $this->travel(6)->minutes();
        $this->post(route('members.invite.resend', $member))->assertSessionHasNoErrors();
        Notification::assertSentToTimes($member, AccountInvitation::class, 2);

        auth()->logout();
        $this->post($link, ['password' => 'Rahasia-123-abc', 'password_confirmation' => 'Rahasia-123-abc'])->assertRedirect(route('dashboard'));
        $this->assertNotNull($member->fresh()->email_verified_at);
        $this->actingAs($admin)->post(route('members.invite.resend', $member))->assertSessionHasErrors('member');
    }

    public function test_an_invitation_that_cannot_be_sent_says_so(): void
    {
        Notification::swap(new ChannelManager($this->app));
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);

        $this->actingAs($this->staff(Role::Admin, $this->elim))
            ->post(route('members.invite.store'), ['name' => 'Oma Ruth', 'email' => 'ruth@example.com'])
            ->assertSessionHas('status', 'Akun Oma Ruth dibuat, tetapi emailnya gagal dikirim. Coba Kirim ulang undangan.');
        $this->post(route('members.invite.resend', Member::query()->where('email', 'ruth@example.com')->sole()))
            ->assertSessionHasErrors(['member' => 'Email gagal dikirim. Periksa pengaturan email di server, lalu coba lagi.']);
    }

    public function test_an_address_that_does_not_exist_is_not_invited(): void
    {
        $admin = $this->staff(Role::Admin, $this->elim);

        $this->postJson(route('members.invite.check'), ['email' => 'salah@example.com'])->assertUnauthorized();
        $this->actingAs($this->staff(Role::PrayerTeam, $this->elim))->postJson(route('members.invite.check'), ['email' => 'salah@example.com'])->assertForbidden();
        $this->actingAs($admin)->postJson(route('members.invite.check'), ['email' => 'salah@example.com'])->assertJsonPath('state', 'missing');
        $this->postJson(route('members.invite.check'), ['email' => $admin->email])->assertJsonPath('message', 'Email ini sudah terdaftar.');
        $this->post(route('members.invite.store'), ['name' => 'Oma Ruth', 'email' => 'salah@example.com'])
            ->assertSessionHasErrors(['email' => 'Email ini tidak ada. Periksa ejaannya.']);
        Notification::assertNothingSent();
    }

    public function test_only_those_who_approve_may_invite(): void
    {
        $data = ['name' => 'Oma Ruth', 'email' => 'ruth@example.com'];
        $this->post(route('members.invite.store'), $data)->assertRedirect(route('login'));
        $this->actingAs($this->staff(Role::PrayerTeam, $this->elim))->post(route('members.invite.store'), $data)->assertForbidden();

        $far = $this->pending($this->other);
        $far->forceFill(['status' => MemberStatus::Active, 'email_verified_at' => null])->save();
        $this->actingAs($this->staff(Role::Admin, $this->elim))->post(route('members.invite.resend', $far))->assertForbidden();
        Notification::assertNothingSent();
    }

    public function test_only_pending_registrations_can_be_reviewed(): void
    {
        $member = $this->pending($this->elim);
        $member->forceFill(['status' => MemberStatus::Active])->save();

        $this->actingAs($this->staff(Role::Admin, $this->elim))
            ->post(route('members.approve', $member))
            ->assertStatus(409);
    }

    public function test_accounts_can_be_deactivated_and_reactivated_but_not_your_own(): void
    {
        $admin = $this->staff(Role::Admin, $this->elim);
        $member = $this->pending($this->elim);
        $member->forceFill(['status' => MemberStatus::Active])->save();

        $this->actingAs($admin)->post(route('members.status', $member), ['status' => 'inactive'])->assertRedirect();
        $this->assertSame(MemberStatus::Inactive, $member->refresh()->status);

        $this->actingAs($admin)->post(route('members.status', $member), ['status' => 'active'])->assertRedirect();
        $this->assertSame(MemberStatus::Active, $member->refresh()->status);

        $this->actingAs($admin)->post(route('members.status', $admin->id), ['status' => 'inactive'])->assertForbidden();
    }

    public function test_superadmin_accounts_are_managed_only_by_a_superadmin(): void
    {
        $target = $this->staff(Role::Superadmin, $this->elim);

        $this->actingAs($this->staff(Role::Admin, $this->elim))
            ->post(route('members.status', $target->id), ['status' => 'inactive'])
            ->assertForbidden();
        $this->assertSame(MemberStatus::Active, Member::query()->findOrFail($target->id)->status);

        $this->actingAs($this->staff(Role::Superadmin, null))
            ->post(route('members.status', $target->id), ['status' => 'inactive'])
            ->assertRedirect();
        $this->assertSame(MemberStatus::Inactive, Member::query()->findOrFail($target->id)->status);
    }

    public function test_password_link_sets_the_password_signs_in_and_then_expires(): void
    {
        $member = $this->pending($this->elim);
        $this->actingAs($this->staff(Role::Admin, $this->elim))->post(route('members.approve', $member));
        auth()->logout();

        $link = SetPasswordController::link($member->refresh());

        $this->get($link)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('members/auth/set-password')->where('email', $member->email));

        $this->post($link, ['password' => 'rahasia-baru-123', 'password_confirmation' => 'rahasia-baru-123'])
            ->assertRedirect(route('dashboard'));

        $this->assertAuthenticatedAs($member);
        $this->assertNotNull($member->refresh()->email_verified_at);

        auth()->logout();
        $this->get($link)->assertForbidden();
    }

    public function test_password_link_is_refused_when_tampered_or_not_approved(): void
    {
        $member = $this->pending($this->elim);

        // Not approved yet.
        $this->get(SetPasswordController::link($member))->assertForbidden();

        $member->forceFill(['status' => MemberStatus::Active])->save();
        $link = SetPasswordController::link($member);

        $this->get($link.'x')->assertForbidden();
        $this->get(str_replace('hash=', 'hash=0', $link))->assertForbidden();
    }

    private function pending(Church $church, ?string $email = null): Member
    {
        $member = new Member;
        $member->forceFill([
            'name' => 'Pendaftar',
            'email' => $email ?? Str::random(8).'@example.com',
            'church_id' => $church->id,
            'status' => MemberStatus::Pending,
            'password' => Str::random(64),
        ])->save();

        return $member;
    }

    private function staff(Role $role, ?Church $church): User
    {
        $user = User::factory()->create(['church_id' => $church?->id]);
        $user->assignRole($role->value);

        return $user;
    }
}
