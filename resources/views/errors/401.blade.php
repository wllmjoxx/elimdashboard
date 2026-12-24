@include('errors.layout', [
    'code' => 401,
    'title' => 'Silakan masuk dulu',
    'message' => 'Halaman ini hanya untuk akun yang sudah masuk.',
    'actions' => [['label' => 'Masuk', 'href' => '/login'], ['label' => 'Ke Beranda', 'href' => '/']],
])
