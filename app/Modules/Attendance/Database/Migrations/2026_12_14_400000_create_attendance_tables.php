<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Where check-in counts: near the church (GPS) or on its WiFi (public IP).
        Schema::create('attendance_sites', function (Blueprint $table) {
            $table->id();
            $table->foreignId('church_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->unsignedSmallInteger('radius_m')->default(50);
            $table->unsignedSmallInteger('max_accuracy_m')->default(50);
            // Public IP addresses (or CIDR ranges) of the church WiFi.
            $table->json('wifi_ips')->nullable();
            $table->timestamps();
        });

        Schema::create('attendance_checkins', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assignment_id')->unique()->constrained('schedule_assignments')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('checked_in_at');
            // gps, wifi or manual (set by a leader).
            $table->string('method', 10);
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->unsignedInteger('accuracy_m')->nullable();
            $table->unsignedInteger('distance_m')->nullable();
            $table->string('ip', 45)->nullable();
            $table->unsignedInteger('late_minutes')->default(0);
            $table->foreignId('corrected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('correction_note', 500)->nullable();
            $table->timestamps();
        });

        // "Siap bertugas": the servant saw the coming duty.
        Schema::create('attendance_confirmations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assignment_id')->unique()->constrained('schedule_assignments')->cascadeOnDelete();
            $table->timestamp('confirmed_at');
            $table->string('via', 10);
        });

        // One row per reminder sent, so none goes out twice.
        Schema::create('attendance_reminders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assignment_id')->constrained('schedule_assignments')->cascadeOnDelete();
            $table->string('kind', 30);
            $table->timestamp('created_at')->nullable();

            $table->unique(['assignment_id', 'kind']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_reminders');
        Schema::dropIfExists('attendance_confirmations');
        Schema::dropIfExists('attendance_checkins');
        Schema::dropIfExists('attendance_sites');
    }
};
