<?php

namespace App\Modules\Members\Support;

use Illuminate\Support\Facades\Cache;

/**
 * Does this mailbox exist? Asks the mail server of its domain whether it
 * would take a message, without sending one. Only a clear "no such person"
 * counts as missing: many servers do not say, and some hosts do not let us
 * ask at all.
 */
class EmailCheck
{
    public const EXISTS = 'exists';

    public const MISSING = 'missing';

    public const UNKNOWN = 'unknown';

    private const SECONDS = 5;

    /** Domains people mean, for "gmial.com". */
    private const COMMON = ['gmail.com', 'yahoo.com', 'yahoo.co.id', 'ymail.com', 'hotmail.com', 'outlook.com', 'icloud.com'];

    /**
     * @return array{state: string, message: string}
     */
    public function check(string $email): array
    {
        $email = mb_strtolower(trim($email));

        // The answer of the form is used again when it is sent.
        return Cache::remember('email-check:'.sha1($email), 600, fn () => $this->ask($email));
    }

    /**
     * @return array{state: string, message: string}
     */
    private function ask(string $email): array
    {
        $domain = substr((string) strrchr($email, '@'), 1);
        $hosts = $this->hosts($domain);

        if ($hosts === []) {
            return $this->answer(self::MISSING, "Domain {$domain} tidak bisa menerima email. Periksa ejaannya.");
        }

        return match ($hosts === null ? null : $this->accepts($hosts[0], $email)) {
            true => $this->answer(self::EXISTS, 'Email ditemukan.'),
            false => $this->answer(self::MISSING, 'Email ini tidak ada. Periksa ejaannya.'),
            // Only a hint: a domain that looks alike can be real.
            null => $this->answer(self::UNKNOWN, ($meant = $this->meant($domain)) !== null
                ? "Mungkin maksudnya {$meant}?"
                : 'Belum bisa dipastikan. Periksa lagi ejaannya.'),
        };
    }

    /** A domain one or two letters away from a common one. */
    private function meant(string $domain): ?string
    {
        if (in_array($domain, self::COMMON, true)) {
            return null;
        }

        foreach (self::COMMON as $common) {
            // Swapped letters, as in "gmial.com", count as two.
            if ($domain !== '' && $domain[0] === $common[0] && levenshtein($domain, $common) <= 2) {
                return $common;
            }
        }

        return null;
    }

    /**
     * Mail servers, the preferred one first; [] when the domain takes no
     * mail, null when DNS did not answer.
     *
     * @return list<string>|null
     */
    protected function hosts(string $domain): ?array
    {
        $ascii = function_exists('idn_to_ascii') ? (idn_to_ascii($domain) ?: $domain) : $domain;
        $records = @dns_get_record($ascii, DNS_MX);

        if ($records === false) {
            return null;
        }

        if ($records === []) {
            $own = @dns_get_record($ascii, DNS_A);

            if ($own !== false && $own !== []) {
                return [$ascii];
            }

            // Nothing found also when DNS itself is down: then a domain
            // that surely has mail is not found either.
            return (@dns_get_record('gmail.com', DNS_MX) ?: []) === [] ? null : [];
        }

        usort($records, fn (array $a, array $b) => $a['pri'] <=> $b['pri']);
        $hosts = array_values(array_filter(array_map(fn (array $record) => rtrim((string) $record['target'], '.'), $records)));

        // "MX 0 ." says: no mail here.
        return $hosts;
    }

    /** True or false when the server is clear about it, else null. */
    private function accepts(string $host, string $email): ?bool
    {
        $server = $this->connect($host);

        if ($server === null) {
            return null;
        }

        try {
            stream_set_timeout($server, self::SECONDS);
            [$code, $greeting] = $this->read($server);

            // Hosting often catches outgoing mail itself; its answer says
            // nothing about someone else's mailbox.
            if ($code !== 220 || ! str_contains(strtolower($greeting), $this->owner($host))) {
                return null;
            }

            $from = (string) config('mail.from.address');
            $name = parse_url((string) config('app.url'), PHP_URL_HOST) ?: 'localhost';

            foreach (["EHLO {$name}", "MAIL FROM:<{$from}>"] as $line) {
                if ($this->say($server, $line)[0] !== 250) {
                    return null;
                }
            }

            [$code, $text] = $this->say($server, "RCPT TO:<{$email}>");
            @fwrite($server, "QUIT\r\n");

            return match (true) {
                $code === 250 => true,
                // 5.1.1: no such mailbox. Other refusals are about us.
                $code === 550 && preg_match('/\b5\.1\.(1|10)\b/', $text) === 1 => false,
                default => null,
            };
        } finally {
            fclose($server);
        }
    }

    /**
     * Public addresses only, so a made-up domain cannot point us inside.
     *
     * @return resource|null
     */
    protected function connect(string $host)
    {
        foreach (array_slice(gethostbynamel($host) ?: [], 0, 1) as $ip) {
            if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
                return null;
            }

            return @stream_socket_client("tcp://{$ip}:25", $error, $message, self::SECONDS) ?: null;
        }

        return null;
    }

    /** "google.com" of "gmail-smtp-in.l.google.com". */
    private function owner(string $host): string
    {
        return implode('.', array_slice(explode('.', strtolower($host)), -2));
    }

    /**
     * @param  resource  $server
     * @return array{0: int, 1: string}
     */
    private function say($server, string $line): array
    {
        // No line of ours can carry a second command.
        @fwrite($server, str_replace(["\r", "\n"], '', $line)."\r\n");

        return $this->read($server);
    }

    /**
     * @param  resource  $server
     * @return array{0: int, 1: string}
     */
    private function read($server): array
    {
        $text = '';

        // "250-…" goes on, "250 …" is the last line.
        for ($i = 0; $i < 50 && ($line = fgets($server, 1024)) !== false; $i++) {
            $text .= $line;

            if (($line[3] ?? ' ') !== '-') {
                break;
            }
        }

        return [(int) substr($text, 0, 3), $text];
    }

    /**
     * @return array{state: string, message: string}
     */
    private function answer(string $state, string $message): array
    {
        return ['state' => $state, 'message' => $message];
    }
}
