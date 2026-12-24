<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Details of special services (Natal, Tutup Tahun…): where it is held, the
 * rehearsal list and the song list, shown in the per-event view.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('schedule_events', function (Blueprint $table) {
            $table->string('venue', 120)->nullable()->after('notes');
            $table->string('rehearsal_notes', 1000)->nullable()->after('venue');
            $table->text('songs')->nullable()->after('rehearsal_notes');
        });
    }

    public function down(): void
    {
        Schema::table('schedule_events', function (Blueprint $table) {
            $table->dropColumn(['venue', 'rehearsal_notes', 'songs']);
        });
    }
};
