<?php

namespace App\Modules\Presenter\Support;

use App\Modules\Presenter\Enums\CustomerState;
use App\Modules\Presenter\Models\BranchLicense;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Models\Plan;
use App\Modules\Presenter\Models\Setting;
use Carbon\CarbonImmutable;
use RuntimeException;

/**
 * Signed licenses for the desktop app: base64url(JSON) + "." + Ed25519
 * signature. The app only holds the public key, so it can check a license
 * but nobody can make one from the app. This class is the only place that
 * touches the private key.
 */
class LicenseTokens
{
    public function ready(): bool
    {
        return $this->seed() !== null;
    }

    /**
     * A license for this PC, or null when it is locked.
     */
    public function forCustomer(Customer $customer): ?string
    {
        if ($customer->state() === CustomerState::Locked) {
            return null;
        }

        return $this->sign([
            'kind' => $customer->state() === CustomerState::Active ? 'subscription' : 'trial',
            'id' => $customer->code,
            'name' => $customer->name,
            'hardware_id' => $customer->hardware_id,
            'features' => ['bible' => Plan::for($customer->planKey())->bible],
        ], $customer->accessEndsAt());
    }

    public function forBranch(BranchLicense $license): ?string
    {
        if (! $license->isActive()) {
            return null;
        }

        return $this->sign([
            'kind' => 'branch',
            'id' => "branch-{$license->id}",
            'name' => $license->church->name,
            'hardware_id' => $license->hardware_id,
            'features' => ['bible' => true],
        ], $license->expires_at);
    }

    public function publicKey(): string
    {
        return base64_encode(sodium_crypto_sign_publickey($this->keypair()));
    }

    /**
     * @param  array<string, mixed>  $claims
     */
    private function sign(array $claims, ?CarbonImmutable $endsAt): string
    {
        // Without internet the app keeps working until valid_until.
        $offline = now()->addDays(Setting::number('offline_days'));
        $validUntil = $endsAt !== null && $endsAt->lt($offline) ? $endsAt : $offline;

        $body = $this->encode((string) json_encode([
            'v' => 1,
            ...$claims,
            'issued_at' => now()->toIso8601ZuluString(),
            'ends_at' => $endsAt?->toIso8601ZuluString(),
            'valid_until' => $validUntil->toIso8601ZuluString(),
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));

        return $body.'.'.$this->encode(sodium_crypto_sign_detached($body, sodium_crypto_sign_secretkey($this->keypair())));
    }

    private function keypair(): string
    {
        return sodium_crypto_sign_seed_keypair($this->seed() ?? throw new RuntimeException('PRESENTER_SIGNING_KEY is not set.'));
    }

    private function seed(): ?string
    {
        $seed = base64_decode((string) config('modules.presenter.signing_key'), true);

        return is_string($seed) && strlen($seed) === SODIUM_CRYPTO_SIGN_SEEDBYTES ? $seed : null;
    }

    private function encode(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
