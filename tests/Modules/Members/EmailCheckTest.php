<?php

namespace Tests\Modules\Members;

use App\Modules\Members\Support\EmailCheck;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class EmailCheckTest extends TestCase
{
    private const HELLO = "220 mx.google.com ESMTP\r\n250-mx.google.com\r\n250 SMTPUTF8\r\n250 2.1.0 OK\r\n";

    /**
     * @return array<string, array{0: list<string>|null, 1: string|null, 2: string}>
     */
    public static function answers(): array
    {
        $google = ['gmail-smtp-in.l.google.com'];

        return [
            'there' => [$google, self::HELLO."250 2.1.5 OK\r\n", 'exists'],
            'not there' => [$google, self::HELLO."550-5.1.1 The email account that you tried to reach does not\r\n550 5.1.1 exist.\r\n", 'missing'],
            'we are refused' => [$google, self::HELLO."550 5.7.1 blocked\r\n", 'unknown'],
            'try later' => [$google, self::HELLO."450 4.2.1 later\r\n", 'unknown'],
            'our own host answers' => [$google, str_replace('mx.google.com', 'brescia.hosting.test', self::HELLO)."550 5.1.1 no\r\n", 'unknown'],
            'port closed' => [$google, null, 'unknown'],
            'no mail there' => [[], null, 'missing'],
            'dns silent' => [null, null, 'unknown'],
        ];
    }

    /**
     * @param  list<string>|null  $hosts
     */
    #[DataProvider('answers')]
    public function test_only_a_clear_no_counts_as_missing(?array $hosts, ?string $talk, string $state): void
    {
        $this->assertSame($state, $this->checker($hosts, $talk)->check('Ruth@gmail.com ')['state']);
    }

    public function test_a_domain_that_looks_alike_is_pointed_out(): void
    {
        $this->assertSame('Mungkin maksudnya gmail.com?', $this->checker(['mx.gmial.com'], null)->check('ruth@gmial.com')['message']);
        $this->assertStringStartsWith('Belum bisa', $this->checker(['mx.kantor.co.id'], null)->check('ruth@kantor.co.id')['message']);
    }

    /**
     * @param  list<string>|null  $hosts
     */
    private function checker(?array $hosts, ?string $talk): EmailCheck
    {
        return new class($hosts, $talk) extends EmailCheck
        {
            /** @var resource|null */
            private $other = null;

            /**
             * @param  list<string>|null  $hosts
             */
            public function __construct(private readonly ?array $hosts, private readonly ?string $talk) {}

            protected function hosts(string $domain): ?array
            {
                return $this->hosts;
            }

            protected function connect(string $host)
            {
                if ($this->talk === null) {
                    return null;
                }

                [$ours, $this->other] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
                fwrite($this->other, $this->talk);

                return $ours;
            }
        };
    }
}
