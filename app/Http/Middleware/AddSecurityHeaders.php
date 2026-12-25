<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * Browser security headers from the app itself, so they also apply on hosts
 * where the web server config cannot be changed (cPanel).
 */
class AddSecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $nonce = Vite::useCspNonce();
        $response = $next($request);
        $headers = $response->headers;

        $headers->set('X-Content-Type-Options', 'nosniff', false);
        $headers->set('X-Frame-Options', 'SAMEORIGIN', false);
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin', false);
        // Location is used for check-in only; nothing else is needed.
        $headers->set('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=()', false);

        // Not while Vite serves the assets itself (npm run dev).
        if (str_contains((string) $headers->get('Content-Type', 'text/html'), 'text/html') && ! Vite::isRunningHot()) {
            $headers->set('Content-Security-Policy', $this->policy($nonce), false);
        }

        if ($request->isSecure() && app()->isProduction()) {
            $headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains', false);
        }

        return $response;
    }

    /**
     * What a page may load. Scripts only from this site and the few services
     * it uses: a script that someone manages to slip into a text does not
     * run. A new outside service has to be added here.
     */
    private function policy(string $nonce): string
    {
        return implode('; ', [
            "default-src 'self'",
            // YouTube's player and Cloudflare Turnstile (captcha).
            "script-src 'self' 'nonce-{$nonce}' https://www.youtube.com https://challenges.cloudflare.com",
            "style-src 'self' 'unsafe-inline'",
            // Instagram, YouTube covers and map tiles come from many hosts.
            "img-src 'self' data: blob: https:",
            "media-src 'self' blob:",
            "font-src 'self' data:",
            "connect-src 'self' https://challenges.cloudflare.com",
            "worker-src 'self' blob:",
            "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.facebook.com https://www.google.com https://maps.google.com https://challenges.cloudflare.com",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'self'",
        ]);
    }
}
