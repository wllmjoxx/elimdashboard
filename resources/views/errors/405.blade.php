@include('errors.layout', [
    'code' => 405,
    'title' => 'Cara membuka halaman ini salah',
    'message' => 'Coba buka lagi halamannya dari menu.',
    'actions' => [['label' => 'Ke Beranda', 'href' => '/'], ['label' => 'Kembali', 'href' => 'javascript:history.back()']],
])
