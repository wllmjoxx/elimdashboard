<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\Church;
use App\Modules\Presenter\Enums\RequestStatus;
use App\Modules\Presenter\Enums\StaffLevel;
use App\Modules\Presenter\Models\Branch;
use App\Modules\Presenter\Models\BranchLicense;
use App\Modules\Presenter\Models\LevelChange;
use App\Modules\Presenter\Models\Staff;
use App\Modules\Presenter\Support\Access;
use App\Modules\Presenter\Support\Decisions;
use App\Modules\Presenter\Support\HardwareId;
use App\Modules\Presenter\Support\History;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Lisensi Cabang: free licenses for our own branches, one PC each. This
 * controller only takes requests; Support\Decisions grants them.
 */
class BranchesController extends Controller
{
    public function __construct(
        private readonly Access $access,
        private readonly History $history,
        private readonly Decisions $decisions,
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        $approvers = $this->access->approvers();

        return Inertia::render('presenter/branches', [
            'branches' => $this->branches($user),
            'requests' => $this->requests($user),
            'staff' => $this->staff(),
            'history' => $this->recent(),
            'approvers' => $approvers->map(fn (User $approver) => ['id' => $approver->id, 'name' => $approver->name])->values(),
            'me' => ['id' => $user->id, 'level' => $this->access->level($user)?->value],
        ]);
    }

    /**
     * Ask for a branch to be allowed a free license.
     */
    public function register(Request $request): RedirectResponse
    {
        $this->access->requireStaff($request->user());

        $church = Church::query()->findOrFail($request->validate(['church_id' => ['required', 'integer']])['church_id']);

        DB::transaction(function () use ($request, $church) {
            $branch = Branch::query()->where('church_id', $church->id)->lockForUpdate()->first() ?? new Branch(['church_id' => $church->id]);
            abort_if($branch->exists && ($branch->status === RequestStatus::Pending || $branch->isEligible()), 409);

            $branch->forceFill([
                'status' => RequestStatus::Pending,
                'requested_by' => $request->user()->id,
                'decided_by' => null,
                'decided_at' => null,
            ])->save();

            $this->history->record('presenter.branch.requested', $branch, $church->name);
        });

        return $this->done('Cabang diajukan.');
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $this->access->requireStaff($user);

        $request->merge(['hardware_id' => HardwareId::normalize($request->input('hardware_id'))]);

        $data = $request->validate([
            'church_id' => ['required', 'integer'],
            'pic_id' => ['required', 'integer', Rule::in($this->access->approvers()->pluck('id')->reject(fn (int $id) => $id === $user->id)->all())],
            'hardware_id' => ['required', 'regex:'.HardwareId::PATTERN],
            'pc_name' => ['nullable', 'string', 'max:80'],
            'purpose' => ['required', 'string', 'max:160'],
        ], [
            'pic_id.in' => 'PIC harus penyetuju lain, bukan Anda.',
            'hardware_id.regex' => 'Kode PC terdiri dari 16 huruf dan angka.',
        ], ['church_id' => 'cabang', 'pic_id' => 'PIC', 'hardware_id' => 'kode PC', 'pc_name' => 'nama PC', 'purpose' => 'keperluan']);

        DB::transaction(function () use ($user, $data) {
            // Locking the branch keeps two requests from both getting in.
            $branch = Branch::query()->where('church_id', $data['church_id'])->lockForUpdate()->first();

            if (! $branch?->isEligible()) {
                throw ValidationException::withMessages(['church_id' => 'Cabang ini belum disetujui.']);
            }

            if (BranchLicense::query()->open()->where('church_id', $branch->church_id)->exists()) {
                throw ValidationException::withMessages(['church_id' => 'Cabang ini sudah memakai jatah 1 PC.']);
            }

            if (BranchLicense::query()->open()->where('hardware_id', $data['hardware_id'])->exists()) {
                throw ValidationException::withMessages(['hardware_id' => 'PC ini sudah terdaftar di cabang lain.']);
            }

            $license = BranchLicense::query()->create([...$data, 'status' => RequestStatus::Pending, 'requested_by' => $user->id]);

            $this->history->record('presenter.license.requested', $license, $this->decisions->about($license));
        });

        return $this->done('Lisensi diajukan.');
    }

    /**
     * An approver ends a license; whoever asked may take back a request that
     * is still waiting.
     */
    public function revoke(Request $request, int $license): RedirectResponse
    {
        $user = $request->user();
        $this->access->requireStaff($user);

        $reason = $request->validate(['reason' => ['required', 'string', 'max:300']], [], ['reason' => 'alasan'])['reason'];

        DB::transaction(function () use ($user, $license, $reason) {
            $license = BranchLicense::query()->lockForUpdate()->findOrFail($license);

            match ($license->status) {
                RequestStatus::Approved => $this->access->requireApprover($user),
                RequestStatus::Pending => abort_unless($license->requested_by === $user->id, 403),
                default => abort(409),
            };

            $license->forceFill(['status' => RequestStatus::Revoked, 'ended_at' => now(), 'end_reason' => $reason])->save();
            $this->history->record('presenter.license.revoked', $license, $this->decisions->about($license), ['reason' => $reason], tellApprovers: true);
        });

        return $this->done('Lisensi dicabut.');
    }

