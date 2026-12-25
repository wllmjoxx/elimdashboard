<?php

namespace App\Modules\Guard\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Guard\Notifications\FilesChanged;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;

/** Runs the file check, remembers its outcome and tells Superadmins. */
class Guard
{
    /**
     * @return array{files: int, findings: list<string>}|null null without a list of released files
     */
    public function check(): ?array
    {
        $root = base_path();
        $manifest = $root.'/'.config('modules.guard.manifest');

        if (! is_file($manifest)) {
            return null;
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

        File::ensureDirectoryExists(dirname($this->notes()));
        File::put($this->notes(), (string) json_encode([
            ...$known, 'told' => $told, 'at' => now()->getTimestamp(), 'files' => count($released), 'findings' => array_slice($findings, 0, 100),
        ]));

        return ['files' => count($released), 'findings' => $findings];
    }

    /**
     * What the last check left behind.
     *
     * @return array{release?: string, old?: list<string>, told?: string, at?: int, files?: int, findings?: list<string>}
     */
    public function known(): array
    {
        $file = $this->notes();

        return is_file($file) ? (array) json_decode((string) file_get_contents($file), true) : [];
    }

    /** Every run of the scheduler; two of them show how often it comes. */
    public function beat(): void
    {
        $file = $this->beats();
        File::ensureDirectoryExists(dirname($file));
        File::put($file, (string) json_encode(['last' => now()->getTimestamp(), 'before' => $this->lastBeats()['last'] ?? null]));
    }

    /**
     * @return array{last?: int, before?: int|null}
     */
    public function lastBeats(): array
    {
        $file = $this->beats();

        return is_file($file) ? (array) json_decode((string) file_get_contents($file), true) : [];
    }

    private function notes(): string
    {
        return storage_path('app/private/guard.json');
    }

    private function beats(): string
    {
        return storage_path('app/private/cron.json');
    }
}
