<?php

namespace Tests\Modules\Presenter;

use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Presenter\Enums\Billing;
use App\Modules\Presenter\Enums\ChurchStatus;
use App\Modules\Presenter\Enums\CustomerState;
use App\Modules\Presenter\Enums\PlanKey;
use App\Modules\Presenter\Enums\RequestStatus;
use App\Modules\Presenter\Enums\StaffLevel;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Models\Invoice;
use App\Modules\Presenter\Models\Plan;
use App\Modules\Presenter\Models\Setting;
use App\Modules\Presenter\Notifications\ChurchChecked;
use App\Modules\Presenter\Support\Invoices;
use App\Modules\Presenter\Support\LicenseTokens;
use Illuminate\Support\Facades\Notification;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Trials from the app, the church check, prices, bills and signed licenses.
 */
class CustomerTest extends PresenterTestCase
{
    public function test_a_trial_starts_after_the_emailed_code_without_approval(): void
    {
        $this->register()->assertAccepted();
        $this->assertDatabaseCount(Customer::class, 0);
        $code = $this->codeFor('rina@example.com');

        $this->verify($this->wrong($code))->assertUnprocessable();
        $response = $this->verify($code)->assertCreated()->assertJsonPath('status', 'trial');

        $customer = Customer::query()->sole();
        $this->assertSame(now()->addDays(30)->toDateString(), $customer->trial_ends_at->toDateString());
        $this->assertSame(ChurchStatus::Pending, $customer->church_status);

        $claims = $this->claims($response->json('license'));
        $this->assertSame(self::PC, $claims['hardware_id']);
        $this->assertSame('trial', $claims['kind']);
        $this->assertTrue($claims['features']['bible']);
        // Works offline for the configured days only.
        $this->assertSame(now()->addDays(7)->toDateString(), substr($claims['valid_until'], 0, 10));

        $this->verify($code)->assertUnprocessable();
    }

    public function test_one_trial_per_pc_and_per_email(): void
    {
        $this->register();
        $this->verify($this->codeFor('rina@example.com'))->assertCreated();

        $this->register(['email' => 'lain@example.com'])->assertConflict();

        // The email is only reported after its owner has proved it is theirs.
        $this->register(['hardware_id' => 'AAAA-AAAA-AAAA-AAAA'])->assertAccepted();
        $this->verify($this->codeFor('rina@example.com'), ['hardware_id' => 'AAAA-AAAA-AAAA-AAAA'])->assertConflict();
        $this->assertDatabaseCount(Customer::class, 1);
    }

    public function test_the_app_is_locked_when_the_trial_ends_and_without_a_signing_key_nothing_is_issued(): void
    {
        $customer = $this->customer(['trial_ends_at' => now()->subMinute()]);

        $this->check($customer)->assertOk()->assertJsonPath('status', 'locked')->assertJsonPath('license', null);
        $this->postJson('/api/presenter/v1/license/check', ['hardware_id' => self::PC, 'customer_code' => $customer->code])->assertNotFound();

        config(['modules.presenter.signing_key' => null]);
        $this->check($customer)->assertServiceUnavailable();
        $this->register()->assertServiceUnavailable();
    }

    public function test_an_ended_trial_may_stay_open_while_the_church_is_checked(): void
    {
        $customer = $this->customer(['trial_ends_at' => now()->subDay()]);
        $this->assertSame(CustomerState::Locked, $customer->state());
        $this->assertSame(1, Customer::query()->inState(CustomerState::Locked)->count());

        Setting::store(['open_while_checking' => 1]);
        $this->assertSame(CustomerState::Trial, $customer->state());
        $this->assertSame(1, Customer::query()->inState(CustomerState::Trial)->count());
        $this->assertSame(0, Customer::query()->inState(CustomerState::Locked)->count());
        $this->check($customer)->assertJsonPath('status', 'trial');

        $customer->update(['church_status' => ChurchStatus::Rejected]);
        $this->assertSame(CustomerState::Locked, $customer->state());
    }

    public function test_branch_pcs_get_a_license_until_it_is_revoked(): void
    {
        $approver = $this->person(StaffLevel::Approver);
        $license = $this->license($this->person(StaffLevel::Requester), $approver, ['status' => RequestStatus::Approved, 'expires_at' => now()->addYear()]);
        $check = fn () => $this->postJson('/api/presenter/v1/license/check', ['hardware_id' => 'abcd efgh jklm 2345']);

        $this->assertSame('branch', $this->claims($check()->assertOk()->json('license'))['kind']);

        $license->update(['status' => RequestStatus::Revoked]);
        $check()->assertNotFound();
    }

