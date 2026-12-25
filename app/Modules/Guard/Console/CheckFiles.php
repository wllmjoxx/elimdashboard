<?php

namespace App\Modules\Guard\Console;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Guard\Notifications\FilesChanged;
use App\Modules\Guard\Support\FileCheck;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;

class CheckFiles extends Command
{
    protected $signature = 'guard:check';

    protected $description = 'Bandingkan file situs dengan rilis resmi dan kabari Superadmin bila ada yang berubah';

    public function handle(): int
    {
        $root = base_path();
        $manifest = $root.'/'.config('modules.guard.manifest');

        if (! is_file($manifest)) {
            $this->warn('Belum ada daftar file rilis (integrity.json). Daftar ini ikut di zip dari composer package.');

            return self::SUCCESS;
        }

        $released = (array) json_decode((string) file_get_contents($manifest), true);
        $release = hash_file('sha256', $manifest);
        $check = new FileCheck($root);
        $known = $this->known();
        $strangers = $check->strangers($released);

        // A new zip is unpacked over the old one, which leaves old files
        // behind. They are noted once; in public/ nothing may be left.
        if (($known['release'] ?? null) !== $release) {
            $known = ['release' => $release, 'old' => array_values(array_filter($strangers, fn (string $path) => ! str_starts_with($path, 'public/'))), 'told' => ''];
        }

        $findings = [
            ...$check->hidden(),
            ...array_map(fn (string $path) => "File asing: {$path}", array_values(array_diff($strangers, $known['old']))),
            ...$check->released($released),
        ];

        // Once for the same findings, not every hour.
        $told = $findings === [] ? '' : hash('sha256', implode("\n", $findings));

        if ($told !== '' && $told !== $known['told']) {
            rescue(fn () => Notification::send(
                User::query()->whereHas('roles', fn ($role) => $role->where('name', Role::Superadmin->value))->get(),
                new FilesChanged($findings),
            ));
        }

        $this->remember([...$known, 'told' => $told]);

        if ($findings === []) {
            $this->info('Aman: '.count($released).' file sama dengan rilis.');

            return self::SUCCESS;
        }

        foreach ($findings as $finding) {
            $this->line($finding);
        }

        $this->error(count($findings).' temuan. Jangan dihapus dulu; kirim daftar ini ke pengelola website.');

        return self::FAILURE;
    }

    /**
     * @return array{release: string, old: list<string>, told: string}|array{}
     */
    private function known(): array
    {
        $file = $this->notes();

        return is_file($file) ? (array) json_decode((string) file_get_contents($file), true) : [];
    }

    /**
     * @param  array<string, mixed>  $known
     */
    private function remember(array $known): void
    {
        File::ensureDirectoryExists(dirname($this->notes()));
        File::put($this->notes(), (string) json_encode($known));
    }

    private function notes(): string
    {
        return storage_path('app/private/guard.json');
    }
}
