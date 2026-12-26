<?php

namespace Tests\Modules\Mobile;

use App\Modules\Core\Enums\Role;
use App\Modules\Core\Notifications\LoginCode;
use App\Modules\Mobile\MobileServiceProvider;
use App\Modules\Mobile\Models\MobileToken;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Fortify;

class AuthTest extends MobileTestCase
{
    public function test_password_login_returns_a_token_that_signs_in(): void
    {
        $user = $this->user(attributes: ['email' => 'jemaat@example.com', 'password' => 'rahasia-123']);

        $response = $this->postJson('/api/v1/auth/login', ['email' => 'jemaat@example.com', 'password' => 'rahasia-123', 'device_name' => 'Pixel'])
            ->assertOk()
            ->assertJsonPath('two_factor', false)
            ->assertJsonPath('user.email', 'jemaat@example.com')
            ->assertJsonPath('user.isStaff', false);

        $token = $response->json('token');
        $this->assertStringStartsWith(MobileToken::query()->firstOrFail()->id.'|', $token);
        $this->assertNotSame($token, MobileToken::query()->firstOrFail()->token_hash);

        $this->getJson('/api/v1/auth/me', ['Authorization' => "Bearer {$token}"])
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.church.name', 'GGP Elim');
    }

    public function test_wrong_password_and_pending_accounts_are_refused(): void
    {
        $this->user(attributes: ['email' => 'a@example.com', 'password' => 'rahasia-123']);
        $this->user(attributes: ['email' => 'b@example.com', 'password' => 'rahasia-123', 'status' => 'pending']);

        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'salah'])->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->postJson('/api/v1/auth/login', ['email' => 'b@example.com', 'password' => 'rahasia-123'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Pendaftaran Anda masih menunggu persetujuan Admin. Kami akan mengabari lewat email.');
    }

    public function test_guessing_stays_limited_while_one_address_serves_many(): void
    {
        // One account from one address: five tries.
        foreach (range(1, 5) as $try) {
            $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'salah'])->assertUnprocessable();
        }
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'salah'])->assertTooManyRequests();
        $this->postJson('/api/v1/auth/login', ['email' => 'b@example.com', 'password' => 'salah'])->assertUnprocessable();

        // One two-factor sign-in: five codes, also with the right account.
        $one = ['challenge' => str_repeat('a', 64), 'code' => '000000'];
        foreach (range(1, 5) as $try) {
            $this->postJson('/api/v1/auth/two-factor', $one)->assertUnprocessable();
        }
        $this->postJson('/api/v1/auth/two-factor', $one)->assertTooManyRequests();
        $this->postJson('/api/v1/auth/two-factor', ['challenge' => str_repeat('b', 64), 'code' => '000000'])->assertUnprocessable();
    }

    public function test_visit_counts_do_not_use_up_the_pages(): void
    {
        config(['modules.mobile.rate_limit.guests_per_minute' => 2]);
        app()->register(MobileServiceProvider::class, force: true);

        foreach (range(1, 4) as $page) {
            $this->postJson('/api/v1/kunjungan', ['event' => 'view', 'path' => '/'])->assertSuccessful();
        }

        $this->getJson('/api/v1/config')->assertOk();
        $this->getJson('/api/v1/config')->assertOk();
        $this->getJson('/api/v1/config')->assertTooManyRequests();
    }

    public function test_requests_without_a_valid_token_are_unauthorized(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->getJson('/api/v1/auth/me', ['Authorization' => 'Bearer 1|nope'])->assertUnauthorized();
    }

    public function test_email_code_login(): void
    {
        Notification::fake();
        $user = $this->user(attributes: ['email' => 'kode@example.com', 'email_verified_at' => null]);

        $this->postJson('/api/v1/auth/otp', ['email' => 'kode@example.com'])->assertOk()->assertJsonPath('minutes', 10);
        $this->postJson('/api/v1/auth/otp', ['email' => 'tidakada@example.com'])->assertUnprocessable();

        $code = null;
        Notification::assertSentTo($user, LoginCode::class, function (LoginCode $notification) use (&$code) {
            $code = $notification->code;

            return true;
        });

        $this->postJson('/api/v1/auth/otp/verify', ['email' => 'kode@example.com', 'code' => '000000'.($code === '000000' ? '1' : '')])->assertUnprocessable();
        $this->postJson('/api/v1/auth/otp/verify', ['email' => 'kode@example.com', 'code' => $code])
            ->assertOk()
            ->assertJsonStructure(['token', 'user']);

        $this->assertNotNull($user->refresh()->email_verified_at);
    }

    public function test_two_factor_accounts_must_pass_the_challenge(): void
    {
        $user = $this->user(attributes: ['email' => '2fa@example.com', 'password' => 'rahasia-123']);
        $secret = app(TwoFactorAuthenticationProvider::class)->generateSecretKey();
        $user->forceFill([
            'two_factor_secret' => Fortify::currentEncrypter()->encrypt($secret),
            'two_factor_recovery_codes' => Fortify::currentEncrypter()->encrypt(json_encode(['pemulihan-1'])),
            'two_factor_confirmed_at' => now(),
        ])->save();

        $challenge = $this->postJson('/api/v1/auth/login', ['email' => '2fa@example.com', 'password' => 'rahasia-123'])
            ->assertOk()
            ->assertJsonPath('two_factor', true)
            ->assertJsonMissingPath('token')
            ->json('challenge');

        $this->postJson('/api/v1/auth/two-factor', ['challenge' => $challenge, 'code' => '000000'])->assertUnprocessable();
        $this->postJson('/api/v1/auth/two-factor', ['challenge' => $challenge, 'recovery_code' => 'pemulihan-1'])
            ->assertOk()
            ->assertJsonStructure(['token']);

        // The challenge is used up.
        $this->postJson('/api/v1/auth/two-factor', ['challenge' => $challenge, 'recovery_code' => 'pemulihan-1'])->assertUnprocessable();
        $this->postJson('/api/v1/auth/two-factor', ['challenge' => Str::random(64), 'code' => '123456'])->assertUnprocessable();
    }

    public function test_deactivated_accounts_lose_their_token(): void
    {
        $user = $this->user();
        $headers = $this->tokenFor($user);

        $user->forceFill(['status' => 'inactive'])->save();

        $this->getJson('/api/v1/auth/me', $headers)->assertUnauthorized();
        $this->assertSame(0, MobileToken::query()->count());
    }

    public function test_staff_tokens_expire_after_the_idle_limit_but_member_tokens_do_not(): void
    {
        config(['modules.core.staff_idle_minutes' => 30]);
        $admin = $this->tokenFor($this->user(Role::Admin));
        $member = $this->tokenFor($this->user());

        $this->travel(31)->minutes();

        $this->getJson('/api/v1/auth/me', $admin)->assertUnauthorized();
        $this->getJson('/api/v1/auth/me', $member)->assertOk();
    }

    public function test_logout_revokes_the_token(): void
    {
        $headers = $this->tokenFor($this->user());

        $this->postJson('/api/v1/auth/logout', [], $headers)->assertOk();
        $this->assertSame(0, MobileToken::query()->count());
    }

    public function test_registration_waits_for_admin(): void
    {
        Notification::fake();

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Jemaat Baru',
            'email' => 'baru@example.com',
            'church_id' => $this->elim->id,
        ])->assertCreated();

        $this->assertDatabaseHas('users', ['email' => 'baru@example.com', 'status' => 'pending']);
        $this->postJson('/api/v1/auth/register', ['name' => 'X', 'email' => 'baru@example.com', 'church_id' => $this->elim->id])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_only_the_newest_devices_stay_signed_in(): void
    {
        config(['modules.mobile.tokens.max_per_user' => 2]);
        $user = $this->user();

        foreach (range(1, 3) as $i) {
            $this->tokenFor($user);
        }

        $this->assertSame(2, MobileToken::query()->count());
    }

    public function test_odd_input_is_refused_cleanly_not_a_server_error(): void
    {
        foreach (['/api/v1/auth/login', '/api/v1/auth/two-factor', '/api/v1/auth/otp'] as $url) {
            $this->postJson($url, ['email' => ['x'], 'password' => ['y'], 'challenge' => ['z']])->assertStatus(422);
        }
        $this->postJson('/api/v1/auth/otp', ['email' => ['a@b.test']])->assertStatus(422);
    }
}
