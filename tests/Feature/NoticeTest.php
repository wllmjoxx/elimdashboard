<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class NoticeTest extends TestCase
{
    use RefreshDatabase;

    public function test_feedback_reaches_the_top_bar_once(): void
    {
        $this->actingAs(User::factory()->create());
        $this->withSession(['status' => 'Jadwal tersimpan.', '_flash' => ['old' => ['status'], 'new' => []]])->get('/profil')
            ->assertInertia(fn (Assert $page) => $page->where('notice.text', 'Jadwal tersimpan.')->has('notice.id'));
        $this->get('/profil')->assertInertia(fn (Assert $page) => $page->where('notice', null));
        $this->withSession(['status' => 'two-factor-authentication-enabled'])->get('/profil')->assertInertia(fn (Assert $page) => $page->where('notice', null));
        $this->withSession(['status' => 'verification-link-sent'])->get('/profil')->assertInertia(fn (Assert $page) => $page->where('notice.text', 'Tautan verifikasi baru sudah dikirim ke email Anda.'));
    }
}
