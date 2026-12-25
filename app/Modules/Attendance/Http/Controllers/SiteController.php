<?php

namespace App\Modules\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Attendance\Models\Site;
use App\Modules\Core\Models\AuditLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\IpUtils;

/**
 * Admin: where check-in counts (church location and WiFi).
 */
class SiteController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('attendance/sites', [
            'sites' => Site::query()->orderBy('name')->get()->map(fn (Site $site) => $this->present($site)),
            'currentIp' => $request->ip(),
            'defaults' => config('modules.attendance.site'),
            'flash' => $request->session()->get('status'),
        ]);
    }

    /** Own page to pin a new site on the map. */
    public function create(Request $request): Response
    {
        return Inertia::render('attendance/site-form', [
            'site' => null,
            'currentIp' => $request->ip(),
            'defaults' => config('modules.attendance.site'),
        ]);
    }

    public function edit(Request $request, Site $site): Response
    {
        return Inertia::render('attendance/site-form', [
            'site' => $this->present($site),
            'currentIp' => $request->ip(),
            'defaults' => config('modules.attendance.site'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $site = Site::query()->create($this->validated($request));
        AuditLog::record('attendance.site.created', $site);

        return to_route('attendance.sites')->with('status', "Lokasi {$site->name} disimpan.");
    }

    public function update(Request $request, Site $site): RedirectResponse
    {
        $site->update($this->validated($request));
        AuditLog::record('attendance.site.updated', $site);

        return to_route('attendance.sites')->with('status', "Lokasi {$site->name} diperbarui.");
    }

    public function destroy(Site $site): RedirectResponse
    {
        AuditLog::record('attendance.site.deleted', $site, ['name' => $site->name]);
        $site->delete();

        return back()->with('status', "Lokasi {$site->name} dihapus.");
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Site $site): array
    {
        return [
            'id' => $site->id,
            'name' => $site->name,
            'latitude' => $site->latitude,
            'longitude' => $site->longitude,
            'radius_m' => $site->radius_m,
            'max_accuracy_m' => $site->max_accuracy_m,
            'wifi_ips' => implode("\n", $site->wifi_ips ?? []),
            'wifi_macs' => implode("\n", $site->wifi_macs ?? []),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'radius_m' => ['required', 'integer', 'between:10,1000'],
            'max_accuracy_m' => ['required', 'integer', 'between:5,500'],
            'wifi_ips' => ['nullable', 'string', 'max:2000'],
            'wifi_macs' => ['nullable', 'string', 'max:2000'],
        ], [], ['name' => 'nama lokasi', 'radius_m' => 'radius', 'max_accuracy_m' => 'akurasi minimal', 'wifi_ips' => 'IP WiFi', 'wifi_macs' => 'MAC router']);

        $ips = array_values(array_filter(array_map('trim', preg_split('/[\s,]+/', (string) ($data['wifi_ips'] ?? '')) ?: [])));

        foreach ($ips as $ip) {
            $address = explode('/', $ip)[0];

            if (! filter_var($address, FILTER_VALIDATE_IP) || ! IpUtils::checkIp($address, $ip)) {
                $request->validate(['wifi_ips' => ['prohibited']], ['wifi_ips.prohibited' => "IP \"{$ip}\" tidak valid."]);
            }
        }

        // An older app does not know this field: leave it as it is.
        if (! array_key_exists('wifi_macs', $data)) {
            return [...$data, 'wifi_ips' => $ips];
        }

        $macs = [];

        foreach (preg_split('/[\s,]+/', trim((string) $data['wifi_macs']), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $value) {
            $mac = Site::mac($value);

            if ($mac === null) {
                throw ValidationException::withMessages(['wifi_macs' => "MAC \"{$value}\" tidak valid. Contoh: a4:2b:b0:12:34:56."]);
            }

            $macs[] = $mac;
        }

        return [...$data, 'wifi_ips' => $ips, 'wifi_macs' => array_values(array_unique($macs))];
    }
}
