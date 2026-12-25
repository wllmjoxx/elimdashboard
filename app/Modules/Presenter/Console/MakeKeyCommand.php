<?php

namespace App\Modules\Presenter\Console;

use App\Modules\Presenter\Support\LicenseTokens;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('presenter:make-key {--public : Only show the public key of the current .env}')]
#[Description('Make the key pair that signs Elim Presenter licenses')]
class MakeKeyCommand extends Command
{
    public function handle(LicenseTokens $tokens): int
    {
        if ($tokens->ready()) {
            $this->line('Public key: '.$tokens->publicKey());

            if (! $this->option('public')) {
                $this->warn('PRESENTER_SIGNING_KEY sudah terisi. Menggantinya membuat semua lisensi lama tidak berlaku.');
            }

            return self::SUCCESS;
        }

        if ($this->option('public')) {
            $this->error('PRESENTER_SIGNING_KEY belum diisi.');

            return self::FAILURE;
        }

        $seed = random_bytes(SODIUM_CRYPTO_SIGN_SEEDBYTES);

        $this->line('Tambahkan ke .env di server, lalu jalankan php artisan optimize:');
        $this->newLine();
        $this->line('PRESENTER_SIGNING_KEY='.base64_encode($seed));
        $this->newLine();
        $this->line('Public key untuk aplikasi: '.base64_encode(sodium_crypto_sign_publickey(sodium_crypto_sign_seed_keypair($seed))));
        $this->warn('Simpan salinan kuncinya di tempat aman. Jangan masukkan ke repository.');

        return self::SUCCESS;
    }
}
