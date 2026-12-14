<?php

namespace Tests\Modules\Mobile;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Mobile\Support\MobileTokens;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

abstract class MobileTestCase extends TestCase
{
    use RefreshDatabase;

    protected Church $elim;

    protected Church $other;

    protected function setUp(): void
    {
        parent::setUp();

        app(SyncRolesAndPermissions::class)->handle();
        $this->elim = Church::query()->create(['name' => 'GGP Elim', 'slug' => 'ggp-elim']);
        $this->other = Church::query()->create(['name' => 'GGP Lain', 'slug' => 'ggp-lain']);
    }

    protected function user(Role $role = Role::Member, ?Church $church = null, array $attributes = []): User
    {
        $user = User::factory()->create(['church_id' => ($church ?? $this->elim)->id, ...$attributes]);
        $user->assignRole($role->value);

        return $user;
    }

    /**
     * @return array{Authorization: string}
     */
    protected function tokenFor(User $user): array
    {
        return ['Authorization' => 'Bearer '.app(MobileTokens::class)->issue($user, 'Tes')['token']];
    }
}
