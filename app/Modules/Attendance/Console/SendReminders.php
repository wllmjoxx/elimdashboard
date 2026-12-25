<?php

namespace App\Modules\Attendance\Console;

use App\Modules\Attendance\Support\Reminders;
use Illuminate\Console\Command;

class SendReminders extends Command
{
    protected $signature = 'attendance:remind';

    protected $description = 'Send duty reminders ("Konfirmasi hadir") and "absen dibuka" notices';

    public function handle(Reminders $reminders): int
    {
        $this->info($reminders->run().' pengingat dikirim.');

        return self::SUCCESS;
    }
}
