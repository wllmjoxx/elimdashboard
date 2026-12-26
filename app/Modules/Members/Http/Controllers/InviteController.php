<?php

namespace App\Modules\Members\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\Church;
use App\Modules\Core\Support\CurrentChurch;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Members\Notifications\AccountInvitation;
use App\Modules\Members\Support\EmailCheck;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * For people who find signing up hard: Admin fills in their details, they
 * only open the email and choose a password. Whoever may approve
 * registrations may invite, in their own branch.
 */
class InviteController extends Controller
{
    private const RESEND_SECONDS = 300;

    /**
     * While the form is filled in: is this address right?
     */
    public function check(Request $request, EmailCheck $emails): JsonResponse
    {
        $this->allowed($request);
        $email = mb_strtolower(trim($request->validate(['email' => ['required', 'string', 'email', 'max:255']])['email']));

        return response()->json(User::query()->where('email', $email)->exists()
            ? ['state' => EmailCheck::MISSING, 'message' => 'Email ini sudah terdaftar.']
            : $emails->check($email));
    }

    public function store(Request $request, CurrentChurch $current, EmailCheck $emails): RedirectResponse
    {
        $this->allowed($request);
        $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique(User::class)],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9 ()-]{8,30}$/'],
            'church_id' => ['nullable', 'integer', Rule::exists('churches', 'id')->where('is_active', true)],
        ], [
            'email.unique' => 'Email ini sudah terdaftar.',
            'phone.regex' => 'Nomor HP hanya boleh berisi angka, spasi, tanda +, -, dan kurung.',
        ], ['name' => 'nama lengkap', 'phone' => 'nomor HP', 'church_id' => 'cabang']);

        $found = $emails->check($data['email']);

        if ($found['state'] === EmailCheck::MISSING) {
            throw ValidationException::withMessages(['email' => $found['message']]);
        }

        $member = DB::transaction(function () use ($data, $request, $current) {
            $member = new Member;
            $member->forceFill([
                'name' => trim($data['name']),
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'church_id' => $current->restricts() ? $current->id() : ($data['church_id'] ?? Church::default()?->id),
                'status' => MemberStatus::Active,
                'approved_by' => $request->user()->id,
                'approved_at' => now(),
                // Unusable until the person chooses one from the email.
                'password' => Str::random(64),
            ])->save();
            $member->syncRoles([Role::Member->value]);

            return $member;
        });

        AuditLog::record('members.invited', $member);
        $sent = $this->send($member, $request->user());

        return to_route('members.index', ['status' => MemberStatus::Active->value])->with('status', $sent
            ? "Undangan dikirim ke {$member->email}."
            : "Akun {$member->name} dibuat, tetapi emailnya gagal dikirim. Coba Kirim ulang undangan.");
    }

    public function resend(Request $request, Member $member): RedirectResponse
    {
        $this->allowed($request);
        Gate::authorize('review', $member);

        if ($member->status !== MemberStatus::Active || $member->email_verified_at !== null) {
            throw ValidationException::withMessages(['member' => 'Orang ini sudah pernah masuk; undangan tidak perlu dikirim ulang.']);
        }

        if (RateLimiter::tooManyAttempts($this->key($member), 1)) {
            $minutes = (int) ceil(RateLimiter::availableIn($this->key($member)) / 60);

            throw ValidationException::withMessages(['member' => "Undangan baru saja dikirim. Coba lagi dalam {$minutes} menit."]);
        }

        AuditLog::record('members.invite_resent', $member);
        if (! $this->send($member, $request->user())) {
            throw ValidationException::withMessages(['member' => 'Email gagal dikirim. Periksa pengaturan email di server, lalu coba lagi.']);
        }

        return back()->with('status', "Undangan dikirim ulang ke {$member->email}.");
    }

    /**
     * At once, not through the queue: Admin should know now whether the
     * email left, and a server without a queue cron would never send it.
     */
    private function send(Member $member, User $by): bool
    {
        try {
            $member->notifyNow(new AccountInvitation($by->name));
        } catch (Throwable $error) {
            report($error);

            return false;
        }

        RateLimiter::hit($this->key($member), self::RESEND_SECONDS);

        return true;
    }

    private function key(Member $member): string
    {
        return "member-invite:{$member->id}";
    }

    private function allowed(Request $request): void
    {
        abort_unless($request->user()->can('members.approve'), 403, 'Anda tidak memiliki akses untuk mengundang jemaat.');
    }
}
