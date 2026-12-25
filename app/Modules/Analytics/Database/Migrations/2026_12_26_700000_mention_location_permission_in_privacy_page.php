<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const HEADING = 'Statistik kunjungan';

    private const ADDITION = ' Browser atau aplikasi menyimpan kode acak tanpa nama supaya satu orang tidak dihitung dua kali; kode ini tetap ada setelah nama akun dilepas. Bila Anda mengizinkan akses lokasi, nama kota diambil dari lokasi perangkat supaya lebih tepat. Titik lokasinya dibulatkan sekitar satu kilometer sebelum dikirim dan tidak disimpan. Anda boleh menolak; hanya absen pelayan yang membutuhkannya.';

    /** The privacy page must say what is used, also on a live site. */
    public function up(): void
    {
        foreach (DB::table('site_sections')->where('key', 'privacy')->get(['id', 'content']) as $row) {
            $content = json_decode((string) $row->content, true);

            if (! is_array($content) || ! is_array($content['points'] ?? null)) {
                continue;
            }

            foreach ($content['points'] as $i => $point) {
                if (($point['heading'] ?? null) === self::HEADING && ! str_contains((string) ($point['body'] ?? ''), 'akses lokasi')) {
                    $content['points'][$i]['body'] = rtrim((string) ($point['body'] ?? '')).self::ADDITION;
                    DB::table('site_sections')->where('id', $row->id)->update(['content' => json_encode($content)]);
                }
            }
        }
    }

    public function down(): void
    {
        // The text can be edited in Landing Page: leave it.
    }
};
