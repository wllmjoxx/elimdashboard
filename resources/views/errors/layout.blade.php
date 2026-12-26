{{--
    Error pages (404, 403, 419, 500, 503 ...) in the look of the public
    site: dark ember band with film grain, a heavy flame-coloured code and
    square buttons. Works without the database; the site's CSS is loaded
    when the build exists, and the inline style below keeps it readable
    when it does not.
--}}
<!DOCTYPE html>
<html lang="id" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    @if (($code ?? null) === 503)
        <meta http-equiv="refresh" content="30">
    @endif
    <title>{{ $title }} · GGP Elim</title>
    @php
        // Tab icon from Admin › Cabang & Akses when there is one.
        $errorFavicon = rescue(fn () => \App\Modules\Core\Support\Branding::for(auth()->user())['faviconUrl'], null, false);
    @endphp
    <link rel="icon" href="{{ $errorFavicon ?: '/favicon.ico' }}">
    @php
        try {
            echo app(\Illuminate\Foundation\Vite::class)(['resources/css/app.css'])->toHtml();
        } catch (\Throwable) {
            // No build: the inline style below still gives a clean page.
        }
    @endphp
    <style>
        html, body { margin: 0; min-height: 100%; background: #08080b; color: #f5f2ec; }
        body { font-family: 'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; }
        .err-code {
            background: linear-gradient(120deg, #ff5a1f 0%, #f59e0b 55%, #fbbf24 100%);
            -webkit-background-clip: text; background-clip: text; color: transparent;
        }
    </style>
</head>
<body>
    <main class="relative isolate flex min-h-screen flex-col overflow-hidden bg-ember grain px-6 py-10 text-band-fg sm:px-10" style="display:flex;flex-direction:column;min-height:100vh;padding:2.5rem 1.5rem;">
        @php
            // The branch logo set in Admin (Cabang & Akses); the flame mark
            // when there is none or the database cannot be reached.
            try {
                $brandLogo = \App\Modules\Core\Support\Branding::for(auth()->user())['logoUrl'] ?? null;
            } catch (\Throwable) {
                $brandLogo = null;
            }
        @endphp
        @if ($bare ?? false)
            @php($now = now('Asia/Jakarta')->locale('id'))
            <p class="font-display" style="position:absolute;top:2.5rem;right:1.5rem;margin:0;text-align:right;line-height:1.3;">
                <span id="clock-time" style="display:block;font-size:1.25rem;font-weight:800;font-variant-numeric:tabular-nums;">{{ $now->format('H.i') }} WIB</span>
                <span id="clock-date" style="display:block;font-size:.8125rem;opacity:.7;">{{ $now->translatedFormat('l, j F Y') }}</span>
            </p>
        @endif
        <a href="/" class="flex items-center gap-3 self-start" style="display:flex;align-items:center;gap:.75rem;color:inherit;text-decoration:none;">
            @if ($brandLogo)
                <img src="{{ $brandLogo }}" alt="GGP Elim" style="height:2.75rem;width:auto;max-width:10rem;object-fit:contain;">
            @else
                <span class="grid size-11 place-items-center rounded-full border border-band-line" style="display:grid;place-items:center;width:2.75rem;height:2.75rem;border-radius:9999px;border:1px solid rgba(255,255,255,.2);">
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="fill:#ff5a1f"><path d="M12.4 1.5c.5 3.1 2.3 4.9 4 6.7 1.7 1.8 3.1 3.8 3.1 6.6A7.5 7.5 0 0 1 12 22.3a7.5 7.5 0 0 1-7.5-7.5c0-2.6 1.2-4.6 2.8-6.1.1 1.9.9 3.3 2.4 4-.9-4.1.4-8.2 2.7-11.2Zm-.9 11.6c-1.6 1.3-2.6 2.8-2.6 4.6a3.1 3.1 0 0 0 6.2 0c0-1.5-.8-2.6-1.8-3.6-.4.8-1 1.3-1.8 1.4.3-.8.3-1.6 0-2.4Z"/></svg>
                </span>
                <span class="font-display text-lg font-extrabold tracking-tight">GGP ELIM</span>
            @endif
        </a>

        <div class="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center py-16" style="flex:1;display:flex;flex-direction:column;justify-content:center;max-width:64rem;width:100%;margin:0 auto;">
            @unless ($bare ?? false)
            <p class="font-condensed text-sm tracking-[0.32em] text-band-accent uppercase" style="letter-spacing:.32em;text-transform:uppercase;font-size:.875rem;">
                {{ $eyebrow ?? 'Mohon maaf' }}
            </p>
            @endunless
            <p aria-hidden="true" class="err-code mt-2 font-display text-[7rem] leading-[0.85] font-black tracking-[-0.06em] sm:text-[11rem]" style="font-size:clamp(6rem,20vw,11rem);line-height:.85;font-weight:900;margin:.5rem 0 0;">
                {{ $code ?? '!' }}
            </p>
            <h1 class="mt-8 max-w-3xl font-display text-4xl leading-[0.95] font-black tracking-[-0.03em] text-balance sm:text-6xl" style="font-size:clamp(2.25rem,6vw,3.75rem);line-height:.95;font-weight:900;margin:2rem 0 0;">
                {{ $title }}
            </h1>
            @unless ($bare ?? false)
            <p class="mt-5 max-w-xl text-lg text-pretty text-band-muted" style="margin:1.25rem 0 0;max-width:36rem;font-size:1.125rem;opacity:.8;">
                {{ $message }}
            </p>

            <div class="mt-10 flex flex-wrap gap-3" style="display:flex;flex-wrap:wrap;gap:.75rem;margin-top:2.5rem;">
                @foreach (($actions ?? [['label' => 'Ke Beranda', 'href' => '/']]) as $action)
                    <a href="{{ $action['href'] }}"
                       @if (! empty($action['reload'])) data-reload @endif
                       @if (! empty($action['back'])) data-back @endif
                       class="{{ $loop->first ? 'bg-band-solid text-band-solid-fg' : 'border border-band-line text-band-fg hover:bg-band-fg/10' }} rounded-full inline-flex items-center justify-center gap-2 px-5 py-3 text-[13px] font-semibold tracking-[0.12em] uppercase transition-opacity hover:opacity-85"
                       style="border-radius:9999px;padding:.75rem 1.25rem;font-size:13px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;{{ $loop->first ? 'background:#f5f2ec;color:#0a0a0d;' : 'border:1px solid rgba(255,255,255,.3);color:inherit;' }}">
                        {{ $action['label'] }}
                    </a>
                @endforeach
            </div>
            @endunless
        </div>

        <p class="text-xs text-band-muted" style="font-size:.75rem;opacity:.6;">
            Gereja Gerakan Pentakosta Elim Ciputat - Rumah Kasih Karunia
        </p>
    </main>
    <script nonce="{{ Vite::cspNonce() }}">
        // "Kembali": the previous page of this site, else Beranda. When the
        // app drew this page over the current one (address bar unchanged),
        // that page is simply reloaded.
        // The time in Jakarta, whatever the visitor's own clock is set to.
        var time = document.getElementById('clock-time');
        if (time) {
            var zone = { timeZone: 'Asia/Jakarta' };
            setInterval(function () {
                var now = new Date();
                time.textContent = new Intl.DateTimeFormat('id-ID', Object.assign({ hour: '2-digit', minute: '2-digit' }, zone)).format(now) + ' WIB';
                document.getElementById('clock-date').textContent = new Intl.DateTimeFormat('id-ID', Object.assign({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, zone)).format(now);
            }, 1000);
        }
        document.querySelectorAll('[data-reload]').forEach(function (link) {
            link.addEventListener('click', function (event) {
                event.preventDefault();
                location.reload();
            });
        });
        document.querySelectorAll('[data-back]').forEach(function (link) {
            link.addEventListener('click', function (event) {
                event.preventDefault();
                var errorPath = @json('/'.ltrim(request()->path(), '/'));
                if (location.pathname !== errorPath) { location.reload(); return; }
                var fromHere = document.referrer && document.referrer.indexOf(location.origin + '/') === 0;
                if (fromHere && history.length > 1) { history.back(); return; }
                location.href = '/';
            });
        });
    </script>
</body>
</html>
