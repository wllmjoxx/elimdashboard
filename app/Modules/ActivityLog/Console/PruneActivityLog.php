<?php

namespace App\Modules\ActivityLog\Console;

use App\Modules\Core\Models\AuditLog;
use Illuminate\Console\Command;

class PruneActivityLog extends Command
{
    protected $signature = 'activity-log:prune';

    protected $description = 'Remove activity log entries older than the retention time';

    public function handle(): int
    {
        $days = max(30, (int) config('modules.activity-log.retention_days'));
        $removed = AuditLog::query()->where('created_at', '<', now()->subDays($days))->delete();
        $this->info("{$removed} entries removed.");

        return self::SUCCESS;
    }
}
