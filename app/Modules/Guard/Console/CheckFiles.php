<?php

namespace App\Modules\Guard\Console;

use App\Modules\Guard\Support\Guard;
use Illuminate\Console\Command;

class CheckFiles extends Command
{
    protected $signature = 'guard:check';

    protected $description = 'Bandingkan file situs dengan rilis resmi dan kabari Superadmin bila ada yang berubah';

    public function handle(Guard $guard): int
    {
        $result = $guard->check();

        if ($result === null) {
            $this->warn('Belum ada daftar file rilis (integrity.json). Daftar ini ikut di zip dari composer package.');

            return self::SUCCESS;
        }

        if ($result['findings'] === []) {
            $this->info("Aman: {$result['files']} file sama dengan rilis.");

            return self::SUCCESS;
        }

        foreach ($result['findings'] as $finding) {
            $this->line($finding);
        }

        $this->error(count($result['findings']).' temuan. Jangan dihapus dulu; kirim daftar ini ke pengelola website.');

        return self::FAILURE;
    }
}
