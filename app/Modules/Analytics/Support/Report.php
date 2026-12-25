<?php

namespace App\Modules\Analytics\Support;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Numbers for the statistics page: who is here now, and how the chosen
 * days, weeks or months went, next to the ones before.
 */
class Report
{
    public const PERIODS = ['today', 'daily', 'weekly', 'monthly'];

    public const CHANNELS = ['web', 'app'];

    private ?string $channel = null;

    /**
     * @return list<array<string, mixed>>
     */
    public function online(?string $channel = null): array
    {
        return DB::table('analytics_visits as v')
            ->leftJoin('users as u', 'u.id', '=', 'v.user_id')
            ->when($channel, fn (Builder $query) => $query->where('v.channel', $channel))
            ->where('v.last_seen_at', '>=', now()->subSeconds((int) config('modules.analytics.online_seconds')))
            ->orderByDesc('v.started_at')
            ->limit(200)
            ->get(['v.*', 'u.name', 'u.email'])
            ->map(fn (object $row) => [
                'id' => (int) $row->id,
                // Half of each is starred out before it leaves the server.
                'name' => self::mask($row->name),
                'email' => self::mask($row->email),
                'channel' => $row->channel,
                'version' => $row->app_version,
                'page' => $row->page,
                'title' => $row->page_title,
                'views' => (int) $row->views,
                'startedAt' => CarbonImmutable::parse($row->started_at, 'UTC')->toIso8601String(),
                'source' => $row->source,
                'device' => $row->device,
                'model' => $row->model,
                'os' => $row->os,
                'browser' => $row->browser,
                'screen' => $row->screen,
                'language' => $row->language,
                'timezone' => $row->timezone,
                'network' => $row->network,
                'country' => $row->country,
                'region' => $row->region,
                'city' => $row->city,
            ])
            ->all();
    }

    /** Accounts and guests, not devices: one person may be on two. */
    public function onlinePeople(?string $channel = null): int
    {
        return DB::table('analytics_visits')
            ->when($channel, fn (Builder $query) => $query->where('channel', $channel))
            ->where('last_seen_at', '>=', now()->subSeconds((int) config('modules.analytics.online_seconds')))
            ->distinct()
            ->count('person');
    }

    /**
     * "Andrew Wijaya" as "And*** Wij***", "andrew@mail.com" as
     *
     * "and***@mail.com": enough to recognise, not enough to copy.
     */
    public static function mask(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        [$text, $domain] = array_pad(explode('@', $value, 2), 2, null);
        $masked = implode(' ', array_map(function (string $word): string {
            $length = mb_strlen($word);
            $shown = intdiv($length, 2);

            return mb_substr($word, 0, $shown).str_repeat('*', $length - $shown);
        }, explode(' ', $text)));

        return $domain === null ? $masked : "{$masked}@{$domain}";
    }

    /**
     * @return array<string, mixed>
     */
    public function period(string $period, ?string $channel = null): array
    {
        $this->channel = $channel;
        $buckets = $this->buckets($period);
        [$from, $to] = [$buckets[0]['from'], end($buckets)['to']];
        // The time before, as long as what has passed of this one.
        $length = min($to->getTimestamp(), now()->getTimestamp()) - $from->getTimestamp();
        $previous = $this->summary($from->subSeconds($length), $from);

        return [
            'summary' => $this->summary($from, $to),
            'previous' => $previous,
            'series' => $this->series($buckets),
            'pages' => $this->pages($from, $to),
            'sources' => $this->top('source', $from, $to),
            'places' => $this->places($from, $to),
            'devices' => $this->top('device', $from, $to),
            'models' => $this->top('model', $from, $to),
            'systems' => $this->top('os', $from, $to),
            'browsers' => $this->top('browser', $from, $to),
            'versions' => $this->top('app_version', $from, $to),
            'channels' => $this->top('channel', $from, $to),
        ];
    }

    /**
     * Hours of today, or the last 30 days, 12 weeks or 12 months.
     *
     * @return non-empty-list<array{label: string, from: CarbonImmutable, to: CarbonImmutable}>
     */
    private function buckets(string $period): array
    {
        $now = CarbonImmutable::now((string) config('modules.analytics.timezone'))->locale('id');

        $make = fn (int $count, callable $start, callable $next, string $format) => array_map(function (int $i) use ($start, $next, $format): array {
            $from = $start($i);

            return ['label' => $from->translatedFormat($format), 'from' => $from, 'to' => $next($from)];
        }, range(0, $count - 1));

        return match ($period) {
            'daily' => $make(30, fn (int $i) => $now->startOfDay()->subDays(29 - $i), fn (CarbonImmutable $d) => $d->addDay(), 'D, j M'),
            'weekly' => $make(12, fn (int $i) => $now->startOfWeek(CarbonImmutable::MONDAY)->subWeeks(11 - $i), fn (CarbonImmutable $d) => $d->addWeek(), 'j M'),
            'monthly' => $make(12, fn (int $i) => $now->startOfMonth()->subMonthsNoOverflow(11 - $i), fn (CarbonImmutable $d) => $d->addMonthNoOverflow(), 'M Y'),
            default => $make(24, fn (int $i) => $now->startOfDay()->addHours($i), fn (CarbonImmutable $d) => $d->addHour(), 'H.i'),
        };
    }

