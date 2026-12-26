<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Announcements\Models\Announcement;
use App\Modules\AppDownload\Support\AppVersions;
use App\Modules\Core\Models\Church;
use App\Modules\Core\Support\Branding;
use App\Modules\Core\Support\Captcha;
use App\Modules\Core\Support\CurrentChurch;
use App\Modules\Core\Support\GoogleSignIn;
use App\Modules\Devotionals\Models\Devotional;
use App\Modules\Devotionals\Support\DevotionalFeed;
use App\Modules\Events\Models\Event;
use App\Modules\Events\Support\EventFeed;
use App\Modules\Gallery\Models\Album;
use App\Modules\Gallery\Models\AlbumPhoto;
use App\Modules\Gallery\Models\GallerySetting;
use App\Modules\Gallery\Support\GalleryFeed;
use App\Modules\Gallery\Support\InstagramFeed;
use App\Modules\Landing\Support\LandingContent;
use App\Modules\Prayer\Enums\PrayerCategory;
use App\Modules\Testimonies\Enums\TestimonyCategory;
use App\Modules\Testimonies\Support\TestimonyFeed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/**
 * Public content for the app, in the same shape the website renders (the
 * modules' Feed classes), so both always show the same thing.
 */
class ContentController extends Controller
{
    /**
     * What the app needs before its first screen: version gate, enabled
     * features, captcha key and form options.
     */
    public function config(Captcha $captcha): JsonResponse
    {
        $enabled = fn (string $module) => (bool) config("modules.{$module}.enabled", true);

        return response()->json([
            'app' => $this->appVersions(),
            'webUrl' => rtrim((string) config('app.url'), '/'),
            'features' => collect(['devotionals', 'events', 'announcements', 'gallery', 'testimonies', 'prayer', 'members'])
                ->mapWithKeys(fn (string $module) => [$module => $enabled($module)]),
            'captchaSiteKey' => $captcha->siteKey(),
            // The church's own logo, shown everywhere in the app.
            'logoUrl' => Branding::for(request()->user())['logoUrl'] ?? null,
            'logoIsLight' => Branding::logoIsLight(request()->user()),
            'logoThemed' => Branding::themed(request()->user()),
            'googleSignIn' => GoogleSignIn::enabled(),
            'churches' => Church::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'defaultChurchId' => Church::default()?->id,
            'prayer' => [
                'categories' => $this->options(PrayerCategory::cases()),
                'weeklyLimit' => (int) config('modules.prayer.member_weekly_limit'),
            ],
            'testimonies' => ['categories' => $this->options(TestimonyCategory::cases())],
        ]);
    }

    /**
     * The home screen: live stream, latest devotional, events, current
     * announcements, worship schedule and featured testimonies.
     */
    public function home(CurrentChurch $current, LandingContent $landing, DevotionalFeed $devotionals, EventFeed $events, TestimonyFeed $testimonies): JsonResponse
    {
        $key = 'mobile.home.'.($current->idForNewRecords() ?? 'all').'.'.($current->restricts() ? 'r' : 'u');

        $data = Cache::remember($key, (int) config('modules.mobile.home_cache_seconds'), function () use ($landing, $devotionals, $events, $testimonies) {
            $enabled = fn (string $module) => (bool) config("modules.{$module}.enabled", true);
            $sections = collect($landing->sections(['hero', 'contact', 'schedule']))->keyBy('key');
            $hero = $sections['hero']['content'] ?? [];

            return [
                'live' => $hero['live'] ?? ['is_live' => false, 'title' => null, 'url' => null, 'embed_url' => null],
                'hero' => [
                    'headline' => $hero['headline'] ?? null,
                    'subheadline' => $hero['subheadline'] ?? null,
                    'slides' => array_values($hero['slides'] ?? []),
                ],
                'devotional' => $enabled('devotionals') ? $devotionals->latest() : null,
                'events' => $enabled('events') ? $events->forHome() : [],
                'announcements' => $enabled('announcements')
                    ? Announcement::query()->live()->limit(3)->get()->map(fn (Announcement $item) => $this->announcementSummary($item))->values()
                    : [],
                'schedule' => $landing->scheduleGroups(),
                'testimonies' => $enabled('testimonies') ? array_slice($testimonies->forHome(), 0, 5) : [],
                'contact' => $sections['contact']['content'] ?? null,
                // Behind the next service on the app's Beranda.
                'coverUrl' => $sections['schedule']['content']['background_url']
                    ?? $hero['background_url']
                    ?? collect($hero['videos'] ?? [])->firstWhere('poster')['poster']
                    ?? null,
            ];
        });

        // The branch logo stands for the church wherever the app shows a
        // mark (e.g. the live stream's account). Per user, so not cached.
        $data['logoUrl'] = Branding::for(request()->user())['logoUrl'] ?? null;

        return response()->json($data);
    }

    public function devotionals(DevotionalFeed $feed): JsonResponse
    {
        return $this->paginated(
            Devotional::query()->live()->paginate((int) config('modules.devotionals.archive_per_page')),
            fn (Devotional $devotional) => $feed->present($devotional),
        );
    }

    public function devotional(string $slug, DevotionalFeed $feed): JsonResponse
    {
        $devotional = Devotional::query()->live()->where('slug', $slug)->firstOrFail();

        return response()->json(['data' => $feed->present($devotional, withBody: true)]);
    }

