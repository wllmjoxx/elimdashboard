<?php

use App\Modules\Guard\Support\FileCheck;

/*
 * Build an upload package for cPanel into deploy-folder/:
 * the committed code (HEAD), production vendor/ and the built front end.
 * No .env, tests, mobile app or Git data. Works on Windows and Linux.
 *
 *   composer package                       (feature name from the last commit)
 *   composer package -- "halaman error"    (feature name given)
 *
 * The name is DATE-TIME (WIB)_feature_commit.zip, e.g.
 * 20261224-1254_halaman-error_1bda9d4.zip.
 */

$root = dirname(__DIR__);
chdir($root);

/**
 * Short kebab-case name of what this package ships: the argument, or the
 * last commit ("Merge branch 'feat/app-download'" -> app-download,
 * "feat: halaman error ..." -> halaman-error).
 */
function featureSlug(array $argv): string
{
    $text = trim(implode(' ', array_slice($argv, 1)));

    if ($text === '') {
        $subject = trim((string) shell_exec('git log -1 --format=%s'));

        if (preg_match("~^Merge branch '(?:[\\w-]+/)?([^']+)'~", $subject, $m)) {
            $text = $m[1];
        } else {
            $text = preg_replace('~^\\w+(\\([^)]*\\))?!?:\\s*~', '', $subject);
            $text = preg_split('~[(,.;:]~', $text)[0];
        }
    }

    $slug = strtolower(trim((string) preg_replace('~[^A-Za-z0-9]+~', '-', $text), '-'));
    $slug = rtrim(substr($slug, 0, 40), '-');

    return $slug !== '' ? $slug : 'update';
}

function run(string $command, ?string $cwd = null): void
{
    echo "> {$command}\n";
    $previous = getcwd();

    if ($cwd !== null) {
        chdir($cwd);
    }

    passthru($command, $code);
    chdir($previous);

    if ($code !== 0) {
        fwrite(STDERR, "Gagal: {$command}\n");
        exit($code);
    }
}

function remove(string $path): void
{
    if (is_link($path) || is_file($path)) {
        @chmod($path, 0666);
        unlink($path);

        return;
    }

    if (! is_dir($path)) {
        return;
    }

    foreach (scandir($path) as $item) {
        if ($item !== '.' && $item !== '..') {
            remove($path.DIRECTORY_SEPARATOR.$item);
        }
    }

    rmdir($path);
}

function copyDir(string $from, string $to): void
{
    @mkdir($to, 0777, true);

    foreach (scandir($from) as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }

        $source = $from.DIRECTORY_SEPARATOR.$item;
        $target = $to.DIRECTORY_SEPARATOR.$item;
        is_dir($source) ? copyDir($source, $target) : copy($source, $target);
    }
}

if (! class_exists(ZipArchive::class)) {
    fwrite(STDERR, "Ekstensi PHP zip belum aktif (php.ini: extension=zip).\n");
    exit(1);
}

if (trim((string) shell_exec('git status --porcelain --untracked-files=no')) !== '') {
    echo "Catatan: ada perubahan yang belum di-commit; paket memakai commit terakhir (HEAD).\n";
}

$sha = trim((string) shell_exec('git rev-parse --short HEAD'));
$name = date_create('now', new DateTimeZone('Asia/Jakarta'))->format('Ymd-Hi').'_'.featureSlug($argv).'_'.$sha;
$work = sys_get_temp_dir().DIRECTORY_SEPARATOR.$name;
$app = $work.DIRECTORY_SEPARATOR.'ggpelim';
remove($work);
mkdir($work, 0777, true);

echo "==> Kode (commit {$sha})\n";
$archive = $work.DIRECTORY_SEPARATOR.'source.zip';
run('git archive --format=zip -o '.escapeshellarg($archive).' HEAD');
$zip = new ZipArchive;
$zip->open($archive);
$zip->extractTo($app);
$zip->close();
unlink($archive);

foreach (['mobile', 'tests', '.github', 'deploy-folder', 'node_modules'] as $dir) {
    remove($app.DIRECTORY_SEPARATOR.$dir);
}

echo "==> Tampilan (npm run build)\n";
run('npm run build');
copyDir($root.'/public/build', $app.'/public/build');

echo "==> Paket PHP produksi\n";
run('composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction --no-progress --no-scripts', $app);
run('composer dump-autoload --optimize --no-dev --no-scripts', $app);

// Composer may fall back to Git clones; their .git folders are big and useless.
$vendor = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($app.'/vendor', FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST);
$gitDirs = [];
foreach ($vendor as $item) {
    if ($item->isDir() && $item->getFilename() === '.git') {
        $gitDirs[] = $item->getPathname();
    }
}
array_map('remove', $gitDirs);

echo "==> ZIP\n";
$target = $root.DIRECTORY_SEPARATOR.'deploy-folder'.DIRECTORY_SEPARATOR.$name.'.zip';
$zip = new ZipArchive;

if ($zip->open($target, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
    fwrite(STDERR, "Gagal membuat {$target}\n");
    exit(1);
}

// The fingerprint of every file, for `php artisan guard:check` on the server.
require_once $root.'/app/Modules/Guard/Support/FileCheck.php';
$fingerprints = [];

$files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($app, FilesystemIterator::SKIP_DOTS));
foreach ($files as $file) {
    // Symlinks to folders are not files.
    if ($file->isDir()) {
        continue;
    }

    $relative = 'ggpelim/'.str_replace('\\', '/', substr($file->getPathname(), strlen($app) + 1));

    if ($relative === 'ggpelim/.env' || str_starts_with($relative, 'ggpelim/storage/logs/') && ! str_ends_with($relative, '.gitignore')) {
        continue;
    }

    $zip->addFile($file->getPathname(), $relative);
    $path = substr($relative, strlen('ggpelim/'));

    // The site writes in these itself.
    if (! preg_match('~^(storage|bootstrap/cache)/~', $path)) {
        $fingerprints[$path] = FileCheck::hash($file->getPathname());
    }
}

ksort($fingerprints);
$zip->addFromString('ggpelim/integrity.json', (string) json_encode($fingerprints, JSON_UNESCAPED_SLASHES));

if (! $zip->close()) {
    fwrite(STDERR, 'Gagal menulis ZIP: '.$zip->getStatusString()."\n");
    exit(1);
}

remove($work);

printf("\nSelesai: deploy-folder/%s.zip (%.0f MB)\nUpload ke cPanel, ikuti deploy/CPANEL.md.\n", $name, filesize($target) / 1048576);
