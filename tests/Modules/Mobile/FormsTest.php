<?php

namespace Tests\Modules\Mobile;

use App\Modules\Prayer\Models\PrayerRequest;
use App\Modules\Testimonies\Models\Testimony;
use Illuminate\Support\Facades\Http;

class FormsTest extends MobileTestCase
{
    public function test_guests_send_prayer_requests_to_the_default_branch(): void
    {
        $this->postJson('/api/v1/prayer', $this->prayer())->assertCreated()->assertJsonPath('remaining', null);

        $prayer = PrayerRequest::query()->withoutGlobalScopes()->firstOrFail();
        $this->assertSame($this->elim->id, $prayer->church_id);
        $this->assertNull($prayer->user_id);
    }

    public function test_guests_need_the_captcha_when_it_is_on(): void
    {
        config(['modules.core.captcha.site_key' => 'site', 'modules.core.captcha.secret_key' => 'secret']);
        Http::fake(['challenges.cloudflare.com/*' => Http::response(['success' => false])]);

        $this->postJson('/api/v1/prayer', $this->prayer())->assertUnprocessable()->assertJsonValidationErrors('captcha_token');
        $this->assertSame('site', $this->getJson('/api/v1/config')->json('captchaSiteKey'));
    }

    public function test_members_send_with_their_account_and_weekly_limit(): void
    {
        config(['modules.prayer.member_weekly_limit' => 1]);
        $user = $this->user(church: $this->other);
        $headers = $this->tokenFor($user);

        $this->getJson('/api/v1/prayer/form', $headers)->assertJsonPath('prefill.full_name', $user->name)->assertJsonPath('remaining', 1);
        $this->postJson('/api/v1/prayer', $this->prayer(), $headers)->assertCreated()->assertJsonPath('remaining', 0);
        $this->postJson('/api/v1/prayer', $this->prayer(), $headers)->assertUnprocessable()->assertJsonValidationErrors('body');

        $prayer = PrayerRequest::query()->withoutGlobalScopes()->firstOrFail();
        $this->assertSame($user->id, $prayer->user_id);
        $this->assertSame($this->other->id, $prayer->church_id);

        $this->getJson('/api/v1/prayer/history', $headers)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.statusLabel', 'Baru');
    }

    public function test_testimonies_stay_anonymous_even_when_signed_in(): void
    {
        $headers = $this->tokenFor($this->user());

        $this->postJson('/api/v1/testimonies', [
            'title' => 'Tuhan baik',
            'body' => 'Saya mengalami kesembuhan setelah didoakan bersama.',
            'category' => 'healing',
        ], $headers)->assertCreated();

        $this->assertSame('pending', Testimony::query()->withoutGlobalScopes()->firstOrFail()->status->value);
        $this->assertArrayNotHasKey('user_id', Testimony::query()->withoutGlobalScopes()->firstOrFail()->getAttributes());
        $this->getJson('/api/v1/testimonies')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_members_edit_their_profile(): void
    {
        $headers = $this->tokenFor($this->user());

        $this->postJson('/api/v1/profile', ['name' => 'Nama Baru', 'nickname' => 'Baru', 'phone' => '0812 3456 7890'], $headers)
            ->assertOk()
            ->assertJsonPath('profile.name', 'Nama Baru')
            ->assertJsonPath('profile.nickname', 'Baru')
            ->assertJsonPath('profile.photoUrl', null);

        $this->postJson('/api/v1/profile/deletion', [], $headers)->assertOk();
        $this->getJson('/api/v1/profile', $headers)->assertJsonPath('profile.deletionRequestedAt', fn ($value) => $value !== null);
    }

    /**
     * @return array<string, mixed>
     */
    private function prayer(): array
    {
        return ['full_name' => 'Maria', 'body' => 'Mohon doa untuk keluarga kami.', 'category' => 'family'];
    }
}
