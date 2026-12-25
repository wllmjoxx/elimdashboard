<?php

namespace App\Modules\Backup\Support;

use App\Models\User;
use App\Modules\Backup\Notifications\DatabaseBackup;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Notifications\StaffAlert;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;
use ZipArchive;

/**
 * Makes the locked copies of the database, keeps the newest on the server
 * and sends them by email.
 */
class Backups
{
    public const NO_PASSWORD = 'no-password';

    public const FAILED = 'failed';

    public const NOT_SENT = 'not-sent';

    public const NO_EMAIL = 'no-email';

    public const SENT = 'sent';

    public function __construct(private readonly Dump $dump) {}

    /**
     * @return array{result: self::*, file: string|null, size: int}
     */
    public function make(?User $by = null, bool $automatic = false): array
    {
        $made = $this->run();
        rescue(function () use ($made, $by, $automatic): void {
            DB::table('backup_runs')->insert([
                'user_id' => $by?->id,
                'automatic' => $automatic,
                'result' => $made['result'],
                'sent_to' => $made['result'] === self::SENT ? mb_substr(implode(', ', self::recipients()), 0, 500) : null,
                'size' => $made['size'],
                'created_at' => now(),
            ]);
            DB::table('backup_runs')->where('created_at', '<', now()->subYear())->delete();
        });

        return $made;
    }

    /**
     * @return array{result: self::*, file: string|null, size: int}
     */
    private function run(): array
    {
        $password = (string) config('modules.backup.password');

        if (mb_strlen($password) < 12) {
            return ['result' => self::NO_PASSWORD, 'file' => null, 'size' => 0];
        }

        File::ensureDirectoryExists($this->folder(), 0700);
        $name = 'ggp-elim-'.now('Asia/Jakarta')->format('Ymd-Hi').'-'.Str::lower(Str::random(6));
        $sql = $this->folder()."/{$name}.sql";
        $zip = $this->folder()."/{$name}.zip";

        try {
            $this->dump->write($sql, (array) config('modules.backup.without_rows'));
            $this->lock($sql, $zip, $password);
            $size = (int) filesize($zip);
            $this->tidy($this->folder());
        } catch (Throwable $error) {
            File::delete($zip);
            report($error);
            $this->warnSuperadmins();

            return ['result' => self::FAILED, 'file' => null, 'size' => 0];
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

            return ['result' => self::NOT_SENT, 'file' => "{$name}.zip", 'size' => $size];
        }

        return ['result' => $sent ? self::SENT : self::NO_EMAIL, 'file' => "{$name}.zip", 'size' => $size];
    }

    /**
     * @return list<array{at: CarbonImmutable, size: int}> newest first
     */
    public function kept(): array
    {
        return collect(File::glob($this->folder().'/ggp-elim-*.zip'))
            ->sortByDesc(fn (string $file) => basename($file))
            ->map(fn (string $file) => ['at' => CarbonImmutable::createFromTimestamp((int) filemtime($file)), 'size' => (int) filesize($file)])
            ->values()
            ->all();
    }

    /**
     * @return list<string>
     */
    public static function recipients(): array
    {
        return array_values(array_filter(array_map('trim', explode(',', (string) config('modules.backup.email')))));
    }

    private function folder(): string
    {
        return storage_path('app/private/backups');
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
        $to = self::recipients();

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
