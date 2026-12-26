<?php

namespace App\Modules\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Attendance\Models\Confirmation;
use App\Modules\Attendance\Support\AttendanceView;
use App\Modules\Attendance\Support\CheckIns;
use App\Modules\Attendance\Support\ManualRequests;
use App\Modules\Schedules\Models\Assignment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A servant's attendance: "Konfirmasi hadir" and check-in.
 */
class MyAttendanceController extends Controller
{
    public function __construct(
        private readonly AttendanceView $view,
        private readonly CheckIns $checkIns,
        private readonly ManualRequests $requests,
    ) {}

    public function index(Request $request): Response
    {
        return Inertia::render('attendance/mine', [
            'duties' => $this->view->mine($request->user()),
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function confirm(Request $request, Assignment $assignment): RedirectResponse
    {
        abort_unless($assignment->user_id === $request->user()->id, 403);
        $this->checkIns->confirm($assignment, 'web');

        return back()->with('status', 'Terima kasih, kehadiran Anda terkonfirmasi.');
    }

    public function checkIn(Request $request, Assignment $assignment): RedirectResponse
    {
        $checkin = $this->checkIns->checkIn($assignment, $request->user(), $this->location($request), $request->ip());

        return back()->with('status', $checkin->late_minutes > 0 ? "Absen tercatat, telat {$checkin->late_minutes} menit." : 'Absen tercatat, tepat waktu.');
    }

    /** "Lupa absen": asks a leader to count this duty after all. */
    public function request(Request $request, Assignment $assignment): RedirectResponse
    {
        return back()->with('status', $this->requestFrom($request, $assignment));
    }

    public function requestFrom(Request $request, Assignment $assignment): string
    {
        $data = $request->validate([
            'arrived_at' => ['required', 'date_format:H:i'],
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ], [], ['arrived_at' => 'jam tiba', 'reason' => 'alasan']);

        $this->requests->request($assignment, $request->user(), $data['arrived_at'], $data['reason']);

        return 'Absen manual terkirim. Menunggu ditinjau pengurus tim.';
    }

    /**
     * One-click "Konfirmasi hadir" from the reminder email (signed link).
     */
    public function confirmFromEmail(Assignment $assignment): Response
    {
        // Opening the link only shows the button: mail scanners that open
        // links by themselves must not mark someone ready.
        return $this->confirmPage($assignment);
    }

    public function storeFromEmail(Request $request, Assignment $assignment): RedirectResponse
    {
        $this->checkIns->confirm($assignment, 'email');

        // Back to the same signed page, now showing the thank-you.
        return redirect()->to($request->fullUrl());
    }

    private function confirmPage(Assignment $assignment): Response
    {
        $assignment->loadMissing('event', 'position');

        return Inertia::render('attendance/auth/confirmed', [
            'duty' => "{$assignment->position->name}, {$assignment->event->label()}",
            'arriveBy' => $assignment->event->local('arrive_by')->format('H.i'),
            'confirmed' => Confirmation::query()->where('assignment_id', $assignment->id)->exists(),
        ]);
    }

    /**
     * @return array{latitude?: float|null, longitude?: float|null, accuracy?: float|null}
     */
    public function location(Request $request): array
    {
        return $request->validate([
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'numeric', 'min:0'],
            // Android marks positions from "fake GPS" apps.
            'mocked' => ['nullable', 'boolean'],
            // Router the app is connected to.
            'wifi_mac' => ['nullable', 'string', 'max:40'],
        ]);
    }
}
