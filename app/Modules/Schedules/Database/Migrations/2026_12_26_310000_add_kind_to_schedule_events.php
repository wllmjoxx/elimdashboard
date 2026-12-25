<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * "raya" or "komisi", counted apart. Older services have none: there
     * the team's regular services are "raya" and the others "komisi".
     */
    public function up(): void
    {
        Schema::table('schedule_events', function (Blueprint $table) {
            $table->string('kind', 10)->nullable()->after('name');
        });
    }

    public function down(): void
    {
        Schema::table('schedule_events', function (Blueprint $table) {
            $table->dropColumn('kind');
        });
    }
};
