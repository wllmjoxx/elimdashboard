{{--
    Shown while the site is being updated (php artisan down). Stands on its
    own: files are being replaced meanwhile, so it needs no built CSS, no
    script and no database. Looks again by itself every 20 seconds.
--}}
@php
    $brand = rescue(fn () => \App\Modules\Core\Support\Branding::for(null), [], false);
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <meta http-equiv="refresh" content="20">
    <title>Under Maintenance · GGP Elim</title>
    <link rel="icon" href="{{ ($brand['faviconUrl'] ?? null) ?: '/favicon.ico' }}">
    @php
        // Only for the site's own letter; the page is complete without it.
        try {
            echo app(\Illuminate\Foundation\Vite::class)(['resources/css/app.css'])->toHtml();
        } catch (\Throwable) {
        }
    @endphp
    <style>
        html, body { margin: 0; height: 100%; }
        body {
            display: grid;
            place-items: center;
            background: radial-gradient(60rem 26rem at 50% 118%, rgb(255 90 31 / .38), transparent 70%), #08080b;
            color: #f5f2ec;
            font-family: 'Archivo Variable', system-ui, -apple-system, 'Segoe UI', sans-serif;
        }
        main { display: grid; justify-items: center; gap: 1.75rem; padding: 2rem; text-align: center; }
        img, svg { display: block; width: auto; height: 4.5rem; max-width: 12rem; object-fit: contain; }
        h1 { margin: 0; font-size: clamp(1.75rem, 6vw, 2.75rem); font-weight: 800; line-height: 1.1; letter-spacing: -.025em; }
        .bar { width: 8rem; height: 3px; overflow: hidden; border-radius: 9px; background: rgb(255 255 255 / .12); }
        .bar::after { content: ''; display: block; width: 40%; height: 100%; border-radius: 9px; background: linear-gradient(90deg, #ff5a1f, #fbbf24); animation: run 2.4s cubic-bezier(.45, 0, .55, 1) infinite alternate; }
        @keyframes run { to { transform: translateX(150%); } }
        @media (prefers-reduced-motion: reduce) { .bar::after { width: 100%; animation: none; } }
    </style>
</head>
<body>
    <main>
        @if ($brand['logoUrl'] ?? null)
            <img src="{{ $brand['logoUrl'] }}" alt="GGP Elim">
        @else
            <svg viewBox="0 0 24 24" role="img" aria-label="GGP Elim" fill="#ff5a1f"><path d="M12.4 1.5c.5 3.1 2.3 4.9 4 6.7 1.7 1.8 3.1 3.8 3.1 6.6A7.5 7.5 0 0 1 12 22.3a7.5 7.5 0 0 1-7.5-7.5c0-2.6 1.2-4.6 2.8-6.1.1 1.9.9 3.3 2.4 4-.9-4.1.4-8.2 2.7-11.2Zm-.9 11.6c-1.6 1.3-2.6 2.8-2.6 4.6a3.1 3.1 0 0 0 6.2 0c0-1.5-.8-2.6-1.8-3.6-.4.8-1 1.3-1.8 1.4.3-.8.3-1.6 0-2.4Z"/></svg>
        @endif
        <h1>Under Maintenance</h1>
        <div class="bar" aria-hidden="true"></div>
    </main>
</body>
</html>
