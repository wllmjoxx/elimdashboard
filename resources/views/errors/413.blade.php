@include('errors.layout', [
    'code' => 413,
    'title' => 'File terlalu besar',
    'message' => 'Ukuran file melebihi batas. Coba unggah file yang lebih kecil.',
    'actions' => [['label' => 'Kembali', 'href' => 'javascript:history.back()'], ['label' => 'Ke Beranda', 'href' => '/']],
])
