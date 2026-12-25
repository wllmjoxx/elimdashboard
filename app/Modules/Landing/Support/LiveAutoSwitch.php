<?php

namespace App\Modules\Landing\Support;

use App\Modules\Landing\Models\SiteSection;

/**
 * Keeps the homepage stream in step with YouTube.
 *
 * Automatic mode watches the linked channel: a scheduled broadcast shows as
 * "Segera live", a running one plays, and it comes down once it ends.
 * Manual mode watches the pasted YouTube link the same way, so a pre-live
 * link can be set days ahead and turns live on its own.
 */
class LiveAutoSwitch
{
    public function __construct(private YoutubeChannel $youtube) {}

    /** Whether there is anything to watch. */
    public static function watches(array $live): bool
    {
        return self::pageUrl($live) !== null;
    }

    /**
     * Checks once and saves what changed. Returns false when YouTube could
     * not be asked (nothing is changed then).
     */
    public function run(SiteSection $hero): bool
    {
        $content = $hero->content;
        $live = $content['live'] ?? [];
        $auto = ($live['mode'] ?? 'manual') === 'auto';
        $page = self::pageUrl($live);

        if ($page === null) {
            return true;
        }

        $found = $this->youtube->check($page);

        if ($found === false) {
            return false;
        }

        $live['checked_at'] = now()->toIso8601String();
        $state = $found['state'] ?? null;
        // Manual mode keeps Admin's own title; automatic takes YouTube's.
        $title = $auto ? ($found['title'] ?? null) : (filled($live['title'] ?? null) ? $live['title'] : ($found['title'] ?? null));

        if ($state === 'live') {
            $same = ($live['is_live'] ?? false) && ($live['url'] ?? null) === $found['url'];

            $live = [
                ...$live,
                'url' => $found['url'],
                'title' => $title,
                'is_live' => true,
                'upcoming_at' => null,
                // A new broadcast gets a new start time, which also sends the push.
                'started_at' => $same ? ($live['started_at'] ?? now()->toIso8601String()) : now()->toIso8601String(),
            ];
        } elseif ($state === 'upcoming') {
            $live = [...$live, 'url' => $found['url'], 'title' => $title, 'is_live' => false, 'started_at' => null, 'upcoming_at' => $found['starts_at'] ?? now()->toIso8601String()];
        } elseif ($auto || $state === 'ended') {
            $live = [...$live, 'is_live' => false, 'started_at' => null, 'upcoming_at' => null];
        }

        // A new link: learn its shape, so the frame fits it.
        if (($live['url'] ?? null) !== ($content['live']['url'] ?? null) || ! array_key_exists('aspect', $live)) {
            $live['aspect'] = $this->youtube->aspect($live['url'] ?? null);
        }

        $content['live'] = $live;
        $hero->content = $content;
        $hero->save();

        return true;
    }

    /** The YouTube page to look at, or null when there is none. */
    private static function pageUrl(array $live): ?string
    {
        if (($live['mode'] ?? 'manual') === 'auto') {
            return YoutubeChannel::liveUrl($live['channel'] ?? null);
        }

        $id = LiveStream::videoId($live['url'] ?? null);

        return $id !== null ? 'https://www.youtube.com/watch?v='.$id : null;
    }
}
