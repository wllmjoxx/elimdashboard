@include('errors.layout', [
    'code' => 400,
    'title' => 'Permintaan tidak bisa diproses',
    'message' => 'Ada yang tidak beres dengan permintaan ini. Coba ulangi dari awal.',
    'actions' => [['label' => 'Ke Beranda', 'href' => '/'], ['label' => 'Kembali', 'href' => 'javascript:history.back()']],
])
