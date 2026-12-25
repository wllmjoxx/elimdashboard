<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Link of an online meeting (Zoom, Meet, YouTube). */
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('meeting_url', 500)->nullable()->after('location');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('meeting_url');
        });
    }
};
