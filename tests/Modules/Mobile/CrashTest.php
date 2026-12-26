<?php

namespace Tests\Modules\Mobile;

use App\Modules\ActivityLog\Support\Presenter;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;

class CrashTest extends MobileTestCase
{
    /**
     * @param  array<string, mixed>  $changes
     * @return array<string, mixed>
     */
    private function crash(array $changes = []): array
    {
        return [
            'code' => 'AB12C',
            'screen' => '/tim/[id]',
            'message' => 'TypeError: undefined is not an object',
            'stack' => 'at Tim (index.android.bundle:1:2)',
            'version' => '1.3.8',
            'model' => 'samsung SM-A546E',
            'os' => 'Android 15',
            ...$changes,
        ];
    }

    public function test_a_broken_page_is_kept_in_the_activity_log(): void
    {
        $user = $this->user(Role::Admin);

        $this->postJson('/api/v1/galat', $this->crash(), $this->tokenFor($user))->assertNoContent();

        $log = AuditLog::query()->where('action', 'mobile.crashed')->sole();
        $this->assertSame($user->id, $log->user_id);
        $shown = app(Presenter::class)->present($log);
        $this->assertSame('Halaman aplikasi HP bermasalah', $shown['action']);
        $this->assertStringContainsString('/tim/[id], kode AB12C', $shown['detail']);
        $this->assertStringContainsString('undefined is not an object', $shown['detail']);
    }

    public function test_guests_can_report_but_only_short_plain_values(): void
    {
        $this->postJson('/api/v1/galat', $this->crash())->assertNoContent();

        foreach ([
            ['screen' => 'https://jahat.example'],
            ['message' => str_repeat('x', 301)],
            ['stack' => str_repeat('x', 1501)],
            ['code' => '<b>'],
        ] as $bad) {
            $this->postJson('/api/v1/galat', $this->crash($bad))->assertUnprocessable();
        }

        $this->assertSame(1, AuditLog::query()->where('action', 'mobile.crashed')->count());
    }

    public function test_reports_are_limited(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/galat', $this->crash())->assertNoContent();
        }

        $this->postJson('/api/v1/galat', $this->crash())->assertTooManyRequests();
    }
}
