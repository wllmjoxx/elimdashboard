<?php

namespace App\Modules\Landing\Console;

use App\Modules\Landing\Models\SiteSection;
use App\Modules\Landing\Support\LiveAutoSwitch;
use Illuminate\Console\Command;

/**
 * Automatic live mode: every few minutes, asks YouTube whether the linked
 * channel is live and shows or hides the stream on the homepage.
 */
class CheckLiveChannel extends Command
{
    protected $signature = 'landing:check-live';

    protected $description = 'Show the linked YouTube channel on the homepage while it is live';

    public function handle(LiveAutoSwitch $switch): int
    {
        $hero = SiteSection::query()->whereNull('church_id')->where('key', 'hero')->first();

        if ($hero === null || ! LiveAutoSwitch::watches($hero->content['live'] ?? [])) {
            $this->info('No YouTube channel or link to watch.');

            return self::SUCCESS;
        }

        if (! $switch->run($hero)) {
            $this->warn('YouTube could not be reached; nothing changed.');

            return self::SUCCESS;
        }

        $this->info(($hero->content['live']['is_live'] ?? false) ? 'Channel is live.' : 'Channel is not live.');

        return self::SUCCESS;
    }
}
