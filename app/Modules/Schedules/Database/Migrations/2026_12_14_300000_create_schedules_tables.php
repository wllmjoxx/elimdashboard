<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Positions a team fills at each service (e.g. Operator Slide).
        Schema::create('schedule_positions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->unsignedSmallInteger('default_slots')->default(1);
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamps();
        });

        // One month of a team's schedule.
        Schema::create('schedule_rosters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->date('month');
            $table->string('status', 20)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('leader_approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('leader_approved_at')->nullable();
            $table->foreignId('coordinator_approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('coordinator_approved_at')->nullable();
            $table->foreignId('rejected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('rejection_note', 1000)->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->unique(['team_id', 'month']);
        });

        // A service in the month, with when servants must be at church.
        Schema::create('schedule_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('roster_id')->constrained('schedule_rosters')->cascadeOnDelete();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->dateTime('starts_at');
            $table->dateTime('rehearsal_at')->nullable();
            // Arriving after this counts as late.
            $table->dateTime('arrive_by');
            $table->string('notes', 500)->nullable();
            $table->timestamps();

            $table->index(['team_id', 'starts_at']);
        });

        Schema::create('schedule_event_positions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('schedule_events')->cascadeOnDelete();
            $table->foreignId('position_id')->constrained('schedule_positions')->cascadeOnDelete();
            $table->unsignedSmallInteger('needed')->default(1);

            $table->unique(['event_id', 'position_id']);
        });

        Schema::create('schedule_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('schedule_events')->cascadeOnDelete();
            $table->foreignId('position_id')->constrained('schedule_positions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('assigned');
            // Set when this duty came from someone else through a swap.
            $table->foreignId('swapped_from_id')->nullable()->constrained('schedule_assignments')->nullOnDelete();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });

        Schema::create('schedule_swaps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->foreignId('assignment_id')->constrained('schedule_assignments')->cascadeOnDelete();
            $table->foreignId('requester_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('target_user_id')->constrained('users')->cascadeOnDelete();
            // When set, the two trade duties; otherwise the target covers.
            $table->foreignId('target_assignment_id')->nullable()->constrained('schedule_assignments')->nullOnDelete();
            $table->string('status', 20)->default('pending');
            $table->string('message', 500)->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();
        });

        Schema::create('schedule_leaves', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            $table->date('ends_on');
            $table->string('reason', 1000);
            $table->string('status', 20)->default('pending');
            // Sent after the team's deadline before the month's schedule.
            $table->boolean('is_late')->default(false);
            // Sent on the day of a duty (or within the team's hours).
            $table->boolean('is_sudden')->default(false);
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('review_note', 1000)->nullable();
            $table->timestamps();

            $table->index(['team_id', 'starts_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('schedule_leaves');
        Schema::dropIfExists('schedule_swaps');
        Schema::dropIfExists('schedule_assignments');
        Schema::dropIfExists('schedule_event_positions');
        Schema::dropIfExists('schedule_events');
        Schema::dropIfExists('schedule_rosters');
        Schema::dropIfExists('schedule_positions');
    }
};
