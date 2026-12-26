<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Months whose services were all removed after publishing stayed "Terbit".
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('schedule_rosters')
            ->where('status', '!=', 'draft')
            ->whereNotExists(fn ($query) => $query->from('schedule_events')->whereColumn('schedule_events.roster_id', 'schedule_rosters.id'))
            ->update([
                'status' => 'draft',
                'published_at' => null,
                'submitted_at' => null,
                'leader_approved_by' => null,
                'leader_approved_at' => null,
                'coordinator_approved_by' => null,
                'coordinator_approved_at' => null,
                'rejected_by' => null,
                'rejection_note' => null,
            ]);
    }

    public function down(): void
    {
        // What the status was is not known any more.
    }
};
