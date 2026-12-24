<?php

namespace Tests\Modules\Core;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ChurchManagementTest extends TestCase
{
    use RefreshDatabase;

    private Church $elim;

    private User $superadmin;

    protected function setUp(): void
    {
        parent::setUp();

        app(SyncRolesAndPermissions::class)->handle();
        config(['modules.core.default_church' => 'ggp-elim']);
        $this->elim = Church::query()->create(['name' => 'GGP Elim', 'slug' => 'ggp-elim']);
        $this->superadmin = User::factory()->create(['church_id' => $this->elim->id]);
        $this->superadmin->assignRole(Role::Superadmin->value);
    }

    public function test_superadmin_adds_a_branch(): void
    {
        $this->actingAs($this->superadmin)
            ->post(route('core.churches.store'), [
                'name' => 'GGP Elim Serpong',
                'address' => 'Jl. Raya Serpong',
                'whatsapp' => '0812 1111 2222',
                'timezone' => 'Asia/Jakarta',
                'is_active' => true,
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $church = Church::query()->where('slug', 'ggp-elim-serpong')->firstOrFail();
        $this->assertSame('Jl. Raya Serpong', $church->address);
        $this->assertSame(['whatsapp' => '0812 1111 2222'], $church->contact);
        $this->assertTrue($church->is_active);
    }

    public function test_input_is_checked(): void
    {
        $this->actingAs($this->superadmin)
            ->post(route('core.churches.store'), ['name' => '', 'slug' => 'ggp-elim', 'timezone' => 'Europe/Paris', 'email' => 'bukan-email'])
            ->assertSessionHasErrors(['name', 'timezone', 'email']);

        $this->actingAs($this->superadmin)
            ->post(route('core.churches.store'), ['name' => 'GGP Elim', 'timezone' => 'Asia/Jakarta'])
            ->assertSessionHasErrors('slug');
    }

    public function test_superadmin_edits_and_deactivates_a_branch(): void
    {
        $branch = Church::query()->create(['name' => 'Lama', 'slug' => 'lama', 'contact' => ['whatsapp' => '1']]);

        $this->actingAs($this->superadmin)
            ->put(route('core.churches.update', $branch), [
                'name' => 'Baru',
                'slug' => 'baru',
                'whatsapp' => '',
                'email' => 'cabang@example.org',
                'timezone' => 'Asia/Makassar',
                'is_active' => false,
            ])
            ->assertSessionHasNoErrors();

        $branch->refresh();
        $this->assertSame(['Baru', 'baru', 'Asia/Makassar', false], [$branch->name, $branch->slug, $branch->timezone, $branch->is_active]);
        $this->assertSame(['email' => 'cabang@example.org'], $branch->contact);
    }

    public function test_the_default_branch_keeps_its_code_and_stays_active(): void
    {
        $this->actingAs($this->superadmin)
            ->put(route('core.churches.update', $this->elim), ['name' => 'GGP Elim', 'slug' => 'lain', 'timezone' => 'Asia/Jakarta', 'is_active' => true])
            ->assertSessionHasErrors('slug');

        $this->actingAs($this->superadmin)
            ->put(route('core.churches.update', $this->elim), ['name' => 'GGP Elim', 'slug' => 'ggp-elim', 'timezone' => 'Asia/Jakarta', 'is_active' => false])
            ->assertSessionHasErrors('is_active');

        $this->actingAs($this->superadmin)->delete(route('core.churches.destroy', $this->elim));
        $this->assertModelExists($this->elim);
    }

    public function test_only_an_empty_branch_can_be_deleted(): void
    {
        $empty = Church::query()->create(['name' => 'Kosong', 'slug' => 'kosong']);
        $used = Church::query()->create(['name' => 'Dipakai', 'slug' => 'dipakai']);
        User::factory()->create(['church_id' => $used->id]);

        $this->actingAs($this->superadmin)->delete(route('core.churches.destroy', $used));
        $this->assertModelExists($used);

        $this->actingAs($this->superadmin)->delete(route('core.churches.destroy', $empty));
        $this->assertModelMissing($empty);
    }

    public function test_admins_cannot_manage_branches(): void
    {
        $admin = User::factory()->create(['church_id' => $this->elim->id]);
        $admin->assignRole(Role::Admin->value);

        $this->actingAs($admin)
            ->post(route('core.churches.store'), ['name' => 'X', 'timezone' => 'Asia/Jakarta'])
            ->assertForbidden();
        $this->actingAs($admin)->delete(route('core.churches.destroy', $this->elim))->assertForbidden();
    }
}
