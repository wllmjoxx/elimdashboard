<?php

namespace App\Modules\Presenter\Support;

use App\Modules\Core\Models\AuditLog;
use App\Modules\Presenter\Notifications\ActivityNotice;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Notification;

/**
 * Writes the module's history (audit log). Steps that give something away
 * are also emailed to every approver, so a copy exists outside the server.
 */
class History
{
    /**
     * Action => what "Riwayat" shows.
     */
    public const LABELS = [
        'presenter.branch.requested' => 'Mendaftarkan cabang',
        'presenter.branch.approved' => 'Menyetujui cabang',
        'presenter.branch.rejected' => 'Menolak cabang',
        'presenter.license.requested' => 'Mengajukan lisensi',
        'presenter.license.approved' => 'Menyetujui lisensi',
        'presenter.license.rejected' => 'Menolak lisensi',
        'presenter.license.renewed' => 'Memperpanjang lisensi',
        'presenter.license.revoked' => 'Mencabut lisensi',
        'presenter.license.pic' => 'Mengganti PIC',
        'presenter.level.requested' => 'Mengajukan level',
        'presenter.level.approved' => 'Menyetujui level',
        'presenter.level.rejected' => 'Menolak level',
        'presenter.level.seeded' => 'Mengatur level dari server',
        'presenter.church.verified' => 'Memverifikasi gereja',
        'presenter.church.rejected' => 'Menolak data gereja',
        'presenter.plan.updated' => 'Mengubah paket',
        'presenter.settings.updated' => 'Mengubah pengaturan',
        'presenter.key.viewed' => 'Melihat kode lisensi',
        'presenter.invoice.paid' => 'Pembayaran diterima',
    ];

    /**
     * Shown under Lisensi Cabang › Riwayat.
     */
    public const BRANCH_PREFIXES = ['presenter.branch.', 'presenter.license.', 'presenter.level.'];

    public function __construct(private readonly Access $access) {}

    /**
     * @param  array<string, mixed>  $details
     */
    public function record(string $action, ?Model $subject, string $about, array $details = [], bool $tellApprovers = false): void
    {
        // Names are copied: the accounts may be removed later.
        $actor = auth()->user()?->name ?? 'Server';

        AuditLog::record($action, $subject, ['about' => $about, 'actor' => $actor, ...$details]);

        if ($tellApprovers) {
            Notification::send($this->access->approvers(), new ActivityNotice(self::LABELS[$action] ?? $action, $about, $actor));
        }
    }
}
