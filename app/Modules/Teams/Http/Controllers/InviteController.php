<?php

namespace App\Modules\Teams\Http\Controllers;

use App\Concerns\PasswordValidationRules;
use App\Http\Controllers\Controller;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\Church;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Joining a team from the invitation email. The email is already proven by
 * the signed link and a leader invited the person, so there is no Admin
 * review: name, phone and password, and the account is active in the team.
 */
class InviteController extends Controller
{
    use PasswordValidationRules;

    public static function link(TeamMember $invite): string
    {
        return URL::temporarySignedRoute(
            'teams.invite',
            now()->addDays((int) config('modules.teams.invite_link_days')),
            ['invite' => $invite->getKey()],
        );
    }

    public function create(Request $request, TeamMember $invite): Response|RedirectResponse
    {
        if ($redirect = $this->unusable($invite)) {
            return $redirect;
        }

        $team = $this->team($invite);
        $invite->loadMissing('inviter:id,name');

        return Inertia::render('teams/auth/accept-invite', [
            'email' => $invite->email,
            'team' => $team->name,
            'inviter' => $invite->inviter?->name,
            'level' => $invite->level->label(),
            'action' => $request->fullUrl(),
        ]);
    }

    public function store(Request $request, TeamMember $invite): RedirectResponse
    {
        if ($redirect = $this->unusable($invite)) {
            return $redirect;
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9 ()-]{8,30}$/'],
            'password' => $this->passwordRules(),
        ], [], ['name' => 'nama lengkap', 'phone' => 'nomor HP']);

        $team = $this->team($invite);

        $member = DB::transaction(function () use ($invite, $team, $data) {
            $member = new Member;
            $member->forceFill([
                'name' => $data['name'],
                'email' => $invite->email,
                'phone' => $data['phone'] ?? null,
                'church_id' => $team->church_id ?? Church::default()?->id,
                'status' => MemberStatus::Active,
                'password' => $data['password'],
                'email_verified_at' => now(),
                'approved_by' => $invite->invited_by,
                'approved_at' => now(),
            ])->save();
            $member->syncRoles([Role::Member->value]);

            $invite->forceFill([
                'user_id' => $member->id,
                'status' => TeamMemberStatus::Active,
                'joined_at' => $invite->joined_at ?? today(),
            ])->save();

            return $member;
        });

        AuditLog::record('teams.invite.accepted', $invite);

        Auth::login($member);
        $request->session()->regenerate();

        return to_route('teams.home')->with('status', "Selamat bergabung di {$team->name}!");
    }

    /**
     * The invite's team. A visitor who is not signed in browses as the
     * default branch, but the signed link already proves the invitation, so
     * the team is read whatever its branch.
     */
    private function team(TeamMember $invite): Team
    {
        return Team::query()->withoutGlobalScopes()->findOrFail($invite->team_id);
    }

    /**
     * Where to send the person when the link can no longer make an account.
     */
    private function unusable(TeamMember $invite): ?RedirectResponse
    {
        if (Member::query()->withoutGlobalScopes()->where('email', $invite->email)->exists()) {
            return to_route('login')->with('status', 'Email ini sudah punya akun. Silakan masuk; tim Anda akan muncul di Pelayanan.');
        }

        abort_unless($invite->status === TeamMemberStatus::Invited, 403, 'Undangan ini sudah dibatalkan. Hubungi Ketua tim Anda.');

        return null;
    }
}
