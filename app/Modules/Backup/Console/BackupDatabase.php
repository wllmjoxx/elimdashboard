<?php

namespace App\Modules\Backup\Console;

use App\Models\User;
use App\Modules\Backup\Notifications\DatabaseBackup;
use App\Modules\Backup\Support\Dump;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Notifications\StaffAlert;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;
use ZipArchive;

class BackupDatabase extends Command
{
    protected $signature = 'backup:database';

    protected $description = 'Cadangkan database ke ZIP berpassword, simpan di server, dan kirim ke email';

    public function handle(Dump $dump): int
    {
        $password = (string) config('modules.backup.password');

        if (mb_strlen($password) < 12) {
            $this->error('Isi BACKUP_PASSWORD di .env, minimal 12 karakter.');

            return self::FAILURE;
        }

        $folder = storage_path('app/private/backups');
        File::ensureDirectoryExists($folder, 0700);
        $name = 'ggp-elim-'.now('Asia/Jakarta')->format('Ymd-Hi').'-'.Str::lower(Str::random(6));
        $sql = "{$folder}/{$name}.sql";
        $zip = "{$folder}/{$name}.zip";

        try {
            $dump->write($sql, (array) config('modules.backup.without_rows'));
            $this->lock($sql, $zip, $password);
            $size = (int) filesize($zip);
            $this->tidy($folder);
        } catch (Throwable $error) {
            File::delete($zip);
            report($error);
            $this->warnSuperadmins();
            $this->error('Cadangan gagal. Lihat storage/logs.');

            return self::FAILURE;
        } finally {
            // The readable copy never stays.
            File::delete($sql);
        }

        try {
            $sent = $this->mail($zip, $size);
        } catch (Throwable $error) {
            // The copy on the server is good: keep it.
            report($error);
            $this->warnSuperadmins();
            $this->error("Cadangan tersimpan sebagai {$name}.zip, tetapi email gagal dikirim. Lihat storage/logs.");

            return self::FAILURE;
        }

        $this->info("Tersimpan: storage/app/private/backups/{$name}.zip (".round($size / 1048576, 1).' MB)'.($sent ? ', dan terkirim ke email.' : '. BACKUP_EMAIL belum diisi, jadi tidak dikirim.'));

        return self::SUCCESS;
    }

    private function lock(string $sql, string $path, string $password): void
    {
        $zip = new ZipArchive;
        $done = $zip->open($path, ZipArchive::CREATE | ZipArchive::EXCL) === true
            && $zip->setPassword($password)
            && $zip->addFile($sql, basename($sql))
            && $zip->setEncryptionName(basename($sql), ZipArchive::EM_AES_256)
            && $zip->close();

        if (! $done) {
            throw new RuntimeException('Backup: the ZIP cannot be made.');
        }

        chmod($path, 0600);
    }

    private function mail(string $zip, int $size): bool
    {
        $to = array_values(array_filter(array_map('trim', explode(',', (string) config('modules.backup.email')))));

        if ($to === []) {
            return false;
        }

        $fits = $size <= (int) config('modules.backup.max_mail_mb') * 1048576;
        Notification::route('mail', $to)->notifyNow(new DatabaseBackup(basename($zip), $size, $fits ? $zip : null));

        return true;
    }

    private function tidy(string $folder): void
    {
        collect(File::glob($folder.'/ggp-elim-*.zip'))
            ->sortByDesc(fn (string $file) => basename($file))
            ->skip(max(1, (int) config('modules.backup.keep')))
            ->each(fn (string $file) => File::delete($file));
    }

    /** A backup that silently stopped is found out only when it is needed. */
    private function warnSuperadmins(): void
    {
        rescue(fn () => Notification::send(
            User::query()->whereHas('roles', fn ($role) => $role->where('name', Role::Superadmin->value))->get(),
            new StaffAlert('Cadangan database gagal', 'Cadangan terakhir tidak terbuat atau tidak terkirim. Hubungi pengelola website.', '/dashboard'),
        ));
    }
}