    public function test_staff_check_churches_and_the_customer_is_told(): void
    {
        $customer = $this->customer();
        $superadmin = $this->person(null, Role::Superadmin);
        $staff = $this->person(StaffLevel::Requester);

        $this->actingAs($superadmin)->post(route('presenter.churches.verify', $customer))->assertForbidden();

        $this->actingAs($staff)->post(route('presenter.churches.reject', $customer), [])->assertSessionHasErrors('reason');
        $this->actingAs($staff)->post(route('presenter.churches.reject', $customer), ['reason' => 'Alamat tidak ditemukan.'])->assertRedirect();
        $this->assertSame(ChurchStatus::Rejected, $customer->refresh()->church_status);
        Notification::assertSentOnDemand(ChurchChecked::class);

        $this->post(route('presenter.public.church', $customer->code), [
            'name' => 'Gereja Benar', 'church_address' => 'Jl. Contoh 1', 'church_link' => 'javascript:alert(1)', 'whatsapp' => '081200000000',
        ])->assertSessionHasErrors('church_link');
        $this->post(route('presenter.public.church', $customer->code), [
            'name' => 'Gereja Benar', 'church_address' => 'Jl. Contoh 1', 'church_link' => 'https://example.com', 'whatsapp' => '081200000000',
        ])->assertSessionHasNoErrors();
        $this->assertSame(ChurchStatus::Pending, $customer->refresh()->church_status);

        $this->actingAs($staff)->post(route('presenter.churches.verify', $customer))->assertRedirect();
        $this->assertSame(ChurchStatus::Verified, $customer->refresh()->church_status);

        // Verified details cannot be swapped for another church's.
        $this->post(route('presenter.public.church', $customer->code), [
            'name' => 'Lain', 'church_address' => 'Jl. X', 'church_link' => 'https://example.com', 'whatsapp' => '081200000000',
        ])->assertConflict();
    }

    public function test_only_approvers_change_prices_and_never_to_zero(): void
    {
        $data = ['price' => 80000, 'free_months' => 2, 'summary' => 'Khusus gereja', 'bible' => true, 'benefits' => ['Lirik lagu']];
        $url = route('presenter.plans.update', 'church');

        $this->actingAs($this->person(StaffLevel::Requester))->put($url, $data)->assertForbidden();
        $this->actingAs($this->person(null, Role::Superadmin))->put($url, $data)->assertForbidden();

        $this->actingAs($this->person(StaffLevel::Approver));
        $this->put($url, [...$data, 'price' => 0])->assertSessionHasErrors('price');
        $this->put($url, [...$data, 'free_months' => 12])->assertSessionHasErrors('free_months');
        $this->put($url, $data)->assertSessionHasNoErrors();

        $this->assertSame(800000, Plan::for(PlanKey::Church)->amount(Billing::Yearly));
        $this->assertSame(80000, AuditLog::query()->where('action', 'presenter.plan.updated')->sole()->metadata['after']['monthly_price']);
    }

    public function test_only_approvers_change_settings_within_limits(): void
    {
        $data = ['trial_days' => 14, 'offline_days' => 5, 'late_days' => 2, 'open_while_checking' => true];
        $url = route('presenter.settings.update');

        $this->actingAs($this->person(StaffLevel::Requester))->put($url, $data)->assertForbidden();
        $this->actingAs($this->person(StaffLevel::Approver))->put($url, [...$data, 'trial_days' => 9999])->assertSessionHasErrors('trial_days');
        $this->put($url, $data)->assertSessionHasNoErrors();
        $this->assertSame(14, Setting::number('trial_days'));
    }

    public function test_the_church_price_needs_a_verified_church(): void
    {
        $customer = $this->customer();
        $order = fn (string $plan, string $billing = 'yearly') => $this->post(route('presenter.public.invoice', $customer->code), ['plan' => $plan, 'billing' => $billing]);

        $order('church')->assertSessionHasErrors('plan');
        $order('general')->assertSessionHasErrors('plan'); // no price yet

        Plan::for(PlanKey::Church)->update(['monthly_price' => 75000]);
        Plan::for(PlanKey::General)->update(['monthly_price' => 125000]);
        $order('church')->assertSessionHasErrors('plan');
        $order('general')->assertSessionHasNoErrors();

        $customer->update(['church_status' => ChurchStatus::Verified]);
        $order('church')->assertSessionHasNoErrors();
        $order('church')->assertSessionHasNoErrors();

        // One open bill at a time; the price is fixed when the bill is made.
        $this->assertSame(1, Invoice::query()->where('status', 'pending')->count());
        Plan::for(PlanKey::Church)->update(['monthly_price' => 90000]);
        $this->assertSame(750000, Invoice::query()->where('status', 'pending')->sole()->amount);
    }

