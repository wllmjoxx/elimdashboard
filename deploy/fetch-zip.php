<?php

/*
 * Copy the upload packages from GitHub (branch deploy-file) into the local
 * folder deploy_file/, so each update can be uploaded to cPanel straight
 * from the laptop. Packages already there are kept. Works on Windows,
 * macOS and Linux; needs only Git and PHP.
 *
 *   composer ambil-zip
 */

$root = dirname(__DIR__);
chdir($root);

$branch = 'deploy-file';
$folder = 'deploy_file';

passthru('git fetch --quiet origin '.$branch, $code);

if ($code !== 0) {
    fwrite(STDERR, "Gagal mengambil branch {$branch} dari GitHub. Cek koneksi dan login Git.\n");
    exit(1);
}

$list = (string) shell_exec('git ls-tree --name-only origin/'.$branch.' '.$folder.'/');
$zips = array_values(array_filter(array_map('trim', explode("\n", $list)), fn ($path) => str_ends_with($path, '.zip')));

if ($zips === []) {
    echo "Belum ada paket di GitHub (branch {$branch}).\n";
    exit(0);
}

if (! is_dir($folder)) {
    mkdir($folder, 0777, true);
}

$new = 0;

foreach ($zips as $path) {
    $target = $folder.DIRECTORY_SEPARATOR.basename($path);

    if (is_file($target)) {
        continue;
    }

    echo "Mengunduh {$path} ...\n";
    $process = proc_open(['git', 'cat-file', 'blob', 'origin/'.$branch.':'.$path], [1 => ['file', $target, 'wb'], 2 => STDERR], $pipes);

    if (! is_resource($process) || proc_close($process) !== 0) {
        @unlink($target);
        fwrite(STDERR, "Gagal menyimpan {$target}.\n");
        exit(1);
    }

    $new++;
}

// Newest by the date and time in the name (older packages were named
// ggpelim-live-DATE-TIME-commit.zip, newer ones DATE-TIME_feature_commit.zip).
$stamp = fn (string $file) => preg_match('~(\d{8}-\d{4})~', basename($file), $m) ? $m[1] : '';
$all = glob($folder.DIRECTORY_SEPARATOR.'*.zip') ?: [];
usort($all, fn ($a, $b) => strcmp($stamp($a), $stamp($b)));
$latest = end($all);

echo $new > 0 ? "Selesai: {$new} paket baru.\n" : "Sudah yang terbaru.\n";
printf("Paket terbaru: %s (%.0f MB)\nUpload ke cPanel, ikuti deploy/CPANEL.md.\n", $latest, filesize($latest) / 1048576);
