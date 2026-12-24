<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The Android app (APK) offered on the "Aplikasi" page. Only the newest
     * upload is kept.
     */
    public function up(): void
    {
        Schema::create('app_releases', function (Blueprint $table) {
            $table->id();
            $table->string('version', 30);
            $table->text('notes')->nullable();
            // Older apps must update before they continue.
            $table->boolean('required')->default(false);
            // Path on the private "local" disk; sent only by the download route.
            $table->string('path');
            $table->unsignedBigInteger('size');
            $table->unsignedInteger('downloads')->default(0);
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_releases');
    }
};
