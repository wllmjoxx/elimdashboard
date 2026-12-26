<?php

namespace Tests\Modules\Presenter;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\Church;
use App\Modules\Presenter\Enums\RequestStatus;
use App\Modules\Presenter\Enums\StaffLevel;
use App\Modules\Presenter\Models\Branch;
use App\Modules\Presenter\Models\BranchLicense;
use App\Modules\Presenter\Models\LevelChange;
use App\Modules\Presenter\Models\Staff;
use App\Modules\Presenter\Notifications\ActivityNotice;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Free licenses must not be something one insider can give away.
 */
class BranchLicenseTest extends PresenterTestCase
{
    private User $sam;

    private User $leader;

    private User $requester;

    protected function setUp(): void
    {
        parent::setUp();

        $this->sam = $this->person(StaffLevel::Approver);
        $this->leader = $this->person(StaffLevel::Approver);
        $this->requester = $this->person(StaffLevel::Requester);
    }

    public function test_a_superadmin_without_a_level_can_look_but_not_give_licenses(): void
    {
        $superadmin = $this->person(null, Role::Superadmin);
        $this->eligibleBranch();
        $license = $this->license($this->requester, $this->sam);

        $this->actingAs($superadmin)->get(route('presenter.branches.index'))->assertOk();
        $this->actingAs($superadmin)->post(route('presenter.branches.store'), $this->form())->assertForbidden();
        $this->actingAs($superadmin)->post(route('presenter.branches.register'), ['church_id' => $this->church->id])->assertForbidden();
        $this->actingAs($superadmin)->post(route('presenter.branches.level'), ['user_id' => $this->requester->id, 'level' => 'approver'])->assertForbidden();

        foreach (['code', 'approve', 'reject'] as $step) {
            $this->actingAs($superadmin)->post($this->url($step, 'license', $license->id), ['code' => '123456'])->assertForbidden();
        }

        $this->assertSame(RequestStatus::Pending, $license->refresh()->status);
    }

    public function test_admins_only_look_and_others_do_not_see_the_menu(): void
    {
        foreach ([Role::Pastor, Role::Member] as $role) {
            $user = $this->person(null, $role);

            foreach (['index', 'branches.index', 'churches.index', 'plans.index', 'payments', 'settings.index'] as $name) {
                $this->actingAs($user)->get(route("presenter.{$name}"))->assertForbidden();
            }
        }

        // Like a Superadmin: every page, no decision.
        $admin = $this->person(null, Role::Admin);
        $this->actingAs($admin)->get(route('presenter.branches.index'))->assertOk();
        $this->post(route('presenter.branches.store'), $this->form())->assertForbidden();
        $this->post(route('presenter.branches.level'), ['user_id' => $admin->id, 'level' => 'approver'])->assertForbidden();
    }

    public function test_request_and_approval_need_two_people_and_an_emailed_code(): void
    {
        $this->eligibleBranch();

        $this->actingAs($this->requester)->post(route('presenter.branches.store'), $this->form())->assertSessionHasNoErrors();
        $license = BranchLicense::query()->sole();
        $this->assertSame(self::PC, $license->hardware_id);

        // Not the requester, and not an approver who is not the PIC.
        $this->actingAs($this->requester)->post($this->url('code', 'license', $license->id))->assertForbidden();
        $this->actingAs($this->leader)->post($this->url('code', 'license', $license->id))->assertForbidden();

        $this->actingAs($this->sam)->post($this->url('code', 'license', $license->id))->assertRedirect();
        $code = $this->codeFor($this->sam->email);

        $this->actingAs($this->sam)->post($this->url('approve', 'license', $license->id), ['code' => $this->wrong($code)])->assertSessionHasErrors('code');
        $this->assertSame(RequestStatus::Pending, $license->refresh()->status);

        $this->actingAs($this->sam)->post($this->url('approve', 'license', $license->id), ['code' => $code])->assertSessionHasNoErrors();
        $license->refresh();
        $this->assertTrue($license->isActive());
        $this->assertSame(now()->addYear()->toDateString(), $license->expires_at->toDateString());

        Notification::assertSentTo([$this->sam, $this->leader], ActivityNotice::class);
        $this->assertDatabaseHas(AuditLog::class, ['action' => 'presenter.license.approved', 'user_id' => $this->sam->id]);
    }

