<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * A page of the app broke on someone's phone: kept in Riwayat Aktivitas, so
 * it can be found and fixed. Anyone can send this, so all of it is only
 * text to show, short and never trusted.
 */
class CrashController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'alpha_num', 'max:10'],
            'screen' => ['required', 'string', 'max:120', 'regex:#^/[\w\-/\[\]().]*$#'],
            'message' => ['required', 'string', 'max:300'],
            'stack' => ['nullable', 'string', 'max:1500'],
            'version' => ['required', 'string', 'max:20'],
            'model' => ['nullable', 'string', 'max:80'],
            'os' => ['nullable', 'string', 'max:40'],
        ]);

        AuditLog::record('mobile.crashed', null, [
            'label' => "{$data['screen']}, kode {$data['code']}",
            'reason' => $data['message'],
            'via' => trim("Versi {$data['version']}, ".implode(', ', array_filter([$data['model'] ?? null, $data['os'] ?? null])), ', '),
            'stack' => $data['stack'] ?? null,
        ]);

        return response()->noContent();
    }
}
