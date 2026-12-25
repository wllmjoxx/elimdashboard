<?php

namespace App\Modules\Landing\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Finds out whether a YouTube channel is live right now, without an API key:
 * the channel's /live page points (canonical link) at the running broadcast
 * and says "isLiveNow" while it is on air.
 */
class YoutubeChannel
{
    /**
     * The channel's /live page for what Admin typed: a channel link, an
     *
     * @handle link or a bare @handle. Null when it is not a channel.
     */
    public static function liveUrl(?string $channel): ?string
    {
        $channel = trim((string) $channel);

        if (preg_match('/^@[A-Za-z0-9._-]{3,100}$/', $channel)) {
            return 'https://www.youtube.com/'.$channel.'/live';
        }

        $parts = parse_url($channel);
        $host = strtolower(preg_replace('/^(www\.|m\.)/', '', $parts['host'] ?? ''));

        if (($parts['scheme'] ?? '') !== 'https' || $host !== 'youtube.com') {
            return null;
        }

        $path = $parts['path'] ?? '';

        if (preg_match('#^/(@[A-Za-z0-9._-]{3,100}|channel/UC[A-Za-z0-9_-]{22}|c/[A-Za-z0-9._-]{1,100}|user/[A-Za-z0-9._-]{1,100})#', $path, $match)) {
            return 'https://www.youtube.com/'.$match[1].'/live';
        }

        return null;
    }

    /**
     * What a channel's /live page or a video page shows: the broadcast and
     * whether it is live, scheduled ("upcoming"), over, or a plain video.
     * Null when the page points at no video (channel not live, no stream
     * scheduled). Throws when YouTube could not be asked, so a glitch never
     * switches a running stream off.
     *
     * @return array{url: string, title: string|null, state: 'live'|'upcoming'|'ended'|'video', starts_at: string|null}|null
     */
    public function inspect(string $pageUrl): ?array
    {
        $html = Http::timeout(15)
            ->withHeaders([
                'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
                'Accept-Language' => 'id-ID,id;q=0.9,en;q=0.8',
                // Skip the cookie consent page shown to some regions.
                'Cookie' => 'CONSENT=YES+1; SOCS=CAI',
            ])
            ->get($pageUrl)
            ->throw()
            ->body();

        if (! preg_match('#<link rel="canonical" href="https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})"#', $html, $video)) {
            return null;
        }

        $title = null;

        if (preg_match('#<meta name="title" content="([^"]*)"#', $html, $match)) {
            $title = trim(html_entity_decode($match[1], ENT_QUOTES | ENT_HTML5)) ?: null;
        }

        $startsAt = null;

        if (preg_match('#"scheduledStartTime":"(\d{9,11})"#', $html, $match)) {
            $startsAt = Carbon::createFromTimestamp((int) $match[1])->toIso8601String();
        } elseif (preg_match('#"liveBroadcastDetails":\{[^}]*"startTimestamp":"([^"]+)"#', $html, $match)) {
            $startsAt = Carbon::parse($match[1])->toIso8601String();
        }

        $state = match (true) {
            str_contains($html, '"isLiveNow":true') => 'live',
            (bool) preg_match('#"liveBroadcastDetails":\{[^}]*"endTimestamp"#', $html) => 'ended',
            str_contains($html, '"isUpcoming":true') || ($startsAt !== null && str_contains($html, '"liveBroadcastDetails"')) => 'upcoming',
            default => 'video',
        };

        return [
            'url' => 'https://www.youtube.com/watch?v='.$video[1],
            'title' => $title !== null ? mb_substr($title, 0, 120) : null,
            'state' => $state,
            'starts_at' => $state === 'upcoming' ? $startsAt : null,
        ];
    }

    /**
     * inspect(), with false when YouTube could not be asked.
     *
     * @return array{url: string, title: string|null, state: string, starts_at: string|null}|null|false
     */
    public function check(string $pageUrl): array|null|false
    {
        try {
            return $this->inspect($pageUrl);
        } catch (Throwable) {
            return false;
        }
    }

    /**
     * Width / height of a YouTube video (16:9 for most, 9:16 for upright
     * streams), from YouTube's public oEmbed. Null when unknown.
     */
    public function aspect(?string $url): ?float
    {
        $id = LiveStream::videoId($url);

        if ($id === null) {
            return null;
        }

        try {
            $data = Http::timeout(8)
                ->get('https://www.youtube.com/oembed', ['url' => $url, 'format' => 'json'])
                ->throw()
                ->json();
        } catch (Throwable) {
            return null;
        }

        $width = (float) ($data['width'] ?? 0);
        $height = (float) ($data['height'] ?? 0);

        return $width > 0 && $height > 0 ? round(max(0.4, min(2.5, $width / $height)), 4) : null;
    }
}
