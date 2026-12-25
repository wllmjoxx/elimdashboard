<?php

namespace App\Modules\Analytics\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Analytics\Support\Geo;
use App\Modules\Analytics\Support\Report;
use App\Modules\Analytics\Support\Tracker;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class AnalyticsController extends Controller
{
    public function index(Request $request, Report $report, Geo $geo): Response
    {
        $period = $request->string('periode')->toString();
        $period = in_array($period, Report::PERIODS, true) ? $period : 'daily';

        // The website, the app, or both together.
        $channel = $request->string('kanal')->toString();
        $channel = in_array($channel, Report::CHANNELS, true) ? $channel : null;

        return Inertia::render('analytics/index', [
            'period' => $period,
            'channel' => $channel ?? 'all',
            'online' => fn () => $report->online($channel),
            'report' => fn () => $report->period($period, $channel),
            'geoReady' => $geo->ready(),
        ]);
    }

    /** "I opened this page" or "I am still here", from the website. */
    public function beat(Request $request, Tracker $tracker): HttpResponse
    {
        $tracker->record($request, $this->validated($request), $request->user());

        return response()->noContent();
    }

    /** The same from the app; signed in or not. */
    public function appBeat(Request $request, Tracker $tracker): HttpResponse
    {
        $tracker->record($request, $this->validated($request), $request->user(), app: true);

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        return $request->validate([
            'event' => ['required', 'in:view,ping'],
            'path' => ['required', 'string', 'max:500'],
            'title' => ['nullable', 'string', 'max:300'],
            'referrer' => ['nullable', 'string', 'max:1000'],
            'screen' => ['nullable', 'string', 'regex:/^\d{2,5}x\d{2,5}$/'],
            'language' => ['nullable', 'string', 'max:20'],
            'timezone' => ['nullable', 'string', 'max:60'],
            'network' => ['nullable', 'string', 'max:20'],
            'model' => ['nullable', 'string', 'max:80'],
            'os' => ['nullable', 'string', 'max:40'],
            'battery' => ['nullable', 'boolean'],
            'device_id' => ['nullable', 'string', 'regex:/^[0-9a-f]{32}$/'],
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180'],
            'version' => ['nullable', 'string', 'regex:/^[0-9A-Za-z.\-]{1,20}$/'],
        ]);
    }
}
