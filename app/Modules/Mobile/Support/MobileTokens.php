<?php

namespace App\Modules\Mobile\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Mobile\Models\MobileToken;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Issues and checks the app's bearer tokens. Member tokens slide forward
 * while used; staff tokens die after the idle limit (PRD 4.13); only active
 * accounts pass (PRD 4.4).
 */
class MobileTokens
{
    /**
     * @return array{token: string, model: MobileToken}
     */
    public function issue(User $user, string $name): array
    {
        $secret = Str::random(48);

        $model = MobileToken::query()->create([
            'user_id' => $user->id,
            'name' => Str::limit(trim($name) ?: 'Aplikasi', 100, ''),
            'token_hash' => hash('sha256', $secret),
            'last_used_at' => now(),
            'expires_at' => now()->addDays((int) config('modules.mobile.tokens.member_days')),
        ]);

        // Keep the newest devices only.
        $keep = (int) config('modules.mobile.tokens.max_per_user');
        MobileToken::query()->where('user_id', $user->id)
            ->orderByDesc('id')->skip($keep)->take(PHP_INT_MAX)->pluck('id')
            ->whenNotEmpty(fn ($ids) => MobileToken::query()->whereKey($ids)->delete());

        return ['token' => $model->id.'|'.$secret, 'model' => $model];
    }

    /**
     * The token behind the request's bearer header, or null.
     */
    public function find(Request $request): ?MobileToken
    {
        if ($request->attributes->has('mobile_token')) {
            return $request->attributes->get('mobile_token');
        }

        $token = null;
        $bearer = (string) $request->bearerToken();

        if (str_contains($bearer, '|')) {
            [$id, $secret] = explode('|', $bearer, 2);
            $candidate = ctype_digit($id) ? MobileToken::query()->with('user')->find((int) $id) : null;

            if ($candidate && hash_equals($candidate->token_hash, hash('sha256', $secret))) {
                $token = $candidate;
            }
        }

        $request->attributes->set('mobile_token', $token);

        return $token;
    }

    /**
     * The account a request signs in as. Expired, idle-staff and inactive
     * tokens are removed.
     */
    public function user(Request $request): ?User
    {
        if ($request->attributes->has('mobile_user')) {
            return $request->attributes->get('mobile_user');
        }

        $user = $this->resolve($request);
        $request->attributes->set('mobile_user', $user);

        return $user;
    }

    private function resolve(Request $request): ?User
    {
        $token = $this->find($request);
        $user = $token?->user;

        if (! $token || ! $user) {
            return null;
        }

        if (! $this->usable($token, $user)) {
            $token->delete();
            $request->attributes->set('mobile_token', null);

            return null;
        }

        $this->touch($token, $user);

        return $user;
    }

    public function isStaff(User $user): bool
    {
        return $user->getRoleNames()->contains(fn (string $role) => $role !== Role::Member->value);
    }

    private function usable(MobileToken $token, User $user): bool
    {
        if ($token->expires_at !== null && $token->expires_at->isPast()) {
            return false;
        }

        $status = MemberStatus::tryFrom((string) $user->getAttribute('status')) ?? MemberStatus::Active;

        if ($status !== MemberStatus::Active) {
            return false;
        }

        $idle = $this->staffIdleMinutes();

        return ! ($idle > 0
            && $this->isStaff($user)
            && $token->last_used_at !== null
            && $token->last_used_at->lt(now()->subMinutes($idle)));
    }

    /**
     * Record use at most once a minute, so hundreds of open apps do not
     * write on every request.
     */
    private function touch(MobileToken $token, User $user): void
    {
        // Sent by the app itself, not by someone using it.
        if (request()->hasHeader('X-Background')) {
            return;
        }

        if ($token->last_used_at !== null && $token->last_used_at->gt(now()->subMinute())) {
            return;
        }

        $token->forceFill([
            'last_used_at' => now(),
            'expires_at' => now()->addDays((int) config('modules.mobile.tokens.member_days')),
        ])->saveQuietly();
    }

    private function staffIdleMinutes(): int
    {
        return (int) (config('modules.mobile.tokens.staff_idle_minutes') ?? config('modules.core.staff_idle_minutes'));
    }
}
