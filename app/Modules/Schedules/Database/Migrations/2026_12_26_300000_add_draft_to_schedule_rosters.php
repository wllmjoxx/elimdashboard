<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Names from the uploaded sheet (or typed in), kept until the maker is
     * done reviewing them: a draft that survives closing the page.
     */
    public function up(): void
    {
        Schema::table('schedule_rosters', function (Blueprint $table) {
            $table->json('draft')->nullable()->after('published_at');
            $table->foreignId('draft_by')->nullable()->after('draft')->constrained('users')->nullOnDelete();
            $table->timestamp('draft_at')->nullable()->after('draft_by');
        });
    }

    public function down(): void
    {
        Schema::table('schedule_rosters', function (Blueprint $table) {
            $table->dropConstrainedForeignId('draft_by');
            $table->dropColumn(['draft', 'draft_at']);
        });
    }
};
