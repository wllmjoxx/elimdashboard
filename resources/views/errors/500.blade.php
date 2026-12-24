@include('errors.layout', [
    'code' => 500,
    'title' => 'Ada gangguan di server',
    'message' => 'Maaf, terjadi kesalahan di pihak kami. Coba lagi beberapa saat lagi.',
    'actions' => [['label' => 'Coba lagi', 'href' => 'javascript:location.reload()'], ['label' => 'Ke Beranda', 'href' => '/']],
])