    public function test_an_approver_cannot_approve_their_own_request(): void
    {
        $this->eligibleBranch();

        $this->actingAs($this->sam)->post(route('presenter.branches.store'), $this->form(['pic_id' => $this->sam->id]))->assertSessionHasErrors('pic_id');

        $license = $this->license($this->sam, $this->sam);
        $this->actingAs($this->sam)->post($this->url('code', 'license', $license->id))->assertForbidden();
        $this->actingAs($this->sam)->post($this->url('approve', 'license', $license->id), ['code' => '123456'])->assertForbidden();
    }

    public function test_codes_keep_going_to_the_email_set_on_the_server(): void
    {
        $this->eligibleBranch();
        $license = $this->license($this->requester, $this->sam);
        $original = $this->sam->email;
        $this->sam->forceFill(['email' => 'penyusup@example.com'])->save();

        $this->actingAs($this->sam)->post($this->url('code', 'license', $license->id))->assertRedirect();

        $this->assertMatchesRegularExpression('/^\d{6}$/', $this->codeFor($original));
    }

    public function test_a_code_only_works_for_what_it_was_sent_for_and_stops_after_five_guesses(): void
    {
        $this->eligibleBranch();
        $other = Church::query()->create(['name' => 'Cabang Dua', 'slug' => 'dua']);
        $this->eligibleBranch($other);
        $one = $this->license($this->requester, $this->sam);
        $two = $this->license($this->requester, $this->sam, ['church_id' => $other->id, 'hardware_id' => 'ZZZZ-ZZZZ-ZZZZ-ZZZZ']);

        $this->actingAs($this->sam)->post($this->url('code', 'license', $one->id));
        $code = $this->codeFor($this->sam->email);

        $this->post($this->url('approve', 'license', $two->id), ['code' => $code])->assertSessionHasErrors('code');

        for ($i = 0; $i < 5; $i++) {
            $this->post($this->url('approve', 'license', $one->id), ['code' => $this->wrong($code)])->assertSessionHasErrors('code');
        }

        $this->post($this->url('approve', 'license', $one->id), ['code' => $code])->assertSessionHasErrors('code');
        $this->assertSame(RequestStatus::Pending, $one->refresh()->status);
    }

    public function test_a_new_branch_needs_a_second_person_before_it_can_get_a_license(): void
    {
        $this->actingAs($this->requester)->post(route('presenter.branches.store'), $this->form())->assertSessionHasErrors('church_id');

        $this->actingAs($this->sam)->post(route('presenter.branches.register'), ['church_id' => $this->church->id])->assertRedirect();
        $branch = Branch::query()->sole();
        $this->actingAs($this->sam)->post($this->url('code', 'branch', $branch->id))->assertForbidden();

        $this->approve($this->leader, 'branch', $branch->id);
        $this->assertTrue($branch->refresh()->isEligible());

        $this->actingAs($this->requester)->post(route('presenter.branches.store'), $this->form())->assertSessionHasNoErrors();

        // A renamed branch is a different one until it is approved again.
        $this->church->update(['name' => 'Gereja Lain']);
        $license = BranchLicense::query()->sole();
        $this->actingAs($this->sam)->post($this->url('code', 'license', $license->id));
        $this->post($this->url('approve', 'license', $license->id), ['code' => $this->codeFor($this->sam->email)])->assertConflict();
        $this->assertSame(RequestStatus::Pending, $license->refresh()->status);
    }

