<?php

namespace App\Modules\Mobile\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Modules\Core\Enums\Role;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Members\Notifications\RegistrationApproved;
use App\Modules\Members\Notifications\RegistrationNeedsInfo;
use App\Modules\Members\Notifications\RegistrationRejected;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Registrations waiting for Admin (PRD 4.4), with the same policy and
 * emails as the web panel.
 */
class ApprovalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Member::class);

        $members = Member::query()->inCurrentChurch()
            ->withStatus(MemberStatus::Pending)
            ->with('church:id,name')
            ->orderBy('created_at')
            ->paginate(25);

        return response()->json([
            'data' => collect($members->items())->map(fn (Member $member) => [
                'id' => $member->id,
                'name' => $member->name,
                'email' => $member->email,
                'phone' => $member->phone,
                'church' => $member->church?->name,
                'reviewNote' => $member->review_note,
                'registeredAt' => $member->created_at?->toIso8601String(),
                'canReview' => $request->user()->can('review', $member),
            ])->values(),
            'meta' => ['currentPage' => $members->currentPage(), 'lastPage' => $members->lastPage(), 'total' => $members->total()],
        ]);
    }

    public function photo(Member $member): StreamedResponse
    {
        Gate::authorize('view', $member);

        $path = $member->profile?->photo;
        $disk = Storage::disk(config('modules.members.photo.disk'));
        abort_unless($path && $disk->exists($path), 404);

        return $disk->response($path, headers: ['Cache-Control' => 'private, max-age=86400']);
    }

    public function approve(Request $request, Member $member): JsonResponse
    {
        Gate::authorize('review', $member);
        abort_unless($member->status === MemberStatus::Pending, 409, 'Pendaftaran ini sudah ditinjau.');

        $member->forceFill([
            'status' => MemberStatus::Active,
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
            'review_note' => null,
        ])->save();
        $member->syncRoles([Role::Member->value]);
        $member->notify(new RegistrationApproved);

        return response()->json(['message' => "{$member->name} disetujui. Email untuk membuat password sudah dikirim."]);
    }

    public function reject(Request $request, Member $member): JsonResponse
    {
        Gate::authorize('review', $member);
        abort_unless($member->status === MemberStatus::Pending, 409, 'Pendaftaran ini sudah ditinjau.');

        $reason = $request->validate(['note' => ['required', 'string', 'max:1000']], [], ['note' => 'alasan'])['note'];

        $member->forceFill(['status' => MemberStatus::Rejected, 'review_note' => $reason])->save();
        $member->notify(new RegistrationRejected($reason));

        return response()->json(['message' => "Pendaftaran {$member->name} ditolak."]);
    }

    public function requestInfo(Request $request, Member $member): JsonResponse
    {
        Gate::authorize('review', $member);
        abort_unless($member->status === MemberStatus::Pending, 409, 'Pendaftaran ini sudah ditinjau.');

        $note = $request->validate(['note' => ['required', 'string', 'max:1000']], [], ['note' => 'pesan'])['note'];

        $member->forceFill(['review_note' => $note])->save();
        $member->notify(new RegistrationNeedsInfo($note));

        return response()->json(['message' => "Permintaan data dikirim ke {$member->name}."]);
    }
}
