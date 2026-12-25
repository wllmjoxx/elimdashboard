<?php

namespace App\Modules\Backup\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Backup\Support\Backups;
use App\Modules\Backup\Support\Plan;
use App\Modules\Core\Models\AuditLog;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Pengaturan › Cadangan database. */
class BackupController extends Controller
{
    public function index(): Response
    {
        $day = fn (CarbonImmutable $time): string => $time->setTimezone('Asia/Jakarta')->locale('id')->translatedFormat('D, j M Y, H.i');

        return Inertia::render('backup/settings/index', [
            'ready' => mb_strlen((string) config('modules.backup.password')) >= 12,
            'recipients' => Backups::recipients(),
            'every' => Plan::every(),
            'choices' => Plan::CHOICES,
            'next' => $day(Plan::next()),
            'history' => DB::table('backup_runs as r')
                ->leftJoin('users as u', 'u.id', '=', 'r.user_id')
                ->orderByDesc('r.id')
                ->limit(50)
                ->get(['r.*', 'u.name'])
                ->map(fn (object $run) => [
                    'id' => (int) $run->id,
                    'at' => $day(CarbonImmutable::parse($run->created_at, 'UTC')),
                    'by' => $run->automatic ? 'Otomatis' : ($run->name ?? 'Lewat server'),
                    'result' => $run->result,
                    'sentTo' => $run->sent_to,
                    'size' => (int) $run->size,
                ]),
        ]);
    }

    public function send(Request $request, Backups $backups): RedirectResponse
    {
        // An answer in words instead of an error page.
        if (! RateLimiter::attempt('backup:send', 5, fn () => true, 600)) {
            return back()->with('status', 'Belum bisa dikirim lagi. Coba beberapa menit lagi.');
        }

        $result = $backups->make($request->user())['result'];
        AuditLog::record('backup.sent', null, array_filter(['reason' => $result === Backups::SENT ? null : 'Gagal']));

        return back()->with('status', match ($result) {
            Backups::SENT => 'Cadangan terkirim ke email.',
            Backups::NO_EMAIL => 'Cadangan tersimpan di server, tetapi tidak bisa dikirim. Email tujuan belum diatur.',
            Backups::NOT_SENT => 'Cadangan tersimpan di server, tetapi email gagal dikirim.',
            Backups::NO_PASSWORD => 'Cadangan tidak bisa dibuat. Password cadangan belum diatur di server.',
            Backups::FAILED => 'Cadangan gagal dibuat.',
        });
    }

    public function plan(Request $request): RedirectResponse
    {
        $hours = (int) $request->validate(['every' => ['required', 'integer', Rule::in(Plan::CHOICES)]])['every'];
        Plan::choose($hours);
        AuditLog::record('backup.plan', null, ['label' => "Tiap {$hours} jam"]);

        return back()->with('status', "Cadangan dikirim tiap {$hours} jam.");
    }
}
