@include('errors.layout', [
    'code' => isset($exception) && method_exists($exception, 'getStatusCode') ? $exception->getStatusCode() : null,
    'title' => 'Halaman tidak bisa dibuka',
    'message' => 'Ada yang tidak beres dengan permintaan ini. Coba buka lagi dari menu.',
    'actions' => [['label' => 'Ke Beranda', 'href' => '/'], ['label' => 'Kembali', 'href' => 'javascript:history.back()']],
])
