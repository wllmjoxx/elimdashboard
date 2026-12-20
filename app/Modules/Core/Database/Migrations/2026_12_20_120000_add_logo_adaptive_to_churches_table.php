<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('churches', function (Blueprint $table) {
            // Recolor the logo for the theme: white parts turn dark on a
            // light page, black parts turn white on a dark page.
            $table->boolean('logo_adaptive')->default(true)->after('favicon');
        });
    }

    public function down(): void
    {
        Schema::table('churches', function (Blueprint $table) {
            $table->dropColumn('logo_adaptive');
        });
    }
};
