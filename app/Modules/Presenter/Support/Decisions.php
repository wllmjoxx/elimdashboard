<?php

namespace App\Modules\Presenter\Support;

use App\Models\User;
use App\Modules\Presenter\Enums\RequestStatus;
use App\Modules\Presenter\Enums\StaffLevel;
use App\Modules\Presenter\Models\Branch;
use App\Modules\Presenter\Models\BranchLicense;
use App\Modules\Presenter\Models\LevelChange;
use App\Modules\Presenter\Models\Staff;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Everything that gives someone a free license, or the power to do so. Each
 * step needs an approver and a code from their email, and nobody approves
 * their own request. The rules are checked when the code is sent and again,
 * on locked rows, when it is used.
 */
class Decisions
{
    public const ACTIONS = ['branch', 'license', 'renew', 'pic', 'level'];

    public function __construct(
        private readonly Access $access,
        private readonly Codes $codes,
        private readonly History $history,
    ) {}

    public function sendCode(string $action, int $id, User $user): void
    {
        $subject = $this->find($action, $id);
        $this->guard($action, $subject, $user);

        $this->codes->send($this->purpose($action, $id, $user), $this->access->codeEmail($user), $this->describe($action, $subject));
    }

    /**
     * @param  array{pic_id?: int}  $data
     */
    public function approve(string $action, int $id, User $user, string $code, array $data = []): void
    {
        $this->guard($action, $this->find($action, $id), $user);

        if (! $this->codes->use($this->purpose($action, $id, $user), $this->access->codeEmail($user), $code)) {
            throw ValidationException::withMessages(['code' => 'Kode salah atau sudah tidak berlaku.']);
        }

        DB::transaction(function () use ($action, $id, $user, $data) {
            $subject = $this->find($action, $id, lock: true);
            $this->guard($action, $subject, $user);

            match (true) {
                $subject instanceof Branch => $this->approveBranch($subject, $user),
                $subject instanceof LevelChange => $this->approveLevel($subject, $user),
                $subject instanceof BranchLicense && $action === 'license' => $this->approveLicense($subject),
                $subject instanceof BranchLicense && $action === 'renew' => $this->renew($subject),
                $subject instanceof BranchLicense => $this->changePic($subject, (int) ($data['pic_id'] ?? 0)),
                default => abort(404),
            };
        });
    }

    /**
     * Turning something down needs no code: it gives nothing away.
     */
    public function reject(string $action, int $id, User $user, ?string $reason): void
    {
        abort_unless(in_array($action, ['branch', 'license', 'level'], true), 404);

        DB::transaction(function () use ($action, $id, $user, $reason) {
            $subject = $this->find($action, $id, lock: true);
            $this->guard($action, $subject, $user);

            $subject->forceFill($subject instanceof BranchLicense
                ? ['status' => RequestStatus::Rejected, 'ended_at' => now(), 'end_reason' => $reason]
                : ['status' => RequestStatus::Rejected, 'decided_by' => $user->id, 'decided_at' => now()])->save();

            $this->history->record("presenter.{$action}.rejected", $subject, $this->about($subject), array_filter(['reason' => $reason]));
        });
    }

    private function guard(string $action, Model $subject, User $user): void
    {
        $this->access->requireApprover($user);

        if ($subject instanceof BranchLicense && in_array($action, ['renew', 'pic'], true)) {
            abort_unless($subject->status === RequestStatus::Approved, 409);

            if ($action === 'renew') {
                // The PIC renews alone (Sam, 25 Dec 2026).
                abort_unless($subject->pic_id === $user->id, 403);
                abort_unless($subject->isRenewable(), 409);
            } else {
                abort_if($subject->pic_id === $user->id, 403);
            }

            return;
        }

        abort_unless($subject->getAttribute('status') === RequestStatus::Pending, 409);
        abort_if($subject->getAttribute('requested_by') === $user->id, 403);

        if ($subject instanceof BranchLicense) {
            abort_unless($subject->pic_id === $user->id, 403);
        }
    }

