<?php

namespace App\Modules\Mobile\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Prayer\Enums\PrayerCategory;
use App\Modules\Prayer\Enums\PrayerStatus;
use App\Modules\Prayer\Models\PrayerRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Throwable;

/**
 * Tim Doa on the phone (PRD 4.6): this week's requests, filters and marking
 * prayed or answered. Same policy and audit trail as the web panel.
 */
class PrayerTeamController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', PrayerRequest::class);

        $week = $this->week($request);
        $filters = [
            'status' => PrayerStatus::tryFrom((string) $request->query('status'))?->value,
            'category' => PrayerCategory::tryFrom((string) $request->query('category'))?->value,
        ];

        $requests = PrayerRequest::query()
            ->whereDate('week_start', $week->toDateString())
            ->when($filters['status'], fn ($query, $status) => $query->where('status', $status))
            ->when($filters['category'], fn ($query, $category) => $query->where('category', $category))
            ->with('prayedBy:id,name')
            ->orderBy('created_at')
            ->get();

        AuditLog::record('prayer.week.viewed', metadata: [
            'week_start' => $week->toDateString(),
            'filters' => array_filter($filters),
            'count' => $requests->count(),
            'via' => 'mobile',
        ]);

        $counts = PrayerRequest::query()
            ->whereDate('week_start', $week->toDateString())
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $current = PrayerRequest::currentWeekStart();
        $user = $request->user();

        return response()->json([
            'week' => [
                'start' => $week->toDateString(),
                'label' => $week->locale('id')->translatedFormat('j M').' – '.$week->copy()->addDays(6)->locale('id')->translatedFormat('j M Y'),
                'previous' => $week->copy()->subWeek()->toDateString(),
                'next' => $week->copy()->addWeek()->toDateString(),
                'isCurrent' => $week->equalTo($current),
                'hasNext' => $week->lessThan($current),
            ],
            'filters' => $filters,
            'statuses' => array_map(fn (PrayerStatus $status) => [
                'value' => $status->value,
                'label' => $status->label(),
                'count' => (int) ($counts[$status->value] ?? 0),
            ], PrayerStatus::cases()),
            'requests' => $requests->map(fn (PrayerRequest $prayer) => [
                'id' => $prayer->id,
                'fullName' => $prayer->full_name,
                'age' => $prayer->age,
                'phone' => $prayer->phone,
                'body' => $prayer->body,
                'category' => $prayer->category->label(),
                'status' => $prayer->status->value,
                'statusLabel' => $prayer->status->label(),
                'isMember' => $prayer->user_id !== null,
                'prayedBy' => $prayer->prayedBy?->name,
                'sentAt' => $prayer->created_at->toIso8601String(),
                'canMark' => $user->can('mark', $prayer),
            ])->values(),
        ]);
    }

    public function updateStatus(Request $request, PrayerRequest $prayerRequest): JsonResponse
    {
        Gate::authorize('mark', $prayerRequest);

        $status = PrayerStatus::from($request->validate([
            'status' => ['required', Rule::enum(PrayerStatus::class)],
        ])['status']);

        $prayerRequest->status = $status;

        if ($status === PrayerStatus::Prayed && $prayerRequest->prayed_at === null) {
            $prayerRequest->prayed_by = $request->user()->id;
            $prayerRequest->prayed_at = now();
        }

        if ($status === PrayerStatus::Answered) {
            $prayerRequest->answered_at ??= now();
        }

        $prayerRequest->save();

        AuditLog::record('prayer.status.changed', $prayerRequest, ['status' => $status->value, 'via' => 'mobile']);

        return response()->json([
            'message' => "Pokok doa ditandai: {$status->label()}.",
            'status' => $status->value,
            'statusLabel' => $status->label(),
        ]);
    }

    private function week(Request $request): Carbon
    {
        $value = $request->query('week');

        try {
            return PrayerRequest::weekStartOf(is_string($value) && $value !== '' ? $value : null);
        } catch (Throwable) {
            return PrayerRequest::currentWeekStart();
        }
    }
}
