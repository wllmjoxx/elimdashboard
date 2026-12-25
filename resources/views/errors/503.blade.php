@include('errors.layout', [
    'code' => 503,
    'title' => 'Under maintenance',
    // Nothing else to say or press: the page looks again by itself.
    'bare' => true,
])
