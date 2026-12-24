@include('errors.layout', [
    'code' => 429,
    'title' => 'Terlalu banyak percobaan',
    'message' => 'Tunggu sebentar, lalu coba lagi.',
    'actions' => [['label' => 'Kembali', 'href' => 'javascript:history.back()'], ['label' => 'Ke Beranda', 'href' => '/']],
])