    /**
     * Ask for another level; a different approver decides.
     */
    public function level(Request $request): RedirectResponse
    {
        $user = $request->user();
        $this->access->requireApprover($user);

        $data = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('presenter_staff', 'user_id')],
            'level' => ['nullable', Rule::enum(StaffLevel::class)],
        ]);
        $level = StaffLevel::tryFrom((string) ($data['level'] ?? ''));

        DB::transaction(function () use ($user, $data, $level) {
            $staff = Staff::query()->where('user_id', $data['user_id'])->lockForUpdate()->firstOrFail();

            if ($staff->level === $level) {
                throw ValidationException::withMessages(['level' => 'Levelnya sudah itu.']);
            }

            if (LevelChange::query()->where('user_id', $staff->user_id)->where('status', RequestStatus::Pending->value)->exists()) {
                throw ValidationException::withMessages(['level' => 'Masih ada perubahan yang menunggu persetujuan.']);
            }

            $change = LevelChange::query()->create([
                'user_id' => $staff->user_id,
                'level' => $level,
                'status' => RequestStatus::Pending,
                'requested_by' => $user->id,
            ]);

            $this->history->record('presenter.level.requested', $change, $this->decisions->about($change));
        });

        return $this->done('Perubahan level diajukan.');
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function branches(User $user): Collection
    {
        $permitted = Branch::query()->with('church')->get()->keyBy('church_id');
        $licenses = BranchLicense::query()->open()->with('pic:id,name')->get()->keyBy('church_id');
        $isApprover = $this->access->isApprover($user);

        return Church::query()->orderBy('name')->get()->map(function (Church $church) use ($permitted, $licenses, $user, $isApprover) {
            $branch = $permitted->get($church->id);
            $license = $licenses->get($church->id);
            $eligible = $branch?->isEligible() ?? false;

            return [
                'id' => $church->id,
                'name' => $church->name,
                'address' => $church->address,
                'status' => match (true) {
                    $license?->status === RequestStatus::Pending => 'license_pending',
                    $license?->isActive() ?? false => 'active',
                    $license !== null => 'expired',
                    $eligible => 'free',
                    $branch?->status === RequestStatus::Pending => 'branch_pending',
                    default => 'unregistered',
                },
                'license' => $license === null ? null : [
                    'id' => $license->id,
                    'pc' => $license->pc_name ?? $license->hardware_id,
                    'pic' => $license->pic?->name,
                    'picId' => $license->pic_id,
                    'expiresAt' => $license->expires_at?->toIso8601String(),
                    'lastSeenAt' => $license->last_seen_at?->toIso8601String(),
                    'canRenew' => $isApprover && $license->pic_id === $user->id && $license->isRenewable(),
                    'canChangePic' => $isApprover && $license->status === RequestStatus::Approved && $license->pic_id !== $user->id,
                    'canRevoke' => $license->status === RequestStatus::Approved ? $isApprover : $license->requested_by === $user->id,
                ],
            ];
        });
    }

    /**
     * Everything that waits for someone, oldest first.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function requests(User $user): Collection
    {
        $isApprover = $this->access->isApprover($user);
        $row = fn (string $action, Branch|BranchLicense|LevelChange $subject, string $title, string $detail, ?string $waitsFor, bool $mine) => [
            'action' => $action,
            'id' => $subject->id,
            'title' => $title,
            'detail' => $detail,
            'requester' => $subject->requester?->name,
            'own' => $subject->requested_by === $user->id,
            'waitsFor' => $waitsFor,
            'canDecide' => $isApprover && $mine && $subject->requested_by !== $user->id,
            'createdAt' => ($subject->updated_at ?? $subject->created_at)->toIso8601String(),
        ];
        $pending = RequestStatus::Pending->value;

        return collect()
            ->concat(Branch::query()->where('status', $pending)->with(['church', 'requester:id,name'])->get()
                ->map(fn (Branch $branch) => $row('branch', $branch, $branch->church->name, 'Cabang baru untuk lisensi gratis.', null, true)))
            ->concat(BranchLicense::query()->where('status', $pending)->with(['church', 'requester:id,name', 'pic:id,name'])->get()
                ->map(fn (BranchLicense $license) => $row('license', $license, $license->church->name,
                    'Lisensi untuk '.($license->pc_name ? "{$license->pc_name} ({$license->hardware_id})" : "PC {$license->hardware_id}").". {$license->purpose}",
                    $license->pic?->name, $license->pic_id === $user->id)))
            ->concat(LevelChange::query()->where('status', $pending)->with(['user:id,name', 'requester:id,name'])->get()
                ->map(fn (LevelChange $change) => $row('level', $change, $change->user->name, 'Level menjadi '.($change->level?->label() ?? 'Tanpa akses').'.', null, true)))
            ->sortBy('createdAt')
            ->values();
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function staff(): Collection
    {
        $pics = BranchLicense::query()->where('status', RequestStatus::Approved->value)->pluck('pic_id')->countBy();
        $waiting = LevelChange::query()->where('status', RequestStatus::Pending->value)->pluck('user_id')->flip();

        return Staff::query()->with('user.roles')->get()->map(fn (Staff $staff) => [
            'id' => $staff->user_id,
            'name' => $staff->user->name,
            'level' => $staff->level->value,
            'levelLabel' => $staff->level->label(),
            'picFor' => $pics->get($staff->user_id, 0),
            'waiting' => $waiting->has($staff->user_id),
        ])->sortBy('name')->values();
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function recent(): Collection
    {
        return AuditLog::query()
            ->where(function ($query) {
                foreach (History::BRANCH_PREFIXES as $prefix) {
                    $query->orWhere('action', 'like', "{$prefix}%");
                }
            })
            ->latest('id')
            ->limit(100)
            ->get()
            ->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'at' => $log->created_at->toIso8601String(),
                'actor' => $log->metadata['actor'] ?? '-',
                'action' => History::LABELS[$log->action] ?? $log->action,
                'about' => $log->metadata['about'] ?? '-',
                'reason' => $log->metadata['reason'] ?? null,
            ]);
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
