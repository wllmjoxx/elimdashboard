@include('errors.layout', [
    'code' => 419,
    'title' => 'Sesi sudah berakhir',
    'message' => 'Halaman ini terlalu lama dibiarkan terbuka. Muat ulang, lalu coba lagi.',
    'actions' => [['label' => 'Muat ulang', 'href' => '', 'reload' => true], ['label' => 'Ke Beranda', 'href' => '/']],
])