    public function test_one_pc_per_branch_and_one_branch_per_pc(): void
    {
        $this->eligibleBranch();
        $this->license($this->requester, $this->sam, ['status' => RequestStatus::Approved, 'expires_at' => now()->addYear()]);

        $this->actingAs($this->requester)->post(route('presenter.branches.store'), $this->form(['hardware_id' => 'NEWP-CNEW-PCNE-WPC1']))->assertSessionHasErrors('church_id');

        $other = Church::query()->create(['name' => 'Cabang Dua', 'slug' => 'dua']);
        $this->eligibleBranch($other);
        $this->post(route('presenter.branches.store'), $this->form(['church_id' => $other->id]))->assertSessionHasErrors('hardware_id');
    }

    public function test_only_the_pic_renews_alone_and_only_near_the_end(): void
    {
        $license = $this->license($this->requester, $this->sam, ['status' => RequestStatus::Approved, 'expires_at' => now()->addDays(60)]);

        $this->actingAs($this->sam)->post($this->url('code', 'renew', $license->id))->assertConflict();

        $license->update(['expires_at' => now()->addDays(20)]);
        $ends = $license->refresh()->expires_at;
        $this->actingAs($this->leader)->post($this->url('code', 'renew', $license->id))->assertForbidden();

        $this->approve($this->sam, 'renew', $license->id);
        $this->assertTrue($license->refresh()->expires_at->equalTo($ends->copy()->addYear()));

        $this->actingAs($this->sam)->post($this->url('code', 'renew', $license->id))->assertConflict();
    }

    public function test_a_former_approver_cannot_renew_and_another_approver_names_a_new_pic(): void
    {
        $license = $this->license($this->requester, $this->sam, ['status' => RequestStatus::Approved, 'expires_at' => now()->addDays(5)]);
        Staff::query()->where('user_id', $this->sam->id)->update(['level' => 'requester']);

        $this->actingAs($this->sam)->post($this->url('code', 'renew', $license->id))->assertForbidden();

        $this->actingAs($this->leader)->post($this->url('code', 'pic', $license->id));
        $this->post($this->url('approve', 'pic', $license->id), ['code' => $this->codeFor($this->leader->email), 'pic_id' => $this->requester->id])->assertSessionHasErrors('pic_id');
        $this->approve($this->leader, 'pic', $license->id, ['pic_id' => $this->leader->id]);
        $this->assertSame($this->leader->id, $license->refresh()->pic_id);
    }

    public function test_the_requester_cannot_become_the_pic_and_renew_alone(): void
    {
        $license = $this->license($this->leader, $this->sam, ['status' => RequestStatus::Approved, 'expires_at' => now()->addDays(5)]);

        $this->actingAs($this->leader)->post($this->url('code', 'pic', $license->id));
        $this->post($this->url('approve', 'pic', $license->id), ['code' => $this->codeFor($this->leader->email), 'pic_id' => $this->leader->id])->assertSessionHasErrors('pic_id');
        $this->assertSame($this->sam->id, $license->refresh()->pic_id);
    }

    public function test_revoking_frees_the_place_and_requesters_only_take_back_their_own(): void
    {
        $this->eligibleBranch();
        $license = $this->license($this->requester, $this->sam);

        $this->actingAs($this->leader)->post(route('presenter.branches.revoke', $license->id), ['reason' => 'x'])->assertForbidden();
        $license->update(['status' => RequestStatus::Approved, 'expires_at' => now()->addYear()]);
        $this->actingAs($this->requester)->post(route('presenter.branches.revoke', $license->id), ['reason' => 'x'])->assertForbidden();

        $this->actingAs($this->leader)->post(route('presenter.branches.revoke', $license->id), ['reason' => 'PC diganti'])->assertRedirect();
        $this->assertSame(RequestStatus::Revoked, $license->refresh()->status);
        $this->actingAs($this->requester)->post(route('presenter.branches.store'), $this->form())->assertSessionHasNoErrors();
    }

