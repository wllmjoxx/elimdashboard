<?php

namespace App\Modules\Teams\Http\Middleware;

use App\Modules\Teams\Support\TeamAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pelayanan pages are for people in a team or heading a bidang.
 */
class RequireServiceAccess
{
    public function __construct(private readonly TeamAccess $access) {}

    public function handle(Request $request, Closure $next): Response
    {
        abort_unless($request->user() && $this->access->hasServiceAccess($request->user()), 403, 'Halaman ini khusus anggota tim pelayanan. Minta Ketua atau Koordinator tim menambahkan Anda bila perlu akses.');

        return $next($request);
    }
}
