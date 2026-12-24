<?php

namespace Tests\Modules\Mobile;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Schedules\Models\Position;
use App\Modules\Teams\Enums\TeamLevel;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Tests\Modules\Teams\TeamsTestCase;

/**
 * Kelola › Tim, Lokasi absen, Jadwal and Absensi in the app use the
 * website's controllers through /api/v1/kelola.
 */
class AdminServiceTest extends TeamsTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['modules.mobile.push.enabled' => false]);
        Notification::fake();
        Carbon::setTestNow(Carbon::parse('2026-12-14 10:00', 'Asia/Jakarta'));
    }

    /** @return array<string, string> */
    private function headers(User $user): array
    {
        return ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($user, 'Tes')['token']];
    }

    public function test_admin_manages_teams_and_attendance_sites(): void
    {
        $admin = $this->headers($this->user(Role::Admin));

        $this->getJson('/api/v1/kelola/tim', $admin)->assertOk();
        $this->getJson('/api/v1/kelola/lokasi-absen', $admin)->assertOk();

        $this->postJson('/api/v1/kelola/lokasi-absen', ['name' => ''], $admin)
            ->assertJsonValidationErrors(['name', 'latitude', 'radius_m']);
        $this->postJson('/api/v1/kelola/lokasi-absen', [
            'name' => 'Gedung Utama', 'latitude' => -6.2, 'longitude' => 106.8,
            'radius_m' => 100, 'max_accuracy_m' => 50, 'wifi_ips' => 'bukan-ip',
        ], $admin)->assertJsonValidationErrors('wifi_ips');
        $this->postJson('/api/v1/kelola/lokasi-absen', [
            'name' => 'Gedung Utama', 'latitude' => -6.2, 'longitude' => 106.8,
            'radius_m' => 100, 'max_accuracy_m' => 50,
        ], $admin)->assertOk()->assertJsonStructure(['message']);

        $this->getJson('/api/v1/kelola/lokasi-absen', $admin)->assertOk()->assertSee('Gedung Utama');
    }

    public function test_leader_builds_the_roster_and_members_are_kept_out(): void
    {
        $slides = new Position(['name' => 'Operator Slide', 'default_slots' => 1]);
        $slides->team_id = $this->team->id;
        $slides->save();

        $leader = $this->headers($this->serving(TeamLevel::Leader));
        $base = "/api/v1/kelola/tim/{$this->team->id}";

        $this->getJson('/api/v1/kelola/tim', $leader)->assertForbidden();
        $this->getJson('/api/v1/kelola/lokasi-absen', $leader)->assertForbidden();

        $this->postJson("$base/jadwal/buat?bulan=2027-01", [], $leader)->assertOk()->assertJsonStructure(['message']);
        $this->getJson("$base/jadwal?bulan=2027-01", $leader)->assertOk()->assertJsonCount(5, 'roster.events');
        $this->getJson("$base/absensi", $leader)->assertOk();
        $this->getJson("$base/izin", $leader)->assertOk();

        $member = $this->headers($this->user(Role::Member));
        $this->getJson("$base/jadwal?bulan=2027-01", $member)->assertForbidden();
        $this->getJson("$base/absensi", $member)->assertForbidden();
        $this->getJson('/api/v1/kelola/tim', $member)->assertForbidden();
    }
}
