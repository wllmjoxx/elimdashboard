@include('errors.layout', [
    'code' => 503,
    'title' => 'Sedang ada pembaruan',
    'message' => 'Website GGP Elim sedang diperbarui dan akan kembali sebentar lagi. Halaman ini memuat ulang sendiri.',
    'actions' => [['label' => 'Muat ulang', 'href' => 'javascript:location.reload()']],
])
