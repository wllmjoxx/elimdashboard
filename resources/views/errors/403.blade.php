@php
    // A reason given by the app (abort(403, '...')) says why; the framework's
    // English default does not.
    $reason = isset($exception) ? trim((string) $exception->getMessage()) : '';
    $reason = $reason !== '' && $reason !== 'This action is unauthorized.' && $reason !== 'Forbidden' ? $reason : null;
@endphp
@include('errors.layout', [
    'code' => 403,
    'title' => 'Anda tidak punya akses',
    'message' => $reason ?? 'Akun Anda belum punya izin untuk membuka halaman ini. Hubungi Admin bila Anda merasa seharusnya bisa.',
    'actions' => [['label' => 'Ke Beranda', 'href' => '/'], ['label' => 'Kembali', 'href' => '/', 'back' => true]],
])
