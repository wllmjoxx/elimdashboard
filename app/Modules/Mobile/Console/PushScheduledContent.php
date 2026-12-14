<?php

namespace App\Modules\Mobile\Console;

use App\Modules\Mobile\Support\PushAnnouncer;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('mobile:push-scheduled')]
#[Description('Send push notifications for devotionals and announcements that go live today')]
class PushScheduledContent extends Command
{
    public function handle(PushAnnouncer $announcer): int
    {
        $this->info($announcer->scheduledForToday().' notifikasi dikirim ke antrean.');

        return self::SUCCESS;
    }
}
