<?php

namespace App\Modules\Mobile\Support;

use App\Modules\Announcements\Models\Announcement;
use App\Modules\Devotionals\Enums\DevotionalStatus;
use App\Modules\Devotionals\Models\Devotional;
use App\Modules\Events\Models\Event;
use App\Modules\Landing\Models\SiteSection;
use App\Modules\Landing\Support\LiveStream;
use App\Modules\Mobile\Jobs\SendPushNotification;
use App\Modules\Prayer\Enums\PrayerStatus;
use App\Modules\Prayer\Models\PrayerRequest;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Decides when content from other modules becomes a push message. Each
 * devotional, announcement and event is announced once, on the day it goes
 * live: right away when saved for today, or by the daily command when it
 * was scheduled ahead.
 */
class PushAnnouncer
{
    public function devotional(Devotional $devotional): void
    {
        $today = Devotional::today()->toDateString();

        if ($devotional->status !== DevotionalStatus::Published || $devotional->publish_date->toDateString() !== $today) {
            return;
        }

        $this->once('devotional', $devotional->id, fn () => SendPushNotification::dispatch(
            'devotionals',
            'Renungan hari ini: '.$devotional->title,
            Str::limit($devotional->scripture_ref.' · '.$devotional->excerpt(120), 170),
            ['type' => 'devotional', 'slug' => $devotional->slug],
            $devotional->church_id,
        ));
    }

    public function announcement(Announcement $announcement): void
    {
        $today = Announcement::today()->toDateString();
        $live = $announcement->is_published !== false
            && $announcement->published_on->toDateString() === $today
            && ($announcement->expires_on === null || $announcement->expires_on->toDateString() >= $today);

        if (! $live) {
            return;
        }

        $this->once('announcement', $announcement->id, fn () => SendPushNotification::dispatch(
            'announcements',
            'Pengumuman: '.$announcement->title,
            $announcement->excerpt(150),
            ['type' => 'announcement', 'slug' => $announcement->slug],
            $announcement->church_id,
        ));
    }

    public function event(Event $event): void
    {
        if ($event->is_published === false || $event->state() !== Event::UPCOMING) {
            return;
        }

        $when = $event->starts_at->locale('id')->translatedFormat('l, j F Y · H.i').' WIB';

        $this->once('event', $event->id, fn () => SendPushNotification::dispatch(
            'events',
            'Kegiatan baru: '.$event->title,
            Str::limit($when.(($place = $event->location ?? $event->platform()) ? " · {$place}" : ''), 170),
            ['type' => 'event', 'slug' => $event->slug],
            $event->church_id,
        ));
    }

    /**
     * "Sedang live": once each time Admin turns the homepage live stream on
     * (a new start time), to phones that keep the live topic on.
     */
    public function live(SiteSection $section): void
    {
        $live = $section->content['live'] ?? [];
        $before = $section->getOriginal('content')['live'] ?? [];

        if ($section->key !== 'hero' || ! LiveStream::isOn($live) || ($before['started_at'] ?? null) === ($live['started_at'] ?? null)) {
            return;
        }

        $title = trim((string) ($live['title'] ?? '')) ?: 'Ibadah sedang berlangsung';

        $this->once('live', (int) sprintf('%u', crc32($section->id.'|'.$live['started_at'])), fn () => SendPushNotification::dispatch(
            'live',
            'Sedang live: '.$title,
            'Tonton siaran langsung GGP Elim sekarang.',
            ['type' => 'live'],
            $section->church_id,
        ));
    }

    /**
     * Tells a member, without repeating the request, that Tim Doa prayed for it.
     */
    public function prayer(PrayerRequest $prayer): void
    {
        if ($prayer->user_id === null || ! $prayer->wasChanged('status')) {
            return;
        }

        $message = match ($prayer->status) {
            PrayerStatus::Prayed => 'Pokok doa Anda sudah didoakan oleh Tim Doa GGP Elim.',
            PrayerStatus::Answered => 'Pokok doa Anda ditandai terjawab. Puji Tuhan!',
            default => null,
        };

        if ($message === null) {
            return;
        }

        SendPushNotification::dispatch('prayer', 'Doa Anda', $message, ['type' => 'prayer'], userId: $prayer->user_id);
    }

    /**
     * Announce everything that goes live today but was saved earlier.
     *
     * @return int messages queued
     */
    public function scheduledForToday(): int
    {
        $count = 0;

        Devotional::query()->withoutGlobalScopes()
            ->where('status', DevotionalStatus::Published->value)
            ->whereDate('publish_date', Devotional::today()->toDateString())
            ->each(function (Devotional $devotional) use (&$count) {
                $count += (int) ! $this->logged('devotional', $devotional->id);
                $this->devotional($devotional);
            });

        Announcement::query()->withoutGlobalScopes()
            ->where('is_published', true)
            ->whereDate('published_on', Announcement::today()->toDateString())
            ->each(function (Announcement $announcement) use (&$count) {
                $count += (int) ! $this->logged('announcement', $announcement->id);
                $this->announcement($announcement);
            });

        return $count;
    }

    private function logged(string $type, int $id): bool
    {
        return DB::table('mobile_push_log')->where(['subject_type' => $type, 'subject_id' => $id])->exists();
    }

    /**
     * Run $send only the first time this subject is announced. The unique
     * index wins any race between two saves.
     */
    private function once(string $type, int $id, callable $send): void
    {
        if (! config('modules.mobile.push.enabled')) {
            return;
        }

        try {
            DB::table('mobile_push_log')->insert(['subject_type' => $type, 'subject_id' => $id, 'created_at' => now()]);
        } catch (QueryException) {
            return;
        }

        $send();
    }
}
