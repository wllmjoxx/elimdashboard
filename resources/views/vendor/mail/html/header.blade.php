@props(['url'])
{{-- GGP Elim mark and wordmark above the card. --}}
<tr>
<td class="header">
<a href="{{ $url }}" style="display: inline-block; text-decoration: none;">
@php
    // Logo uploaded in Admin › Cabang & Akses (default branch), else the flame mark.
    $base = rtrim((string) config('app.url'), '/');
    $logo = rescue(fn () => \App\Modules\Core\Support\Branding::for(null)['logoUrl'], null, false);
    if ($logo && str_starts_with($logo, '/')) {
        $logo = $base.$logo;
    }
@endphp
@if ($logo)
<span class="logo-tile {{ rescue(fn () => \App\Modules\Core\Support\Branding::logoIsLight(), false, false) ? 'logo-tile-dark' : '' }}"><img src="{{ $logo }}" height="52" alt="GGP Elim" class="logo-custom"></span>
@else
<img src="{{ $base }}/images/email-mark.png" width="48" height="48" alt="" class="logo">
@endif
<span class="wordmark">GGP ELIM</span>
<span class="tagline">Rumah Kasih Karunia</span>
</a>
</td>
</tr>
