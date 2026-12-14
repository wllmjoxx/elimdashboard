<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Notifications\AddedToTeam;
use App\Modules\Teams\Notifications\TeamInvitation;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * Adding people to a team by email. check() tells the Ketua, per email,
 * whether it can be added and what happens; add() does it.
 */
class TeamInvites
{
    public const READY = 'ready';

    public const PENDING = 'pending';

    public const UNREGISTERED = 'unregistered';

    public const ALREADY = 'already';

    public const BLOCKED = 'blocked';

    public const INVALID = 'invalid';

    public function __construct(private readonly TeamAccess $access) {}

    /**
     * Splits pasted text (commas, spaces, new lines) into unique emails.
     *
     * @param  string|list<string>  $input
     * @return list<string>
     */
    public function parse(string|array $input): array
    {
        $parts = is_array($input) ? $input : preg_split('/[\s,;]+/', $input);

        return array_values(array_unique(array_filter(array_map(
            fn ($email) => mb_strtolower(trim((string) $email)),
            $parts ?: [],
        ))));
    }

    /**
     * @param  list<string>  $emails
     * @return list<array{email: string, status: string, name: string|null, message: string, canAdd: bool, warning: bool}>
     */
    public function check(Team $team, array $emails): array
    {
        $max = (int) config('modules.teams.max_emails_per_batch', 50);

        if (count($emails) > $max) {
            throw ValidationException::withMessages(['emails' => "Maksimal {$max} email sekali tambah."]);
        }

        $users = Member::query()->whereIn('email', $emails)->get()->keyBy(fn (Member $member) => mb_strtolower($member->email));
        $existing = $team->members()->whereIn('email', $emails)->get()->keyBy('email');

        return array_map(function (string $email) use ($team, $users, $existing) {
            $user = $users->get($email);
            $row = $existing->get($email);
            [$status, $message] = $this->classify($team, $email, $user, $row);

            return [
                'email' => $email,
                'status' => $status,
                'name' => $user?->name,
                'message' => $message,
                'canAdd' => in_array($status, [self::READY, self::PENDING, self::UNREGISTERED], true),
                'warning' => $status !== self::READY,
            ];
        }, $emails);
    }

    /**
     * Adds every email that can be added; returns the check results so the
     * screen can say what happened to each.
     *
     * @param  list<string>  $emails
     * @return list<array{email: string, status: string, name: string|null, message: string, canAdd: bool, warning: bool}>
     */
    public function add(Team $team, array $emails, TeamLevel $level, ?int $roleId, User $by): array
    {
        if (! $this->access->canAssign($by, $team, $level)) {
            throw ValidationException::withMessages(['level' => "Anda tidak dapat menambahkan {$level->label()}."]);
        }

        $results = $this->check($team, $emails);

        foreach ($results as $result) {
            if (! $result['canAdd']) {
                continue;
            }

            $user = Member::query()->where('email', $result['email'])->first();
            $active = $result['status'] === self::READY;

            $member = $team->members()->firstOrNew(['email' => $result['email']]);
            $member->forceFill([
                'user_id' => $user?->id,
                'level' => $level,
                'team_role_id' => $roleId,
                'status' => $active ? TeamMemberStatus::Active : TeamMemberStatus::Invited,
                'joined_at' => $member->joined_at ?? ($active ? today() : null),
                'invited_by' => $by->id,
                'left_at' => null,
            ])->save();

            if ($user === null) {
                Notification::route('mail', $result['email'])->notify(new TeamInvitation($team, $by->name, $member));
                self::markSent($member);
            } else {
                $user->notify(new AddedToTeam($team, $level, $by->name));
            }

            AuditLog::record('teams.member.added', $member, ['level' => $level->value, 'status' => $result['status']]);
        }

        $this->access->flush();

        return $results;
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function classify(Team $team, string $email, ?Member $user, ?TeamMember $row): array
    {
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return [self::INVALID, 'Format email tidak valid.'];
        }

        if ($row !== null && $row->status !== TeamMemberStatus::Left) {
            return [self::ALREADY, $row->status === TeamMemberStatus::Invited
                ? 'Sudah diundang ke tim ini, menunggu akunnya aktif.'
                : 'Sudah menjadi anggota tim ini.'];
        }

        if ($user === null) {
            return [self::UNREGISTERED, 'Email belum terdaftar di sistem. Undangan untuk mendaftar akan dikirim.'];
        }

        if ($team->church_id !== null && $user->church_id !== null && $user->church_id !== $team->church_id) {
            return [self::BLOCKED, 'Akun ini terdaftar di cabang lain.'];
        }

        return match ($user->status ?? MemberStatus::Active) {
            MemberStatus::Active => [self::READY, 'Terdaftar dan aktif. Siap ditambahkan.'],
            MemberStatus::Pending => [self::PENDING, 'Akun masih menunggu persetujuan Admin. Akan aktif di tim setelah disetujui.'],
            default => [self::BLOCKED, 'Akun ditolak atau nonaktif, tidak dapat ditambahkan.'],
        };
    }

    /**
     * Minutes until the invitation to this person may be sent again (0: now).
     */
    public static function resendIn(TeamMember $member): int
    {
        return (int) ceil(RateLimiter::availableIn(self::resendKey($member)) / 60);
    }

    public static function markSent(TeamMember $member): void
    {
        RateLimiter::hit(self::resendKey($member), (int) config('modules.teams.invite_resend_minutes') * 60);
    }

    public static function canResend(TeamMember $member): bool
    {
        return ! RateLimiter::tooManyAttempts(self::resendKey($member), 1);
    }

    private static function resendKey(TeamMember $member): string
    {
        return 'team-invite:'.$member->getKey();
    }
}
