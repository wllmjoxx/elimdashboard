<?php

namespace App\Modules\Members\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\Church;
use App\Modules\Core\Support\CurrentChurch;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Members\Notifications\RegistrationApproved;
use App\Modules\Members\Notifications\RegistrationNeedsInfo;
use App\Modules\Members\Notifications\RegistrationRejected;
use App\Modules\Teams\Support\PeopleRoles;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin panel for accounts (PRD 4.4, 4.8): approve, reject or ask for more
 * data on registrations, and deactivate or reactivate accounts. Admin sees
 * only their branch.
 */
class MembersController extends Controller
{
    public function index(Request $request, CurrentChurch $current): Response
    {
        Gate::authorize('viewAny', Member::class);

        $positions = Route::has('teams.people.store') ? app(PeopleRoles::class) : null;
        $filters = $this->filters($request, $current);
        $query = fn (): Builder => $this->search($filters, $positions);

        $counts = $query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        // Opens on what waits for a decision, else on everyone.
        $status = MemberStatus::tryFrom((string) $request->query('status'))
            ?? (($counts[MemberStatus::Pending->value] ?? 0) > 0 ? MemberStatus::Pending : MemberStatus::Active);

        $page = $query()
            ->withStatus($status)
            ->with(['church:id,name', 'roles:id,name', 'profile'])
            ->orderBy($status === MemberStatus::Pending ? 'created_at' : 'name')
            ->paginate(25)
            ->withQueryString();
        $rows = $positions?->rows(collect($page->items()), $request->user()) ?? [];
        $members = $page->through(fn (Member $member) => [
            'id' => $member->id,
            'name' => $member->name,
            'email' => $member->email,
            'phone' => $member->phone,
            'church' => $member->church?->name,
            'roles' => $member->roles->map(fn ($role) => Role::tryFrom($role->name)?->label() ?? $role->name)->values(),
            // The same with where: "Ketua Tim, Multimedia".
            'positions' => $rows[$member->id] ?? [],
            'reviewNote' => $member->review_note,
            'deletionRequested' => $member->profile?->deletion_requested_at !== null,
            'registeredAt' => $member->created_at?->toIso8601String(),
            'approvedAt' => $member->approved_at?->toIso8601String(),
            // Made or approved by Admin, but never signed in yet.
            'unopened' => $member->status === MemberStatus::Active && $member->email_verified_at === null,
            'can' => [
                'review' => $request->user()->can('review', $member),
                'deactivate' => $request->user()->can('deactivate', $member),
                'assign' => $positions !== null && $positions->canChange($request->user(), $member) && $member->status === MemberStatus::Active && $member->email_verified_at !== null && $request->user()->can('teams.manage'),
            ],
        ]);

        return Inertia::render('members/index', [
            'status' => $status->value,
            'statuses' => array_map(fn (MemberStatus $item) => [
                'value' => $item->value,
                'label' => $item->label(),
                'count' => (int) ($counts[$item->value] ?? 0),
            ], MemberStatus::cases()),
            'members' => $members,
            'filters' => $filters,
            'positions' => $positions?->options($request->user()),
            'churches' => $current->restricts() ? [] : Church::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'canInvite' => $request->user()->can('members.approve'),
            'showChurch' => ! $current->restricts(),
            'flash' => $request->session()->get('status'),
        ]);
    }

    /**
     * What is searched for; unreadable values count as not filled in.
     *
     * @return array{q: string, role: string, team: int|null, church: int|null}
     */
    private function filters(Request $request, CurrentChurch $current): array
    {
        $id = fn (string $key): ?int => ctype_digit((string) $request->string($key)) ? $request->integer($key) : null;
        $role = (string) $request->string('role');

        return [
            'q' => mb_substr(trim((string) $request->string('q')), 0, 100),
            'role' => preg_match('/^[a-z-]{1,20}$/', $role) ? $role : '',
            'team' => $id('team'),
            'church' => $current->restricts() ? null : $id('church'),
        ];
    }

    /**
     * @param  array{q: string, role: string, team: int|null, church: int|null}  $filters
     * @return Builder<Member>
     */
    private function search(array $filters, ?PeopleRoles $positions): Builder
    {
        $query = Member::query()->inCurrentChurch();
        // "!" and not a backslash: MySQL reads '\' as an unfinished text.
        $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']).'%';

        if ($filters['q'] !== '') {
            $query->where(fn (Builder $any) => $any
                ->whereRaw("name like ? escape '!'", [$like])
                ->orWhereRaw("email like ? escape '!'", [$like])
                ->orWhereRaw("phone like ? escape '!'", [$like]));
        }

        if ($filters['church'] !== null) {
            $query->where('church_id', $filters['church']);
        }

        $positions?->filter($query, $filters['role'] ?: null, $filters['team']);

        return $query;
    }

    public function approve(Request $request, Member $member): RedirectResponse
    {
        Gate::authorize('review', $member);
        abort_unless($member->status === MemberStatus::Pending, 409);

        $member->forceFill([
            'status' => MemberStatus::Active,
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
            'review_note' => null,
        ])->save();
        $member->syncRoles([Role::Member->value]);

        $member->notify(new RegistrationApproved);

        return back()->with('status', "{$member->name} disetujui. Email untuk membuat password sudah dikirim.");
    }

    public function reject(Request $request, Member $member): RedirectResponse
    {
        Gate::authorize('review', $member);
        abort_unless($member->status === MemberStatus::Pending, 409);

        $reason = $request->validate(['note' => ['required', 'string', 'max:1000']], [], ['note' => 'alasan'])['note'];

        $member->forceFill(['status' => MemberStatus::Rejected, 'review_note' => $reason])->save();
        $member->notify(new RegistrationRejected($reason));

        return back()->with('status', "Pendaftaran {$member->name} ditolak.");
    }

    public function requestInfo(Request $request, Member $member): RedirectResponse
    {
        Gate::authorize('review', $member);
        abort_unless($member->status === MemberStatus::Pending, 409);

        $note = $request->validate(['note' => ['required', 'string', 'max:1000']], [], ['note' => 'pesan'])['note'];

        $member->forceFill(['review_note' => $note])->save();
        $member->notify(new RegistrationNeedsInfo($note));

        return back()->with('status', "Permintaan data dikirim ke {$member->name}.");
    }

    public function updateStatus(Request $request, Member $member): RedirectResponse
    {
        Gate::authorize('deactivate', $member);

        $status = MemberStatus::from($request->validate([
            'status' => ['required', Rule::in([MemberStatus::Active->value, MemberStatus::Inactive->value])],
        ])['status']);

        abort_unless(in_array($member->status, [MemberStatus::Active, MemberStatus::Inactive], true), 409);

        $member->forceFill(['status' => $status])->save();

        return back()->with('status', $status === MemberStatus::Inactive
            ? "Akun {$member->name} dinonaktifkan."
            : "Akun {$member->name} diaktifkan kembali.");
    }
}
