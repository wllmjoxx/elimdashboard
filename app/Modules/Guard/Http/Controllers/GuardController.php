<?php

namespace App\Modules\Guard\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Guard\Support\Domain;
use App\Modules\Guard\Support\Guard;
use App\Modules\Guard\Support\Health;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** Pengaturan › Cek keamanan. */
class GuardController extends Controller
{
    public function index(Health $health): Response
    {
        return Inertia::render('guard/settings/index', ['lines' => $health->lines()]);
    }

    public function check(Guard $guard, Domain $domain): RedirectResponse
    {
        rescue(fn () => $domain->check());
        $result = $guard->check();

        return back()->with('status', match (true) {
            $result === null => 'File situs belum bisa diperiksa. Daftar file rilis tidak ada di server.',
            $result['findings'] === [] => 'Pemeriksaan selesai, file situs aman.',
            default => 'Tidak bisa dipastikan aman: '.count($result['findings']).' file berubah.',
        });
    }
}