    private function visits(CarbonImmutable $from, CarbonImmutable $to): Builder
    {
        return DB::table('analytics_visits')
            ->when($this->channel, fn (Builder $query) => $query->where('channel', $this->channel))
            ->where('started_at', '>=', $from->utc())
            ->where('started_at', '<', $to->utc());
    }

    /**
     * @return array{visitors: int, visits: int, views: int, seconds: int, engaged: int, perVisit: float}
     */
    private function summary(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $row = $this->visits($from, $to)
            ->selectRaw('count(distinct person) as visitors, count(*) as visits, coalesce(sum(views), 0) as views, coalesce(avg(seconds), 0) as seconds')
            ->selectRaw('coalesce(sum(case when seconds > 10 then 1 else 0 end), 0) as engaged')
            ->first();
        $visits = (int) ($row->visits ?? 0);

        return [
            'visitors' => (int) ($row->visitors ?? 0),
            'visits' => $visits,
            'views' => (int) ($row->views ?? 0),
            'seconds' => (int) round((float) ($row->seconds ?? 0)),
            // Percent of visits longer than ten seconds.
            'engaged' => $visits > 0 ? (int) round((int) $row->engaged / $visits * 100) : 0,
            'perVisit' => $visits > 0 ? round((int) $row->views / $visits, 1) : 0.0,
        ];
    }

    /**
     * One query for all bars, in SQL every database understands.
     *
     * @param  non-empty-list<array{label: string, from: CarbonImmutable, to: CarbonImmutable}>  $buckets
     * @return list<array{label: string, visitors: int, visits: int, views: int, future: bool}>
     */
    private function series(array $buckets): array
    {
        $query = $this->visits($buckets[0]['from'], end($buckets)['to']);

        foreach ($buckets as $i => $bucket) {
            $range = [$bucket['from']->utc()->toDateTimeString(), $bucket['to']->utc()->toDateTimeString()];
            $query->selectRaw("count(distinct case when started_at >= ? and started_at < ? then person end) as p{$i}", $range)
                ->selectRaw("coalesce(sum(case when started_at >= ? and started_at < ? then 1 else 0 end), 0) as k{$i}", $range)
                ->selectRaw("coalesce(sum(case when started_at >= ? and started_at < ? then views else 0 end), 0) as h{$i}", $range);
        }

        $row = $query->first();

        return array_map(fn (int $i) => [
            'label' => $buckets[$i]['label'],
            'visitors' => (int) ($row->{"p{$i}"} ?? 0),
            'visits' => (int) ($row->{"k{$i}"} ?? 0),
            'views' => (int) ($row->{"h{$i}"} ?? 0),
            'future' => $buckets[$i]['from']->isFuture(),
        ], array_keys($buckets));
    }

    /**
     * Devices are counted once each, everything else once per person.
     *
     * @return list<array{label: string, count: int}>
     */
    private function top(string $column, CarbonImmutable $from, CarbonImmutable $to): array
    {
        return $this->visits($from, $to)
            ->whereNotNull($column)
            ->select($column.' as label')
            ->selectRaw('count(distinct '.(in_array($column, ['source', 'channel'], true) ? 'person' : 'visitor').') as total')
            ->groupBy($column)
            ->orderByDesc('total')
            ->orderBy('label')
            ->limit(8)
            ->get()
            ->map(fn (object $row) => ['label' => (string) $row->label, 'count' => (int) $row->total])
            ->all();
    }

    /**
     * @return list<array{country: string|null, region: string|null, city: string|null, count: int}>
     */
    private function places(CarbonImmutable $from, CarbonImmutable $to): array
    {
        return $this->visits($from, $to)
            ->whereNotNull('country')
            ->select('country', 'region', 'city')
            ->selectRaw('count(distinct person) as total')
            ->groupBy('country', 'region', 'city')
            ->orderByDesc('total')
            ->limit(8)
            ->get()
            ->map(fn (object $row) => ['country' => $row->country, 'region' => $row->region, 'city' => $row->city, 'count' => (int) $row->total])
            ->all();
    }

    /**
     * @return list<array{page: string, title: string|null, count: int, seconds: int}>
     */
    private function pages(CarbonImmutable $from, CarbonImmutable $to): array
    {
        return DB::table('analytics_views')
            // App screens are kept as "app:/...".
            ->when($this->channel, fn (Builder $query) => $query->where('page', $this->channel === 'app' ? 'like' : 'not like', 'app:%'))
            ->where('viewed_at', '>=', $from->utc())
            ->where('viewed_at', '<', $to->utc())
            ->select('page')
            ->selectRaw('max(page_title) as title, count(*) as total, coalesce(avg(seconds), 0) as seconds')
            ->groupBy('page')
            ->orderByDesc('total')
            ->orderBy('page')
            ->limit(10)
            ->get()
            ->map(fn (object $row) => ['page' => (string) $row->page, 'title' => $row->title, 'count' => (int) $row->total, 'seconds' => (int) round((float) $row->seconds)])
            ->all();
    }
}
