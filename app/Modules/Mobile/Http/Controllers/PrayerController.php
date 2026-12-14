<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Members\Models\Member;
use App\Modules\Prayer\Http\Requests\StorePrayerRequest;
use App\Modules\Prayer\Models\PrayerRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Form Doa in the app (PRD 4.6). Uses the Prayer module's own request
 * class, so guests pass the captcha and members keep the weekly limit.
 */
class PrayerController extends Controller
{
    /**
     * Prefill and the remaining weekly quota for a signed-in member.
     */
    public function form(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['prefill' => null, 'remaining' => null]);
        }

        $member = Member::query()->with('profile')->find($user->id);
        $birthDate = $member?->profile?->birth_date;

        return response()->json([
            'prefill' => [
                'full_name' => $member?->name,
                'phone' => $member?->phone,
                'address' => $member?->profile?->address,
                'age' => $birthDate ? (int) $birthDate->diffInYears(now()) : null,
            ],
            'remaining' => $this->remaining($user->id),
        ]);
    }

    public function store(StorePrayerRequest $request): JsonResponse
    {
        $prayer = new PrayerRequest($request->safe()->except(['website', 'captcha_token']));
        $prayer->user_id = $request->user()?->id;
        $prayer->save();

        return response()->json([
            'message' => 'Terima kasih. Pokok doa Anda sudah kami terima dan akan didoakan oleh Tim Doa GGP Elim minggu ini.',
            'remaining' => $request->user() ? $this->remaining($request->user()->id) : null,
        ], 201);
    }

    public function history(Request $request): JsonResponse
    {
        $requests = PrayerRequest::query()->withoutGlobalScopes()
            ->where('user_id', $request->user()->id)
            ->latest()
            ->paginate(15);

        return response()->json([
            'data' => collect($requests->items())->map(fn (PrayerRequest $prayer) => [
                'id' => $prayer->id,
                'body' => $prayer->body,
                'category' => $prayer->category->label(),
                'status' => $prayer->status->value,
                'statusLabel' => $prayer->status->label(),
                'sentAt' => $prayer->created_at->toIso8601String(),
            ])->values(),
            'meta' => ['currentPage' => $requests->currentPage(), 'lastPage' => $requests->lastPage(), 'total' => $requests->total()],
            'remaining' => $this->remaining($request->user()->id),
        ]);
    }

    private function remaining(int $userId): int
    {
        $sent = PrayerRequest::query()->withoutGlobalScopes()
            ->where('user_id', $userId)
            ->whereDate('week_start', PrayerRequest::currentWeekStart()->toDateString())
            ->count();

        return max(0, (int) config('modules.prayer.member_weekly_limit') - $sent);
    }
}
