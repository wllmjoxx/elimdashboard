<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('backup_settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedTinyInteger('every_hours')->default(6);
            $table->timestamps();
        });

        // When a copy was made, by whom, and where it was sent.
        Schema::create('backup_runs', function (Blueprint $table) {
            $table->id();
            // Empty: made by itself.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('automatic');
            $table->string('result', 20);
            $table->string('sent_to', 500)->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->timestamp('created_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('backup_runs');
        Schema::dropIfExists('backup_settings');
    }
};
