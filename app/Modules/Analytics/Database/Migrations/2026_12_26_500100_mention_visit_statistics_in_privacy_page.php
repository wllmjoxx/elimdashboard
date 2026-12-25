<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const HEADING = 'Statistik kunjungan';

    private const BODY = 'Kami mencatat halaman yang dibuka, lama kunjungan, jenis perangkat, dan perkiraan kota dari alamat IP untuk memperbaiki situs dan aplikasi. Alamat IP tidak disimpan dan tidak ada cookie pelacak. Bila Anda sedang masuk, nama akun Anda terhubung dengan kunjungan paling lama 30 hari. Anda dapat menolaknya dengan menyalakan "Do Not Track" atau "Global Privacy Control" di browser.';

    /** The privacy page must say what is counted, also on a live site. */
    public function up(): void
    {
        foreach (DB::table('site_sections')->where('key', 'privacy')->get(['id', 'content']) as $row) {
            $content = json_decode((string) $row->content, true);

            if (! is_array($content) || ! is_array($content['points'] ?? null)
                || in_array(self::HEADING, array_column($content['points'], 'heading'), true)) {
                continue;
            }

            $cookie = array_search('Cookie', array_column($content['points'], 'heading'), true);
            array_splice($content['points'], $cookie === false ? count($content['points']) : $cookie + 1, 0, [['heading' => self::HEADING, 'body' => self::BODY]]);
            DB::table('site_sections')->where('id', $row->id)->update(['content' => json_encode($content)]);
        }
    }

    public function down(): void
    {
        // The text can be edited in Landing Page: leave it.
    }
};