    public function test_a_level_change_needs_another_approver_and_two_must_remain(): void
    {
        $this->actingAs($this->requester)->post(route('presenter.branches.level'), ['user_id' => $this->requester->id, 'level' => 'approver'])->assertForbidden();

        $this->actingAs($this->sam)->post(route('presenter.branches.level'), ['user_id' => $this->requester->id, 'level' => 'approver'])->assertRedirect();
        $change = LevelChange::query()->sole();
        $this->actingAs($this->sam)->post($this->url('code', 'level', $change->id))->assertForbidden();
        $this->assertSame(StaffLevel::Requester, Staff::query()->where('user_id', $this->requester->id)->sole()->level);

        $this->approve($this->leader, 'level', $change->id);
        $this->assertSame(StaffLevel::Approver, Staff::query()->where('user_id', $this->requester->id)->sole()->level);

        $remove = fn (User $who) => LevelChange::query()->create(['user_id' => $who->id, 'level' => null, 'status' => 'pending', 'requested_by' => $this->sam->id]);
        $this->approve($this->leader, 'level', $remove($this->requester)->id);
        $this->assertDatabaseMissing(Staff::class, ['user_id' => $this->requester->id]);

        $last = $remove($this->sam);
        $this->actingAs($this->leader)->post($this->url('code', 'level', $last->id));
        $this->post($this->url('approve', 'level', $last->id), ['code' => $this->codeFor($this->leader->email)])->assertSessionHasErrors('code');
        $this->assertDatabaseHas(Staff::class, ['user_id' => $this->sam->id]);
    }

    public function test_the_server_command_sets_levels(): void
    {
        $user = User::factory()->create(['email' => 'baru@example.com']);

        $this->artisan('presenter:staff', ['email' => 'BARU@example.com', 'level' => 'penyetuju'])->assertSuccessful();
        $this->assertSame(StaffLevel::Approver, Staff::query()->where('user_id', $user->id)->sole()->level);
        $this->assertDatabaseHas(AuditLog::class, ['action' => 'presenter.level.seeded']);

        $this->artisan('presenter:staff', ['email' => 'baru@example.com', 'level' => 'raja'])->assertFailed();
        $this->artisan('presenter:staff', ['email' => 'tidakada@example.com', 'level' => 'penyetuju'])->assertFailed();
        $this->artisan('presenter:staff', ['email' => 'baru@example.com', 'level' => 'hapus'])->assertSuccessful();
        $this->assertDatabaseMissing(Staff::class, ['user_id' => $user->id]);
    }

    public function test_the_page_shows_each_person_what_they_can_do(): void
    {
        $this->eligibleBranch();
        $this->license($this->requester, $this->sam);

        $this->actingAs($this->sam)->get(route('presenter.branches.index'))->assertInertia(fn (Assert $page) => $page
            ->component('presenter/branches')
            ->where('branches.0.status', 'license_pending')
            ->where('requests.0.canDecide', true)
            ->has('staff', 3));
        $this->actingAs($this->requester)->get(route('presenter.branches.index'))->assertInertia(fn (Assert $page) => $page
            ->where('requests.0.canDecide', false)
            ->where('requests.0.own', true));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function approve(User $user, string $action, int $id, array $data = []): void
    {
        $this->actingAs($user)->post($this->url('code', $action, $id))->assertRedirect();
        $this->actingAs($user)->post($this->url('approve', $action, $id), ['code' => $this->codeFor($user->email), ...$data])->assertSessionHasNoErrors()->assertRedirect();
    }

    private function url(string $step, string $action, int $id): string
    {
        return route("presenter.decisions.{$step}", ['action' => $action, 'id' => $id]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function form(array $data = []): array
    {
        return [
            'church_id' => $this->church->id,
            'pic_id' => $this->sam->id,
            'hardware_id' => 'abcdefghjklm2345',
            'pc_name' => 'PC-LIRIK',
            'purpose' => 'PC lirik ibadah Minggu',
            ...$data,
        ];
    }
}
