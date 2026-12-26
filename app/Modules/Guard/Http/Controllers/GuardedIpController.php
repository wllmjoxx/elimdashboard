<?php

namespace App\Modules\Guard\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Guard\Models\GuardedIp;
use App\Modules\Guard\Support\IpGuard;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Riwayat Aktivitas › Keamanan: close, trust or release an address. */
class GuardedIpController extends Controller
{
    public function __construct(private readonly IpGuard $guard) {}

    public function store(Request $request): RedirectResponse
    {
        // Marked IPv6 connections are listed as "…/64".
        $request->merge(['ip' => is_string($request->input('ip')) ? preg_replace('~/64$~', '', trim($request->input('ip'))) : null]);
        $data = $request->validate([
            'ip' => ['required', 'ip'],
            'state' => ['required', Rule::in(['blocked', 'safe'])],
            'label' => ['nullable', 'string', 'max:100'],
        ], [], ['ip' => 'alamat IP', 'label' => 'keterangan']);
        $key = IpGuard::key($data['ip']);

        if ($data['state'] === 'safe') {
            $this->guard->trust($data['ip'], $request->user(), $data['label'] ?? null);

            return back()->with('status', 'IP masuk daftar aman.');
        }

        if ($key === IpGuard::key($request->ip())) {
            throw ValidationException::withMessages(['ip' => 'Ini IP yang sedang Anda pakai. Anda akan ikut terblokir.']);
        }

        if (GuardedIp::query()->where('ip', $key)->where('state', 'safe')->exists()) {
            throw ValidationException::withMessages(['ip' => 'IP ini ada di daftar aman. Hapus dulu dari sana.']);
        }

        $this->guard->block($data['ip'], $request->user(), $data['label'] ?? null);

        return back()->with('status', 'IP diblokir.');
    }

    public function destroy(GuardedIp $ip): RedirectResponse
    {
        $this->guard->release($ip);

        return back()->with('status', $ip->state === 'safe' ? 'IP dihapus dari daftar aman.' : 'IP dilepas.');
    }
}
