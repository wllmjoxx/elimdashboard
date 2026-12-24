@include('errors.layout', [
    'code' => 403,
    'title' => 'Anda tidak punya akses',
    'message' => 'Akun Anda belum punya izin untuk membuka halaman ini. Hubungi Admin bila Anda merasa seharusnya bisa.',
    'actions' => [['label' => 'Ke Beranda', 'href' => '/'], ['label' => 'Kembali', 'href' => 'javascript:history.back()']],
])