    public function test_a_payment_extends_access_once(): void
    {
        Plan::for(PlanKey::Church)->update(['monthly_price' => 75000]);
        $customer = $this->customer(['church_status' => 'verified', 'trial_ends_at' => now()->subDays(2)]);
        $invoices = app(Invoices::class);
        $invoice = $invoices->open($customer, PlanKey::Church, Billing::Yearly);

        $invoices->settle($invoice, 'QRIS', 'ref-1');
        $invoices->settle($invoice, 'QRIS', 'ref-1');

        $customer->refresh();
        $this->assertSame(CustomerState::Active, $customer->state());
        $this->assertSame(now()->addYear()->toDateString(), $customer->paid_until->toDateString());
        $this->assertMatchesRegularExpression('/^EP(-[A-Z2-9]{4}){4}$/', $customer->license_key);
        $this->assertSame('subscription', $this->claims($this->check($customer)->json('license'))['kind']);

        // Tolerated for the grace days, then locked.
        $this->travelTo($customer->paid_until->copy()->addDays(2));
        $this->assertSame(CustomerState::Active, $customer->state());
        $this->travelTo($customer->paid_until->copy()->addDays(4));
        $this->assertSame(CustomerState::Locked, $customer->state());
    }

    public function test_the_license_code_is_masked_and_viewing_it_is_logged(): void
    {
        $customer = $this->customer(['license_key' => 'EP-AAAA-BBBB-CCCC-DDDD']);

        $response = $this->actingAs($this->person(StaffLevel::Requester))->get(route('presenter.customers.show', $customer))
            ->assertInertia(fn (Assert $page) => $page->where('customer.maskedKey', 'EP-AAAA-••••-••••-DDDD'));
        $this->assertStringNotContainsString('BBBB', (string) $response->getContent());

        $this->postJson(route('presenter.customers.key', $customer))->assertOk()->assertJsonPath('key', 'EP-AAAA-BBBB-CCCC-DDDD');
        $this->assertDatabaseHas(AuditLog::class, ['action' => 'presenter.key.viewed']);

        $this->actingAs($this->person(null, Role::Superadmin))->postJson(route('presenter.customers.key', $customer))->assertForbidden();
    }

    public function test_the_package_page_shows_little_and_is_not_indexed(): void
    {
        $customer = $this->customer(['email' => 'rahasia@example.com', 'whatsapp' => '081299998888']);

        $response = $this->get(route('presenter.public.tiers', $customer->code))->assertOk()
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow')
            ->assertHeader('Referrer-Policy', 'no-referrer');
        $this->assertStringNotContainsString('rahasia', (string) $response->getContent());
        $this->assertStringNotContainsString('081299998888', (string) $response->getContent());

        $this->get(route('presenter.public.tiers', str_repeat('a', 18)))->assertNotFound();
    }

    public function test_the_list_filters_and_searches(): void
    {
        $this->customer(['name' => 'Gereja 100%']);
        $this->customer(['trial_ends_at' => now()->subDay()]);

        $this->actingAs($this->person(StaffLevel::Requester))->get(route('presenter.index', ['status' => 'locked']))
            ->assertInertia(fn (Assert $page) => $page->has('customers.data', 1)->where('counts.trial', 1)->where('counts.locked', 1));
        $this->get(route('presenter.index', ['cari' => '100%']))->assertInertia(fn (Assert $page) => $page->has('customers.data', 1));
        $this->get(route('presenter.index', ['cari' => '%']))->assertInertia(fn (Assert $page) => $page->has('customers.data', 1));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function register(array $data = []): TestResponse
    {
        return $this->postJson('/api/presenter/v1/trial', [
            'type' => 'church', 'name' => 'Gereja Contoh', 'city' => 'Malang', 'contact_name' => 'Rina',
            'email' => 'Rina@example.com', 'whatsapp' => '0812 0000 0002', 'church_address' => 'Jl. Contoh 2',
            'church_link' => 'https://example.com', 'hardware_id' => self::PC, ...$data,
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function verify(string $code, array $data = []): TestResponse
    {
        return $this->postJson('/api/presenter/v1/trial/verify', ['email' => 'rina@example.com', 'hardware_id' => self::PC, 'code' => $code, ...$data]);
    }

    private function check(Customer $customer): TestResponse
    {
        return $this->postJson('/api/presenter/v1/license/check', ['hardware_id' => $customer->hardware_id, 'customer_code' => $customer->code]);
    }

    /**
     * What the app would read, after checking the signature.
     *
     * @return array<string, mixed>
     */
    private function claims(string $token): array
    {
        [$body, $signature] = explode('.', $token);
        $decode = fn (string $part) => base64_decode(strtr($part, '-_', '+/'));

        $this->assertTrue(sodium_crypto_sign_verify_detached($decode($signature), $body, base64_decode(app(LicenseTokens::class)->publicKey())));

        return json_decode($decode($body), true);
    }
}