    private function find(string $action, int $id, bool $lock = false): Model
    {
        $query = match ($action) {
            'branch' => Branch::query(),
            'level' => LevelChange::query(),
            'license', 'renew', 'pic' => BranchLicense::query(),
            default => abort(404),
        };

        return $query->when($lock, fn ($q) => $q->lockForUpdate())->findOrFail($id);
    }

    private function approveBranch(Branch $branch, User $user): void
    {
        $branch->forceFill([
            'status' => RequestStatus::Approved,
            'approved_name' => $branch->church->name,
            'decided_by' => $user->id,
            'decided_at' => now(),
        ])->save();

        $this->history->record('presenter.branch.approved', $branch, $this->about($branch), tellApprovers: true);
    }

    private function approveLicense(BranchLicense $license): void
    {
        // The branch may have been renamed while the request waited.
        $branch = Branch::query()->where('church_id', $license->church_id)->lockForUpdate()->first();
        abort_unless($branch?->isEligible() ?? false, 409, 'Cabang ini belum disetujui.');

        $license->forceFill([
            'status' => RequestStatus::Approved,
            'approved_at' => now(),
            'expires_at' => now()->addYears((int) config('modules.presenter.branch_years')),
        ])->save();

        $this->history->record('presenter.license.approved', $license, $this->about($license), tellApprovers: true);
    }

    /**
     * Same branch and PC, a year on from the old end date.
     */
    private function renew(BranchLicense $license): void
    {
        $from = $license->expires_at?->isFuture() ? $license->expires_at->copy() : now();
        $license->forceFill(['expires_at' => $from->addYears((int) config('modules.presenter.branch_years'))])->save();

        $this->history->record('presenter.license.renewed', $license, $this->about($license), tellApprovers: true);
    }

    private function changePic(BranchLicense $license, int $picId): void
    {
        $pic = $this->access->approvers()->firstWhere('id', $picId);

        if ($pic === null || $pic->id === $license->pic_id) {
            throw ValidationException::withMessages(['pic_id' => 'Pilih penyetuju lain.']);
        }

        // The PIC renews alone, so it may not become whoever asked for it.
        if ($pic->id === $license->requested_by) {
            throw ValidationException::withMessages(['pic_id' => 'Pengaju lisensi tidak bisa menjadi PIC-nya.']);
        }

        $license->forceFill(['pic_id' => $pic->id])->save();

        $this->history->record('presenter.license.pic', $license, "{$this->about($license)}, PIC {$pic->name}", tellApprovers: true);
    }

    private function approveLevel(LevelChange $change, User $user): void
    {
        $staff = Staff::query()->lockForUpdate()->get()->keyBy('user_id');
        $current = $staff->get($change->user_id);
        abort_if($current === null, 409);

        // With one approver left, their own requests could never be approved.
        $others = $staff->where('level', StaffLevel::Approver)->where('user_id', '!=', $change->user_id)->count();

        if ($change->level !== StaffLevel::Approver && $others < 2 && $current->level === StaffLevel::Approver) {
            throw ValidationException::withMessages(['code' => 'Harus tersisa minimal dua penyetuju.']);
        }

        $change->level === null
            ? $current->delete()
            : $current->forceFill(['level' => $change->level])->save();

        $change->forceFill(['status' => RequestStatus::Approved, 'decided_by' => $user->id, 'decided_at' => now()])->save();

        $this->history->record('presenter.level.approved', $change, $this->about($change), tellApprovers: true);
    }

    private function purpose(string $action, int $id, User $user): string
    {
        return "{$action}:{$id}:user:{$user->id}";
    }

    private function describe(string $action, Model $subject): string
    {
        return match ($action) {
            'renew' => 'memperpanjang lisensi ',
            'pic' => 'mengganti PIC ',
            'level' => 'mengubah level ',
            'branch' => 'menyetujui cabang ',
            default => 'menyetujui lisensi ',
        }.$this->about($subject);
    }

    public function about(Model $subject): string
    {
        return match (true) {
            $subject instanceof Branch => $subject->church->name,
            $subject instanceof BranchLicense => trim("{$subject->church->name}, PC ".($subject->pc_name ?? $subject->hardware_id)),
            $subject instanceof LevelChange => "{$subject->user->name}: ".($subject->level?->label() ?? 'Tanpa akses'),
            default => '',
        };
    }
}
