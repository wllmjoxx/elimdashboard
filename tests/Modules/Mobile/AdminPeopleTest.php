<?php

namespace Tests\Modules\Mobile;

use App\Modules\Core\Enums\Role;
use App\Modules\Prayer\Models\PrayerRequest;
use Illuminate\Support\Facades\Notification;

/**
 * Kelola › Jemaat and Kelola › Doa in the app use the website's admin
 * controllers through /api/v1/kelola.
 */
class AdminPeopleTest extends MobileTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['modules.mobile.push.enabled' => false]);
        Notification::fake();
    }

    public function test_admin_reviews_members_and_sets_membership(): void
    {
        $pending = $this->user(attributes: ['status' => 'pending']);
        $pending->syncRoles([]);
        $headers = $this->tokenFor($this->user(Role::Admin));

        $this->getJson('/api/v1/kelola/jemaat?status=pending', $headers)
            ->assertOk()
            ->assertJsonPath('members.data.0.id', $pending->id)
            ->assertJsonPath('members.data.0.can.review', true);

        $this->postJson("/api/v1/kelola/jemaat/{$pending->id}/tolak", [], $headers)->assertJsonValidationErrors('note');
        $this->postJson("/api/v1/kelola/jemaat/{$pending->id}/setujui", [], $headers)->assertOk()->assertJsonStructure(['message']);
        $this->assertSame('active', $pending->refresh()->getAttribute('status'));

        $this->getJson("/api/v1/kelola/jemaat/{$pending->id}", $headers)->assertOk()->assertJsonPath('profile.id', $pending->id);
        $this->postJson("/api/v1/kelola/jemaat/{$pending->id}/keanggotaan", ['membership_status' => 'member', 'baptized' => true], $headers)->assertOk();
        $this->getJson("/api/v1/kelola/jemaat/{$pending->id}", $headers)->assertJsonPath('profile.baptized', true);
    }

    public function test_prayer_team_marks_requests_and_members_are_kept_out(): void
    {
        $prayer = new PrayerRequest(['full_name' => 'Maria', 'body' => 'Kesembuhan', 'category' => 'family']);
        $prayer->church_id = $this->elim->id;
        $prayer->save();

        $team = $this->tokenFor($this->user(Role::PrayerTeam));
        $this->getJson('/api/v1/kelola/doa', $team)->assertOk()->assertJsonPath('requests.0.id', $prayer->id);
        $this->postJson("/api/v1/kelola/doa/{$prayer->id}/status", ['status' => 'prayed'], $team)->assertOk();
        $this->assertSame('prayed', $prayer->refresh()->status->value);

        $member = $this->tokenFor($this->user(Role::Member));
        $this->getJson('/api/v1/kelola/doa', $member)->assertForbidden();
        $this->getJson('/api/v1/kelola/jemaat', $member)->assertForbidden();
    }
}
