<?php

namespace App\Modules\Analytics\Console;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class PruneVisits extends Command
{
    protected $signature = 'analytics:prune';

    protected $description = 'Take names off older visits and remove the oldest ones';

    public function handle(): int
    {
        $named = DB::table('analytics_visits')
            ->whereNotNull('user_id')
            ->where('last_seen_at', '<', now()->subDays((int) config('modules.analytics.name_days')))
            ->update(['user_id' => null]);
        $removed = DB::table('analytics_visits')
            ->where('last_seen_at', '<', now()->subDays((int) config('modules.analytics.retention_days')))
            ->delete();

        $this->info("{$named} names taken off, {$removed} visits removed.");

        return self::SUCCESS;
    }
}
