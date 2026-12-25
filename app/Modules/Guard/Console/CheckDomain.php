<?php

namespace App\Modules\Guard\Console;

use App\Modules\Guard\Support\Domain;
use Illuminate\Console\Command;

class CheckDomain extends Command
{
    protected $signature = 'guard:domain';

    protected $description = 'Periksa DNS dan sertifikat HTTPS situs, dan kabari Superadmin bila ada yang berubah';

    public function handle(Domain $domain): int
    {
        $found = $domain->check();

        foreach ($found as $line) {
            $this->warn($line);
        }

        if ($found === []) {
            $this->info('Domain tidak berubah.');
        }

        return self::SUCCESS;
    }
}
