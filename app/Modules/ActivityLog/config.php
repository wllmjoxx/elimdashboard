<?php

use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\LoginOtp;
use App\Modules\Guard\Models\GuardedIp;
use App\Modules\Mobile\Models\MobileDevice;
use App\Modules\Mobile\Models\MobileToken;
use App\Modules\Prayer\Models\PrayerRequest;
use Illuminate\Notifications\DatabaseNotification;

return [

    // Older entries are removed every night.
    'retention_days' => (int) env('ACTIVITY_LOG_DAYS', 365),

    // At most this many attack entries a minute: per address and kind, and in
    // total, so an attack cannot fill the database.
    'security_per_minute' => 5,
    'security_total_per_minute' => 120,

    // Paths this site never has. Asking for one means someone (usually a
    // robot) is looking for a way in.
    'probes' => [
        '~(^|/)\.(env|git|svn|aws|ssh|htaccess|htpasswd|DS_Store)~i',
        '~(^|/)(wp-(admin|login|content|includes|json|config)|wordpress|xmlrpc)~i',
        '~(^|/)(phpmyadmin|pma|adminer|mysqladmin|cgi-bin|boaform|phpinfo|vendor/phpunit)~i',
        '~\.(php\d?|phtml|asp|aspx|jsp|cgi|sql|bak)($|[/?])~i',
        '~\.\.[/\\\\]|/etc/passwd|php://|<script|union[\s+/*]+(all[\s+/*]+)?select|\bor\s+1=1|sleep\(\d~i',
    ],

    // Changes to these are not listed: technical records, and prayer
    // requests, whose sender stays confidential (they have their own log).
    'ignored_models' => [
        AuditLog::class,
        LoginOtp::class,
        MobileDevice::class,
        MobileToken::class,
        PrayerRequest::class,
        DatabaseNotification::class,
        GuardedIp::class,
    ],

    // Modules that write their own history and decide who may read it.
    'ignored_namespaces' => ['App\\Modules\\Presenter\\'],

    // Entries whose action starts with the key are only shown to people who
    // pass the gate, e.g. a module that is hidden from branch admins.
    'restricted_actions' => ['presenter.' => 'presenter.view'],

    'ignored_fields' => ['updated_at', 'created_at', 'remember_token', 'last_used_at', 'last_seen_at'],

];
