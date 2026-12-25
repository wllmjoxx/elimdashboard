<?php

namespace Tests\Modules\Core;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class RateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_reset_emails_are_limited_per_email_and_per_address(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        for ($i = 0; $i < 3; $i++) {
            $this->post('/forgot-password', ['email' => $user->email])->assertRedirect();
        }

        $this->post('/forgot-password', ['email' => $user->email])->assertTooManyRequests();
        Notification::assertSentToTimes($user, ResetPassword::class, 1);

        for ($i = 0; $i < 7; $i++) {
            $this->post('/forgot-password', ['email' => "orang{$i}@example.com"])->assertRedirect();
        }

        $this->post('/forgot-password', ['email' => 'lain@example.com'])->assertTooManyRequests();
    }

    public function test_trying_reset_links_is_limited(): void
    {
        for ($i = 0; $i < 6; $i++) {
            $this->post('/reset-password', ['email' => 'a@example.com', 'token' => "t{$i}", 'password' => 'x', 'password_confirmation' => 'x'])->assertRedirect();
        }

        $this->post('/reset-password', ['email' => 'a@example.com', 'token' => 't'])->assertTooManyRequests();
    }

    public function test_one_account_cannot_be_guessed_from_many_addresses(): void
    {
        $user = User::factory()->create();

        for ($i = 0; $i < 30; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.1.0.{$i}"]);
            $this->post('/login', ['email' => $user->email, 'password' => 'salah'])->assertRedirect();
            $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'salah'])->assertUnprocessable();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.2.0.1'])->post('/login', ['email' => $user->email, 'password' => 'password'])->assertTooManyRequests();
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'password'])->assertTooManyRequests();
        $this->post('/login', ['email' => ['a' => 'x'], 'password' => 'x'])->assertRedirect();
    }

    public function test_each_page_counts_by_itself(): void
    {
        $this->actingAs(User::factory()->create());

        for ($i = 0; $i < 20; $i++) {
            $this->getJson('/notifikasi')->assertOk();
        }

        $this->put('/settings/password', [])->assertRedirect();

        for ($i = 0; $i < 5; $i++) {
            $this->put('/settings/password', []);
        }

        $this->put('/settings/password', [])->assertTooManyRequests();
    }
}
