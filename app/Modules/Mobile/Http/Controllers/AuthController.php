<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Announcements\Models\Announcement;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Support\GoogleSignIn;
use App\Modules\Core\Support\LoginCodes;
use App\Modules\Devotionals\Models\Devotional;
use App\Modules\Events\Models\Event;
use App\Modules\Gallery\Models\Album;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Http\Requests\RegisterMemberRequest;
use App\Modules\Members\Models\Member;
use App\Modules\Members\Notifications\RegistrationReceived;
use App\Modules\Mobile\Models\MobileDevice;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Prayer\Models\PrayerRequest;
use App\Modules\Testimonies\Models\Testimony;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Fortify;

/**
 * Signing in from the app. Same rules as the web: only active accounts,
 * email codes from Core (PRD 4.4), and two-factor for accounts that have it.
 * A successful sign-in returns a bearer token.
 */
class AuthController extends Controller
{
    private const CHALLENGE_MINUTES = 5;

    public function __construct(private readonly MobileTokens $tokens) {}

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        $user = User::query()->where('email', Str::lower(trim($data['email'])))->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            event(new Failed('mobile', $user, ['email' => $data['email']]));

            throw ValidationException::withMessages(['email' => 'Email atau password salah.']);
        }

        $status = MemberStatus::tryFrom((string) $user->getAttribute('status')) ?? MemberStatus::Active;

        if ($status !== MemberStatus::Active) {
            throw ValidationException::withMessages(['email' => $status->loginMessage()]);
        }

        if ($user->email_verified_at === null) {
            throw ValidationException::withMessages(['email' => 'Email Anda belum terverifikasi. Masuk dengan kode email untuk memverifikasinya.']);
        }

        return $this->signIn($user, $data['device_name'] ?? null);
    }

    public function sendCode(Request $request, LoginCodes $codes): JsonResponse
    {
        $email = $request->validate(['email' => ['required', 'string', 'email', 'max:255']])['email'];

        $error = match ($codes->send($email)) {
            'unknown' => 'Email ini belum terdaftar. Silakan daftar terlebih dahulu.',
            'pending' => 'Pendaftaran Anda masih menunggu persetujuan Admin. Kami akan mengabari lewat email.',
            'inactive' => 'Akun ini tidak aktif. Hubungi sekretariat GGP Elim.',
            default => null,
        };

        if ($error !== null) {
            throw ValidationException::withMessages(['email' => $error]);
        }

        return response()->json([
            'message' => 'Kode masuk sudah dikirim ke email Anda. Periksa juga folder spam.',
            'minutes' => (int) config('modules.core.otp.minutes'),
        ]);
    }

    public function verifyCode(Request $request, LoginCodes $codes): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'code' => ['required', 'string', 'regex:/^\s*\d{3}\s?\d{3}\s*$/'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ], ['code.regex' => 'Kode terdiri dari 6 angka.'], ['code' => 'kode']);

        $user = $codes->verify($data['email'], $data['code']);

        if (! $user) {
            throw ValidationException::withMessages(['code' => 'Kode salah, sudah dipakai, atau sudah kedaluwarsa. Minta kode baru bila perlu.']);
        }

        if ($user->email_verified_at === null) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        return $this->signIn($user, $data['device_name'] ?? null);
    }

    /**
     * Trades the one-time code from "Masuk dengan Google" for a token.
     */
    public function google(Request $request, GoogleSignIn $google): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'size:64'],
            'verifier' => ['required', 'string', 'min:43', 'max:128'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);
        $user = $google->redeem($data['code'], $data['verifier']);

        if (! $user) {
            throw ValidationException::withMessages(['google' => 'Masuk dengan Google sudah kedaluwarsa. Silakan coba lagi.']);
        }

        return $this->signIn($user, $data['device_name'] ?? null);
    }

    public function twoFactor(Request $request, TwoFactorAuthenticationProvider $provider): JsonResponse
    {
        $data = $request->validate([
            'challenge' => ['required', 'string', 'size:64'],
            'code' => ['nullable', 'string', 'max:20'],
            'recovery_code' => ['nullable', 'string', 'max:50'],
        ]);

        $key = 'mobile-2fa:'.hash('sha256', $data['challenge']);
        $pending = Cache::get($key);
        $user = is_array($pending) ? User::query()->find($pending['user_id']) : null;

        if (! $user || ! $user->two_factor_secret) {
            throw ValidationException::withMessages(['code' => 'Sesi masuk sudah berakhir. Silakan masuk kembali.']);
        }

        $valid = false;

        if (filled($data['code'] ?? null)) {
            $valid = $provider->verify(Fortify::currentEncrypter()->decrypt($user->two_factor_secret), preg_replace('/\s/', '', $data['code']));
        } elseif (filled($data['recovery_code'] ?? null)) {
            $recovery = collect($user->recoveryCodes())->first(fn (string $code) => hash_equals($code, trim($data['recovery_code'])));

            if ($recovery) {
                $user->replaceRecoveryCode($recovery);
                $valid = true;
            }
        }

        if (! $valid) {
            event(new Failed('mobile', $user, ['reason' => 'Kode autentikasi salah']));

            throw ValidationException::withMessages(['code' => 'Kode autentikasi tidak valid.']);
        }

        Cache::forget($key);

        return $this->issue($user, $pending['device_name'] ?? null);
    }

    public function register(RegisterMemberRequest $request): JsonResponse
    {
        $member = new Member;
        $member->forceFill([
            ...$request->safe()->only(['name', 'email', 'phone', 'church_id']),
            'status' => MemberStatus::Pending,
            'password' => Str::random(64),
        ])->save();

        $member->notify(new RegistrationReceived);

        return response()->json([
            'message' => 'Pendaftaran Anda sudah kami terima. Kami akan mengabari lewat email setelah Admin meninjaunya.',
        ], 201);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->present($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $this->tokens->find($request);

        // The phone keeps receiving branch news, but no personal messages.
        if (filled($pushToken = $request->input('push_token'))) {
            MobileDevice::query()->where('push_token', $pushToken)->where('user_id', $request->user()->id)->update(['user_id' => null]);
        }

        $token?->delete();
        event(new Logout('mobile', $request->user()));

        return response()->json(['message' => 'Anda sudah keluar.']);
    }

    /**
     * Two-factor accounts get a short-lived challenge first.
     */
    private function signIn(User $user, ?string $deviceName): JsonResponse
    {
        if ($user->two_factor_secret && $user->two_factor_confirmed_at) {
            $challenge = Str::random(64);
            Cache::put('mobile-2fa:'.hash('sha256', $challenge), ['user_id' => $user->id, 'device_name' => $deviceName], now()->addMinutes(self::CHALLENGE_MINUTES));

            return response()->json(['two_factor' => true, 'challenge' => $challenge]);
        }

        return $this->issue($user, $deviceName);
    }

    private function issue(User $user, ?string $deviceName): JsonResponse
    {
        $issued = $this->tokens->issue($user, $deviceName ?? 'Aplikasi');
        event(new Login('mobile', $user, false));

        return response()->json([
            'two_factor' => false,
            'token' => $issued['token'],
            'user' => $this->present($user),
        ]);
    }

    /**
     * The account as the app needs it: who, which branch, and which staff
     * screens to show.
     *
     * @return array<string, mixed>
     */
    private function present(User $user): array
    {
        $user->loadMissing('church:id,name');
        $roles = $user->getRoleNames();

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'church' => $user->church ? ['id' => $user->church->id, 'name' => $user->church->name] : null,
            'roles' => $roles->map(fn (string $role) => ['name' => $role, 'label' => Role::tryFrom($role)?->label() ?? $role])->values(),
            'isStaff' => $this->tokens->isStaff($user),
            'can' => [
                'viewPrayers' => $user->can('prayer.view'),
                'markPrayers' => $user->can('prayer.mark'),
                'approveMembers' => $user->can('members.approve'),
                // "Kelola" menu: the same policies as the admin pages.
                'manageDevotionals' => $this->allows($user, 'viewAny', Devotional::class),
                'manageEvents' => $this->allows($user, 'viewAny', Event::class),
                'manageAnnouncements' => $this->allows($user, 'viewAny', Announcement::class),
                'moderateTestimonies' => $this->allows($user, 'viewAny', Testimony::class),
                'manageGallery' => $this->allows($user, 'viewAny', Album::class),
                'manageMembers' => $this->allows($user, 'viewAny', Member::class),
                'managePrayers' => $this->allows($user, 'viewAny', PrayerRequest::class),
                'manageTeams' => $user->can('teams.manage'),
                'manageSites' => $user->can('attendance.manage'),
                'viewCore' => $user->can('core.view'),
                'manageLanding' => $user->can('landing.manage'),
            ],
        ];
    }

    /**
     * A policy check that stays false when the module is not installed.
     */
    private function allows(User $user, string $ability, string $model): bool
    {
        return class_exists($model) && $user->can($ability, $model);
    }
}
