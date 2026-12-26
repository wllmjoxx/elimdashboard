<?php

namespace Tests\Modules\Teams;

use App\Models\User;
use App\Modules\Mobile\Models\MobileDevice;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Teams\Enums\TeamLevel;
use Illuminate\Support\Facades\Http;

class TeamsApiTest extends TeamsTestCase
{
    /**
     * @return array{Authorization: string}
     */
    private function tokenFor(User $user): array
    {
        return ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($user, 'Tes')['token']];
    }

    public function test_home_lists_portals_and_teams(): void
    {
        $leader = $this->serving(TeamLevel::Leader);

        $this->getJson('/api/v1/pelayanan', $this->tokenFor($leader))
            ->assertOk()
            ->assertJsonPath('portals.1.key', 'pelayanan')
            ->assertJsonPath('teams.0.name', 'Multimedia')
            ->assertJsonPath('teams.0.position', 'Ketua Tim');

        $this->getJson('/api/v1/pelayanan')->assertUnauthorized();
    }

    public function test_leader_checks_and_adds_members_from_the_app(): void
    {
        $leader = $this->serving(TeamLevel::Leader);
        $headers = $this->tokenFor($leader);

        $this->getJson("/api/v1/pelayanan/tim/{$this->team->id}/anggota/calon", $headers)->assertOk()->assertJsonStructure(['people', 'more', 'email']);

        $this->postJson("/api/v1/pelayanan/tim/{$this->team->id}/anggota/cek", ['emails' => 'x@example.com'], $headers)
            ->assertOk()
            ->assertJsonPath('results.0.status', 'unregistered')
            ->assertJsonPath('results.0.warning', true);

        $this->postJson("/api/v1/pelayanan/tim/{$this->team->id}/anggota", ['emails' => ['x@example.com']], $headers)
            ->assertOk()
            ->assertJsonPath('results.0.canAdd', true);

        $this->getJson("/api/v1/pelayanan/tim/{$this->team->id}", $headers)
            ->assertOk()
            ->assertJsonPath('team.can.members', true)
            ->assertJsonCount(2, 'team.members');
    }

    public function test_outsiders_cannot_open_a_team(): void
    {
        $this->getJson("/api/v1/pelayanan/tim/{$this->team->id}", $this->tokenFor($this->user()))->assertForbidden();
    }

    public function test_added_member_gets_inbox_item_and_push(): void
    {
        config(['modules.mobile.push.enabled' => true]);
        Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
        $leader = $this->serving(TeamLevel::Leader);
        $user = $this->user();
        MobileDevice::query()->create(['user_id' => $user->id, 'church_id' => $this->elim->id, 'push_token' => 'ExponentPushToken[abc]', 'platform' => 'android']);

        $this->postJson("/api/v1/pelayanan/tim/{$this->team->id}/anggota", ['emails' => $user->email], $this->tokenFor($leader))->assertOk();

        $headers = $this->tokenFor($user);
        $this->getJson('/api/v1/notifications', $headers)
            ->assertOk()
            ->assertJsonPath('unread', 1)
            ->assertJsonPath('data.0.title', 'Anda ditambahkan ke Multimedia')
            ->assertJsonPath('data.0.screen', "/tim/{$this->team->id}");

        Http::assertSent(fn ($request) => str_contains($request->url(), 'exp.host')
            && ($request->data()[0]['data']['screen'] ?? null) === "/tim/{$this->team->id}");

        $this->postJson('/api/v1/notifications/read', [], $headers)->assertJsonPath('unread', 0);
    }
}
