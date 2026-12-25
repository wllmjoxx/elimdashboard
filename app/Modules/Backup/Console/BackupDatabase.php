<?php

namespace App\Modules\Backup\Console;

use App\Modules\Backup\Support\Backups;
use Illuminate\Console\Command;

class BackupDatabase extends Command
{
    protected $signature = 'backup:database {--automatic : Dijalankan jadwal, bukan orang}';

    protected $description = 'Cadangkan database ke ZIP berpassword, simpan di server, dan kirim ke email';

    public function handle(Backups $backups): int
    {
        ['result' => $result, 'file' => $file, 'size' => $size] = $backups->make(automatic: (bool) $this->option('automatic'));
        $kept = "Tersimpan: storage/app/private/backups/{$file} (".round($size / 1048576, 1).' MB)';

        match ($result) {
            Backups::NO_PASSWORD => $this->error('Isi BACKUP_PASSWORD di .env, minimal 12 karakter.'),
            Backups::FAILED => $this->error('Cadangan gagal. Lihat storage/logs.'),
            Backups::NOT_SENT => $this->error("{$kept}, tetapi email gagal dikirim. Lihat storage/logs."),
            Backups::NO_EMAIL => $this->info("{$kept}. BACKUP_EMAIL belum diisi, jadi tidak dikirim."),
            Backups::SENT => $this->info("{$kept}, dan terkirim ke email."),
        };

        return in_array($result, [Backups::SENT, Backups::NO_EMAIL], true) ? self::SUCCESS : self::FAILURE;
    }
}