    public function events(Request $request, EventFeed $feed): JsonResponse
    {
        $present = fn (Event $event) => $feed->present($event);

        // A calendar asks for the days it shows.
        if ($request->filled('from')) {
            $range = $request->validate(['from' => ['required', 'date_format:Y-m-d']]) + $request->validate([
                'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from', 'before_or_equal:'.Carbon::parse((string) $request->query('from'))->addDays(62)->toDateString()],
            ]);

            return response()->json(['events' => Event::query()->published()->between($range['from'], $range['to'])->limit(200)->get()->map($present)->values()]);
        }

        return response()->json([
            'ongoing' => Event::query()->published()->ongoing()->get()->map($present)->values(),
            'upcoming' => Event::query()->published()->upcoming()->get()->map($present)->values(),
            'past' => Event::query()->published()->past()->limit((int) config('modules.events.past_limit'))->get()->map($present)->values(),
        ]);
    }

    public function event(string $slug, EventFeed $feed): JsonResponse
    {
        $event = Event::query()->published()->where('slug', $slug)->firstOrFail();

        return response()->json(['data' => $feed->present($event, withBody: true)]);
    }

    public function announcements(): JsonResponse
    {
        return $this->paginated(
            Announcement::query()->live()->paginate((int) config('modules.announcements.per_page')),
            fn (Announcement $announcement) => $this->announcementSummary($announcement),
        );
    }

    public function announcement(string $slug): JsonResponse
    {
        $announcement = Announcement::query()->live()->where('slug', $slug)->firstOrFail();

        return response()->json(['data' => [...$this->announcementSummary($announcement), 'body' => $announcement->body]]);
    }

    /**
     * Albums, Instagram posts, or both, following the source Admin chose.
     */
    public function albums(GalleryFeed $feed, InstagramFeed $instagram): JsonResponse
    {
        $setting = GallerySetting::current();

        if (! $setting->usesAlbums()) {
            return response()->json([
                'source' => 'instagram',
                'instagram' => [
                    'username' => $setting->instagram_username,
                    'profileUrl' => 'https://www.instagram.com/'.$setting->instagram_username.'/',
                    'posts' => $instagram->posts($setting),
                ],
                'data' => [],
                'meta' => null,
            ]);
        }

        $albums = Album::query()->visible()->whereHas('activePhotos')->with('cover')->withCount('activePhotos')->paginate(12);

        return response()->json([
            'source' => $setting->usesInstagram() ? 'both' : 'albums',
            'instagram' => $setting->usesInstagram() ? [
                'username' => $setting->instagram_username,
                'profileUrl' => 'https://www.instagram.com/'.$setting->instagram_username.'/',
                'posts' => $instagram->posts($setting),
            ] : null,
            ...$this->pageOf($albums, fn (Album $album) => $feed->album($album, $album->active_photos_count)),
        ]);
    }

    public function album(string $slug, GalleryFeed $feed): JsonResponse
    {
        $album = Album::query()->visible()->where('slug', $slug)->firstOrFail();
        $photos = $album->activePhotos()->get();

        return response()->json([
            'data' => $feed->album($album, $photos->count()),
            'photos' => $photos->map(fn (AlbumPhoto $photo) => $feed->photo($photo))->values(),
        ]);
    }

    /**
     * Tentang, Jadwal, Kontak and Kebijakan Privasi as landing sections.
     */
    public function page(string $page, LandingContent $landing): JsonResponse
    {
        $keys = match ($page) {
            'about' => ['about', 'pastor', 'mission'],
            'schedule' => ['schedule'],
            'contact' => ['contact'],
            default => ['privacy'],
        };

        $sections = $landing->sections($keys);
        abort_if($sections === [], 404);

        return response()->json([
            'sections' => $sections,
            'scheduleGroups' => $page === 'schedule' ? $landing->scheduleGroups() : [],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function announcementSummary(Announcement $announcement): array
    {
        return [
            'id' => $announcement->id,
            'title' => $announcement->title,
            'slug' => $announcement->slug,
            'excerpt' => $announcement->excerpt(),
            'isPinned' => $announcement->is_pinned,
            'date' => $announcement->published_on->toDateString(),
            'dateLabel' => $announcement->published_on->locale('id')->translatedFormat('l, j F Y'),
            'url' => route('announcements.public.show', $announcement->slug),
        ];
    }

    private function paginated(LengthAwarePaginator $paginator, callable $present): JsonResponse
    {
        return response()->json($this->pageOf($paginator, $present));
    }

    /**
     * @return array{data: list<mixed>, meta: array<string, int>}
     */
    private function pageOf(LengthAwarePaginator $paginator, callable $present): array
    {
        return [
            'data' => collect($paginator->items())->map($present)->values()->all(),
            'meta' => [
                'currentPage' => $paginator->currentPage(),
                'lastPage' => $paginator->lastPage(),
                'perPage' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    /**
     * @param  list<\BackedEnum&object>  $cases
     * @return list<array{value: string, label: string}>
     */
    private function options(array $cases): array
    {
        return array_map(fn ($case) => ['value' => $case->value, 'label' => $case->label()], $cases);
    }

    /**
     * Version gate: the env settings, raised by the APK uploaded in
     * Admin › Aplikasi HP when that module is installed.
     *
     * @return array{minVersion: string, latestVersion: string, storeUrls: array{android: ?string, ios: ?string}}
     */
    private function appVersions(): array
    {
        $versions = [
            'minVersion' => (string) config('modules.mobile.min_version'),
            'latestVersion' => (string) config('modules.mobile.latest_version'),
            'storeUrls' => [
                'android' => config('modules.mobile.store_urls.android'),
                'ios' => config('modules.mobile.store_urls.ios'),
            ],
        ];

        return class_exists(AppVersions::class) ? AppVersions::apply($versions) : $versions;
    }
}
