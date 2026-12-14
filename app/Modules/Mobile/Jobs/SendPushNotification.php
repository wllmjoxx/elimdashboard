<?php

namespace App\Modules\Mobile\Jobs;

use App\Modules\Mobile\Models\MobileDevice;
use App\Modules\Mobile\Support\ExpoPush;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/**
 * One push message to the phones of a branch (or of one account) that keep
 * the topic switched on. Runs on the queue so saving in the admin panel
 * never waits for Expo.
 */
class SendPushNotification implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [30, 120];

    /**
     * @param  array<string, mixed>  $data
     */
    public function __construct(
        public readonly string $topic,
        public readonly string $title,
        public readonly string $body,
        public readonly array $data = [],
        public readonly ?int $churchId = null,
        public readonly ?int $userId = null,
    ) {}

    public function handle(ExpoPush $push): void
    {
        MobileDevice::query()
            ->where("notify_{$this->topic}", true)
            ->when($this->userId !== null, fn ($query) => $query->where('user_id', $this->userId))
            ->when($this->userId === null && $this->churchId !== null, fn ($query) => $query->where('church_id', $this->churchId))
            ->select(['id', 'push_token'])
            ->chunkById(500, fn ($devices) => $push->send($devices->pluck('push_token')->all(), $this->title, $this->body, $this->data));
    }
}
