<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ErrorPagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_missing_pages_use_the_site_error_page(): void
    {
        $this->get('/halaman-yang-tidak-ada')
            ->assertNotFound()
            ->assertSee('Halaman tidak ditemukan')
            ->assertSee('Ke Beranda');
    }

    public function test_each_status_has_its_own_message(): void
    {
        Route::get('/_test/{status}', fn (int $status) => abort($status))->middleware('web');

        foreach ([403 => 'Anda tidak punya akses', 419 => 'Sesi sudah berakhir', 429 => 'Terlalu banyak percobaan', 503 => 'Sedang ada pembaruan', 418 => 'Halaman tidak bisa dibuka', 502 => 'Ada gangguan di server'] as $status => $title) {
            $this->get("/_test/{$status}")->assertStatus($status)->assertSee($title);
        }
    }

    public function test_server_errors_hide_details_when_debug_is_off(): void
    {
        config(['app.debug' => false]);
        Route::get('/_test/crash', fn () => throw new \RuntimeException('rahasia-internal'))->middleware('web');

        $this->get('/_test/crash')
            ->assertStatus(500)
            ->assertSee('Ada gangguan di server')
            ->assertDontSee('rahasia-internal');
    }
}
