<?php

namespace Tests\Modules\Mobile;

use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Members\Models\Member;
use App\Modules\Members\Notifications\RegistrationApproved;
use App\Modules\Prayer\Models\PrayerRequest;
use Illuminate\Support\Facades\Notification;

class StaffTest extends MobileTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['modules.mobile.push.enabled' => false]);
    }

    public function test_prayer_team_sees_their_branch_and_marks_requests(): void
    {
        $mine = $this->prayer($this->elim->id, 'Doa Elim');
        $this->prayer($this->other->id, 'Doa cabang lain');
        $headers = $this->tokenFor($this->user(Role::PrayerTeam));

        $this->getJson('/api/v1/staff/prayer', $headers)
            ->assertOk()
            ->assertJsonCount(1, 'requests')
            ->assertJsonPath('requests.0.body', 'Doa Elim')
            ->assertJsonPath('requests.0.canMark', true);

        $this->assertTrue(AuditLog::query()->where('action', 'prayer.week.viewed')->exists());

        $this->postJson("/api/v1/staff/prayer/{$mine->id}/status", ['status' => 'prayed'], $headers)
            ->assertOk()
            ->assertJsonPath('statusLabel', 'Didoakan');

        $this->assertSame('prayed', $mine->refresh()->status->value);
    }

    public function test_requests_of_another_branch_cannot_be_reached(): void
    {
        $theirs = $this->prayer($this->other->id, 'Doa cabang lain');
        $headers = $this->tokenFor($this->user(Role::PrayerTeam));

        $this->postJson("/api/v1/staff/prayer/{$theirs->id}/status", ['status' => 'prayed'], $headers)->assertNotFound();
    }

    public function test_members_cannot_open_staff_tools(): void
    {
        $headers = $this->tokenFor($this->user());

        $this->getJson('/api/v1/staff/prayer', $headers)->assertForbidden();
        $this->getJson('/api/v1/staff/members', $headers)->assertForbidden();
        $this->getJson('/api/v1/staff/dashboard', $headers)->assertOk();
    }

    public function test_admin_approves_registrations(): void
    {
        Notification::fake();
        $pending = $this->user(attributes: ['status' => 'pending']);
        $pending->syncRoles([]);
        $headers = $this->tokenFor($this->user(Role::Admin));

        $this->getJson('/api/v1/staff/members', $headers)->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $pending->id);
        $this->postJson("/api/v1/staff/members/{$pending->id}/approve", [], $headers)->assertOk();

        $this->assertSame('active', $pending->refresh()->getAttribute('status'));
        $this->assertTrue($pending->hasRole(Role::Member->value));
        Notification::assertSentTo(Member::query()->findOrFail($pending->id), RegistrationApproved::class);

        $this->postJson("/api/v1/staff/members/{$pending->id}/approve", [], $headers)->assertStatus(409);
    }

    private function prayer(int $churchId, string $body): PrayerRequest
    {
        $prayer = new PrayerRequest(['full_name' => 'Maria', 'body' => $body, 'category' => 'family']);
        $prayer->church_id = $churchId;
        $prayer->save();

        return $prayer;
    }
}
