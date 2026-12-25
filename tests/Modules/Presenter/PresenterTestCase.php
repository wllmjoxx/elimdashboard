<?php

namespace Tests\Modules\Presenter;

use App\Models\User;
use App\Modules\Core\Actions\SyncRolesAndPermissions;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Presenter\Enums\PlanKey;
use App\Modules\Presenter\Enums\RequestStatus;
use App\Modules\Presenter\Enums\StaffLevel;
use App\Modules\Presenter\Models\Branch;
use App\Modules\Presenter\Models\BranchLicense;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Models\Staff;
use App\Modules\Presenter\Notifications\ConfirmationCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

abstract class PresenterTestCase extends TestCase
{
    use RefreshDatabase;

    protected const PC = 'ABCD-EFGH-JKLM-2345';

    protected Church $church;

    protected function setUp(): void
    {
        parent::setUp();

        Notification::fake();
        app(SyncRolesAndPermissions::class)->handle();
        config(['modules.presenter.signing_key' => base64_encode(str_repeat('k', 32))]);

        $this->church = Church::query()->create(['name' => 'Cabang Satu', 'slug' => 'ggp-elim']);
    }

    protected function person(?StaffLevel $level, ?Role $role = null): User
    {
        $user = User::factory()->create(['church_id' => $this->church->id]);

        if ($role) {
            $user->assignRole($role->value);
        }

        if ($level) {
            Staff::query()->create(['user_id' => $user->id, 'level' => $level, 'email' => $user->email]);
        }

        return $user;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    protected function customer(array $data = []): Customer
    {
        static $n = 0;
        $n++;

        return Customer::query()->create([
            'code' => Customer::newCode(),
            'type' => PlanKey::Church,
            'name' => "Gereja Contoh {$n}",
            'city' => 'Malang',
            'contact_name' => 'Rina',
            'email' => "pic{$n}@example.com",
            'whatsapp' => '081200000000',
            'hardware_id' => sprintf('TEST-TEST-TEST-%04d', $n),
            'church_status' => 'pending',
            'trial_ends_at' => now()->addDays(30),
            ...$data,
        ]);
    }

    protected function eligibleBranch(?Church $church = null): Branch
    {
        $church ??= $this->church;

        return Branch::query()->create([
            'church_id' => $church->id,
            'approved_name' => $church->name,
            'status' => RequestStatus::Approved,
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    protected function license(User $requester, User $pic, array $data = []): BranchLicense
    {
        return BranchLicense::query()->create([
            'church_id' => $this->church->id,
            'hardware_id' => self::PC,
            'purpose' => 'PC lirik',
            'status' => RequestStatus::Pending,
            'requested_by' => $requester->id,
            'pic_id' => $pic->id,
            ...$data,
        ]);
    }

    /**
     * The last code emailed to this address.
     */
    protected function codeFor(string $email): string
    {
        $code = null;

        Notification::assertSentOnDemand(ConfirmationCode::class, function (ConfirmationCode $notification, array $channels, AnonymousNotifiable $to) use ($email, &$code) {
            if ($to->routes['mail'] === $email) {
                $code = $notification->code;
            }

            return true;
        });

        return $code ?? $this->fail("No code was sent to {$email}.");
    }

    protected function wrong(string $code): string
    {
        return $code === '000000' ? '111111' : '000000';
    }
}
