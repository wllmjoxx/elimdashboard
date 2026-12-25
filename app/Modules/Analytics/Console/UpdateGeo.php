<?php

namespace App\Modules\Analytics\Console;

use App\Modules\Analytics\Support\Geo;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use MaxMind\Db\Reader;
use Throwable;

/**
 * Gets this month's city database, so a visitor's city can be looked up on
 * our own server without telling anyone who visits.
 */
class UpdateGeo extends Command
{
    protected $signature = 'analytics:update-geo';

    protected $description = 'Download the city database for Statistik Pengunjung';

    public function handle(Geo $geo): int
    {
        $target = (string) config('modules.analytics.geo_file');
        File::ensureDirectoryExists(dirname($target));

        // The new month's file appears a few days late.
        foreach ([now(), now()->subMonthNoOverflow()] as $month) {
            $packed = "{$target}.gz.tmp";
            $plain = "{$target}.tmp";

            try {
                $response = Http::timeout(300)->sink($packed)->get(sprintf((string) config('modules.analytics.geo_url'), $month->format('Y-m')));

                if (! $response->successful()) {
                    continue;
                }

                $this->unpack($packed, $plain);
                (new Reader($plain))->close();
                File::move($plain, $target);
                $geo->forget();
                $this->info("City database of {$month->format('Y-m')} is in place.");

                return self::SUCCESS;
            } catch (Throwable $error) {
                $this->warn($error->getMessage());
            } finally {
                File::delete([$packed, $plain]);
            }
        }

        $this->error('The city database could not be downloaded. The old one, if any, is still used.');

        return self::FAILURE;
    }

    /** Piece by piece: the file is far larger than the memory limit. */
    private function unpack(string $from, string $to): void
    {
        $in = gzopen($from, 'rb');
        $out = fopen($to, 'wb');

        if ($in === false || $out === false) {
            throw new \RuntimeException('The download could not be unpacked.');
        }

        while (! gzeof($in)) {
            fwrite($out, (string) gzread($in, 1024 * 512));
        }

        gzclose($in);
        fclose($out);
    }
}
