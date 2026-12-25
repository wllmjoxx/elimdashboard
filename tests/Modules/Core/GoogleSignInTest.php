<?php

namespace Tests\Modules\Core;

use App\Models\User;
use App\Modules\Core\Support\GoogleSignIn;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GoogleSignInTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['modules.core.google.client_id' => 'gereja', 'modules.core.google.client_secret' => 'rahasia']);
    }

    public function test_without_keys_there_is_no_button_and_no_page(): void
    {
        config(['modules.core.google.client_secret' => null]);
        $this->get(route('login'))->assertInertia(fn (Assert $page) => $page->where('googleSignIn', false));
        $this->get(route('core.google.redirect'))->assertNotFound();
        $this->get(route('core.google.callback'))->assertNotFound();
        $this->getJson('/api/v1/config')->assertJsonPath('googleSignIn', false);
    }

    public function test_a_registered_member_signs_in_and_stays_linked_when_the_email_changes(): void
    {
        $user = User::factory()->create(['email' => 'maria@gmail.com', 'email_verified_at' => null]);

        $this->google(['email' => 'Maria@gmail.com'])->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($user);
        $this->assertNotNull($user->refresh()->email_verified_at);
        $this->assertArrayNotHasKey('google_id', $user->toArray());
        auth()->logout();

        $user->forceFill(['email' => 'baru@gmail.com'])->save();
        $this->google(['email' => 'maria@gmail.com'])->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($user);
        auth()->logout();

        // Another Google account cannot take over a linked one by its email.
        $this->google(['sub' => '999', 'email' => 'baru@gmail.com'])->assertRedirect(route('register'));
        $this->assertGuest();
    }

    public function test_who_is_not_registered_or_not_active_does_not_get_in(): void
    {
        $this->google(['email' => 'tamu@gmail.com', 'name' => 'Tamu Baru'])->assertRedirect(route('register'));
        $this->get(route('register'))->assertInertia(fn (Assert $page) => $page->where('prefill', ['name' => 'Tamu Baru', 'email' => 'tamu@gmail.com']));

        foreach (['pending', 'rejected', 'inactive'] as $status) {
            $user = User::factory()->create(['email' => "{$status}@gmail.com"]);
            $user->forceFill(['status' => $status])->save();
            $this->google(['sub' => $status, 'email' => $user->email])->assertRedirect(route('login'));
            $this->assertGuest();
        }
    }

    public function test_only_addresses_google_vouches_for_count(): void
    {
        User::factory()->create(['email' => 'budi@kantor.test']);

        $this->google(['email' => 'budi@kantor.test'])->assertRedirect(route('register'));
        $this->google(['email' => 'budi@kantor.test', 'email_verified' => false, 'hd' => 'kantor.test'])->assertRedirect(route('register'));
        $this->assertGuest();
        $this->google(['email' => 'budi@kantor.test', 'hd' => 'kantor.test'])->assertRedirect(route('dashboard'));
    }

    public function test_forged_or_reused_answers_are_refused(): void
    {
        User::factory()->create(['email' => 'maria@gmail.com']);

        // No start, wrong state, and tokens meant for someone else.
        $this->get(route('core.google.callback', ['state' => 'x', 'code' => 'y']))->assertRedirect(route('login'));
        $this->get(route('core.google.redirect'));
        $this->get(route('core.google.callback', ['state' => 'palsu', 'code' => 'y']))->assertRedirect(route('login'));

        foreach ([['aud' => 'lain'], ['iss' => 'https://jahat.test'], ['exp' => 1], ['nonce' => 'lain']] as $claims) {
            $this->google($claims)->assertRedirect(route('login'));
        }

        $this->assertGuest();
    }

    public function test_two_factor_still_follows(): void
    {
        $user = User::factory()->create(['email' => 'maria@gmail.com']);
        $user->forceFill(['two_factor_secret' => encrypt('x'), 'two_factor_confirmed_at' => now()])->save();

        $this->google()->assertRedirect(route('two-factor.login'));
        $this->assertGuest();
    }

    public function test_the_app_gets_a_one_time_code_that_needs_its_secret(): void
    {
        $user = User::factory()->create(['email' => 'maria@gmail.com']);
        $verifier = str_repeat('ab', 32);
        $code = function () use ($verifier): string {
            $to = $this->google([], GoogleSignIn::challenge($verifier))->headers->get('Location');
            $this->assertStringStartsWith('ggpelim://masuk?google=', $to);
            // The phone's browser itself is not signed in.
            $this->assertGuest();

            return substr($to, strlen('ggpelim://masuk?google='));
        };

        $stolen = $code();
        $this->postJson('/api/v1/auth/google', ['code' => $stolen, 'verifier' => str_repeat('cd', 32)])->assertUnprocessable();
        $this->postJson('/api/v1/auth/google', ['code' => $stolen, 'verifier' => $verifier])->assertUnprocessable();

        $good = $code();
        $this->postJson('/api/v1/auth/google', ['code' => $good, 'verifier' => $verifier])->assertOk()->assertJsonPath('user.id', $user->id)->assertJsonStructure(['token']);
        $this->postJson('/api/v1/auth/google', ['code' => $good, 'verifier' => $verifier])->assertUnprocessable();

        $late = $code();
        $this->travel(3)->minutes();
        $this->postJson('/api/v1/auth/google', ['code' => $late, 'verifier' => $verifier])->assertUnprocessable();

        $this->get(route('core.google.redirect', ['app' => 'pendek']))->assertSessionHasErrors('app');
        $this->google(['sub' => '2', 'email' => 'tamu@gmail.com'], GoogleSignIn::challenge($verifier))->assertRedirect('ggpelim://masuk?gagal=unknown');
    }

    /** One whole round trip, with Google's side played here. */
    private function google(array $claims = [], ?string $app = null)
    {
        $to = $this->get(route('core.google.redirect', array_filter(['app' => $app])))->headers->get('Location');
        parse_str((string) parse_url($to, PHP_URL_QUERY), $query);
        $this->assertSame('accounts.google.com', parse_url($to, PHP_URL_HOST));

        $body = base64_encode(json_encode([
            'iss' => 'https://accounts.google.com', 'aud' => 'gereja', 'sub' => '123', 'exp' => now()->addHour()->getTimestamp(),
            'nonce' => $query['nonce'], 'email' => 'maria@gmail.com', 'email_verified' => true, 'name' => 'Maria', ...$claims,
        ]));
        Http::swap(new Factory);
        Http::fake(['oauth2.googleapis.com/token' => Http::response(['id_token' => 'a.'.rtrim(strtr($body, '+/', '-_'), '=').'.b'])]);

        return $this->get(route('core.google.callback', ['state' => $query['state'], 'code' => 'kode']));
    }
}
