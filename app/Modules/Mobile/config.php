<?php

// Settings for the Aplikasi Mobile module, read with config('modules.mobile.*').

return [

    // Feature flag: when false, the JSON API (/api/v1) and push notifications
    // are switched off (its migrations still run).
    'enabled' => (bool) env('MODULE_MOBILE_ENABLED', true),

    // App versions (semver). Apps older than min_version are told to update
    // before they continue; latest_version only prompts. Raise min_version
    // when an API change breaks older apps.
    'min_version' => env('MOBILE_MIN_VERSION', '1.0.0'),
    'latest_version' => env('MOBILE_LATEST_VERSION', '1.0.0'),
    'store_urls' => [
        'android' => env('MOBILE_ANDROID_URL'),
        'ios' => env('MOBILE_IOS_URL'),
    ],

    'tokens' => [
        // Jemaat stay signed in: the token lasts this many days and is
        // extended while the app is used.
        'member_days' => (int) env('MOBILE_MEMBER_TOKEN_DAYS', 90),

        // Staff tokens (every role except Jemaat) stop working after this many
        // minutes without a request, like the web session (PRD 4.13). Null
        // follows modules.core.staff_idle_minutes; 0 turns it off.
        'staff_idle_minutes' => env('MOBILE_STAFF_IDLE_MINUTES') === null ? null : (int) env('MOBILE_STAFF_IDLE_MINUTES'),

        // Signed-in devices per account; the oldest is signed out beyond this.
        'max_per_user' => 10,
    ],

    // Requests per minute per signed-in account. Guests share an address: the
    // church WiFi, or a phone network. Visit counts have their own limit, so
    // they never use up what a page needs.
    'rate_limit' => [
        'per_minute' => (int) env('MOBILE_RATE_LIMIT', 240),
        'guests_per_minute' => 1200,
        'visits_per_minute' => 1200,
        'login_per_minute' => 5,
        // Google and two-factor sign-ins carry no email: per address.
        'login_per_minute_per_ip' => 60,
        'devices_per_hour' => 600,
    ],

    // Short server cache for the home screen, which every open app loads at
    // the same moments (Sunday service, live stream).
    'home_cache_seconds' => 30,

    // Push notifications through Expo (https://docs.expo.dev/push-notifications/).
    'push' => [
        'enabled' => (bool) env('MOBILE_PUSH_ENABLED', true),
        'url' => env('EXPO_PUSH_URL', 'https://exp.host/--/api/v2/push/send'),
        // Optional: required only when "enhanced push security" is on in Expo.
        'access_token' => env('EXPO_ACCESS_TOKEN'),
        // Expo accepts at most 100 messages per request.
        'batch_size' => 100,
        // Scheduled devotionals and announcements are announced on their day
        // at this time (church time).
        'daily_at' => env('MOBILE_PUSH_DAILY_AT', '05:30'),
        'timezone' => 'Asia/Jakarta',
    ],

];
