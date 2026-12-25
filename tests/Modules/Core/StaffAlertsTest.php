<?php

namespace Tests\Modules\Core;

use App\Models\User;
use App\Modules\Core\Database\Seeders\CoreSeeder;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Prayer\Models\PrayerRequest;
use App\Modules\Testimonies\Models\Testimony;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffAlertsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CoreSeeder::class);
    }

    public function test_the_bell_tells_staff_of_the_branch_what_waits_for_them(): void
    {
        $here = Church::default();
        $there = Church::query()->forceCreate(['name' => 'Cabang Lain', 'slug' => 'cabang-lain', 'is_active' => true]);
        $super = $this->person(Role::Superadmin, null);
        $admin = $this->person(Role::Admin, $here->id);
        $other = $this->person(Role::Admin, $there->id);
        $prayers = $this->person(Role::PrayerTeam, $here->id);
        $member = $this->person(Role::Member, $here->id);
        $titles = fn (User $user) => $user->notifications()->get()->map(fn ($n) => $n->data['title'])->sort()->values()->all();

        $new = new Member;
        $new->forceFill(['name' => 'Maria', 'email' => 'maria@example.test', 'password' => 'x', 'church_id' => $here->id, 'status' => MemberStatus::Pending])->save();
        Testimony::query()->forceCreate(['church_id' => $here->id, 'title' => 'Rahasia', 'body' => 'Isi rahasia', 'category' => 'healing', 'display_name' => 'Budi']);
        (new PrayerRequest)->forceFill(['church_id' => $here->id, 'full_name' => 'Nama Rahasia', 'category' => 'health', 'body' => 'Isi doa rahasia', 'user_id' => $prayers->id])->save();

        $this->assertSame(['Kesaksian baru', 'Pendaftar baru', 'Pokok doa baru'], $titles($super));
        $this->assertSame(['Kesaksian baru', 'Pendaftar baru', 'Pokok doa baru'], $titles($admin));
        $this->assertSame([], $titles($other));
        $this->assertSame([], $titles($member));
        // Not told about their own request.
        $this->assertSame([], $titles($prayers));
        $this->assertStringNotContainsStringIgnoringCase('rahasia', $super->notifications()->get()->toJson());

        $this->actingAs($admin)->getJson('/notifikasi')->assertOk()->assertJsonPath('unread', 3);
    }

    public function test_a_request_to_delete_an_account_is_told_once(): void
    {
        $admin = $this->person(Role::Admin, Church::default()->id);
        $member = Member::query()->findOrFail($this->person(Role::Member, Church::default()->id)->id);
        $profile = $member->profile()->firstOrCreate([]);
        $profile->forceFill(['deletion_requested_at' => now()])->save();
        $profile->forceFill(['nickname' => 'M'])->save();
        $profile->forceFill(['deletion_requested_at' => null])->save();

        $this->assertSame(['Permintaan hapus akun'], $admin->notifications()->get()->map(fn ($n) => $n->data['title'])->all());
    }

    private function person(Role $role, ?int $church): User
    {
        $user = User::factory()->create(['church_id' => $church]);
        $user->syncRoles([$role->value]);

        return $user;
    }
}
