<?php

namespace App\Modules\Guard\Support;

use FilesystemIterator;
use RecursiveCallbackFilterIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SplFileInfo;

/**
 * Finds what a break-in usually leaves behind: changed program files, extra
 * programs or pages, and programs hidden between uploads.
 */
class FileCheck
{
    private const PROGRAM = '/\.(php\d*|phtml|phar|pht|cgi|pl|py|sh|html?|shtml|xhtml)$/i';

    /** Everything Admin can upload; nothing else belongs with the uploads. */
    private const UPLOAD = '/\.(jpe?g|png|webp|gif|avif|ico|mp4|webm|mov|m4v)$/i';

    /** Lines that make PHP run another file before every page. */
    private const HIJACK = '/auto_(prepend|append)_file/i';

    /** Folders without released programs, or with ones the site writes. */
    private const SKIP = ['storage', 'bootstrap/cache', 'node_modules', '.git', 'public/storage', 'public/.well-known'];

    public function __construct(private readonly string $root) {}

    /**
     * @param  array<string, string>  $released  path => SHA-256
     * @return list<string> findings in words, by path
     */
    public function released(array $released): array
    {
        $found = [];

        foreach ($released as $path => $hash) {
            $file = $this->root.'/'.$path;

            if (! is_file($file)) {
                $found[] = "Hilang: {$path}";
            } elseif (! hash_equals($hash, self::hash($file))) {
                $found[] = "Diubah: {$path}";
            }
        }

        return $found;
    }

    /**
     * Programs and pages that no release brought.
     *
     * @param  array<string, string>  $released
     * @return list<string> paths
     */
    public function strangers(array $released): array
    {
        $found = [];

        foreach ($this->files($this->root, self::SKIP) as $path => $file) {
            if (! isset($released[$path]) && preg_match(self::PROGRAM, $path) === 1) {
                $found[] = $path;
            }
        }

        sort($found);

        return $found;
    }

    /**
     * @return list<string> findings in words
     */
    public function hidden(): array
    {
        $found = [];

        foreach ($this->files($this->root.'/storage/app/public', []) as $path => $file) {
            if (preg_match(self::UPLOAD, $path) !== 1 && $file->getFilename() !== '.gitignore') {
                $found[] = "File asing di folder unggahan: storage/app/public/{$path}";
            }
        }

        foreach (['.user.ini', 'php.ini', '.htaccess'] as $name) {
            foreach (['', 'public/'] as $folder) {
                $file = $this->root.'/'.$folder.$name;

                if (is_file($file) && preg_match(self::HIJACK, (string) file_get_contents($file)) === 1) {
                    $found[] = "Menjalankan program lain di setiap halaman: {$folder}{$name}";
                }
            }
        }

        return $found;
    }

    /** The same for a file cPanel added its PHP version to. */
    public static function hash(string $file): string
    {
        if (basename($file) !== '.htaccess') {
            return (string) hash_file('sha256', $file);
        }

        $text = (string) preg_replace('/^# (?:php -- )?BEGIN cPanel.*?^# (?:php -- )?END cPanel[^\n]*$/ms', '', (string) file_get_contents($file));

        return hash('sha256', trim(str_replace("\r", '', $text)));
    }

    /**
     * @param  list<string>  $skip
     * @return iterable<string, SplFileInfo>
     */
    private function files(string $folder, array $skip): iterable
    {
        if (! is_dir($folder)) {
            return;
        }

        $relative = fn (SplFileInfo $file): string => str_replace('\\', '/', substr($file->getPathname(), strlen($folder) + 1));
        $all = new RecursiveIteratorIterator(new RecursiveCallbackFilterIterator(
            new RecursiveDirectoryIterator($folder, FilesystemIterator::SKIP_DOTS),
            fn (SplFileInfo $file): bool => ! $file->isLink() && ! in_array($relative($file), $skip, true),
        ), RecursiveIteratorIterator::LEAVES_ONLY, RecursiveIteratorIterator::CATCH_GET_CHILD);

        foreach ($all as $file) {
            if ($file->isFile()) {
                yield $relative($file) => $file;
            }
        }
    }
}
