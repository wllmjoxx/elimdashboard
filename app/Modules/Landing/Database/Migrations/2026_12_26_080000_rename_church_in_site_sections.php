<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const OLD = 'Gereja Gerakan Pentakosta Jemaat Elim Ciputat';

    private const NEW = 'Gereja Gerakan Pentakosta Elim Ciputat - Rumah Kasih Karunia';

    /** The church's name in texts that were filled in before it changed. */
    public function up(): void
    {
        $this->replace(self::OLD, self::NEW);
    }

    public function down(): void
    {
        $this->replace(self::NEW, self::OLD);
    }

    private function replace(string $from, string $to): void
    {
        foreach (DB::table('site_sections')->get(['id', 'content']) as $row) {
            $content = str_replace($from, $to, (string) $row->content);

            if ($content !== $row->content) {
                DB::table('site_sections')->where('id', $row->id)->update(['content' => $content]);
            }
        }
    }
};
