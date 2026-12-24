@include('errors.layout', [
    'code' => 404,
    'title' => 'Halaman tidak ditemukan',
    'message' => 'Alamatnya mungkin salah ketik, atau halamannya sudah dipindah atau dihapus.',
    'actions' => [['label' => 'Ke Beranda', 'href' => '/'], ['label' => 'Kembali', 'href' => 'javascript:history.back()']],
])
