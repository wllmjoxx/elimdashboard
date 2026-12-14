<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Phones that receive push notifications, signed in or not. A guest
     * device belongs to the default branch; a signed-in one to the
     * account's branch.
     */
    public function up(): void
    {
        Schema::create('mobile_devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('church_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('push_token')->unique();
            $table->string('platform', 10);
            $table->string('app_version', 20)->nullable();
            $table->boolean('notify_devotionals')->default(true);
            $table->boolean('notify_announcements')->default(true);
            $table->boolean('notify_events')->default(true);
            $table->boolean('notify_prayer')->default(true);
            // Personal messages about the person's service team (schedules, swaps, leave, attendance).
            $table->boolean('notify_service')->default(true);
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();

            $table->index(['church_id', 'user_id']);
        });

        // What has been announced already, so an edit never sends twice.
        Schema::create('mobile_push_log', function (Blueprint $table) {
            $table->id();
            $table->string('subject_type', 40);
            $table->unsignedBigInteger('subject_id');
            $table->unsignedInteger('recipients')->default(0);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['subject_type', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_push_log');
        Schema::dropIfExists('mobile_devices');
    }
};
