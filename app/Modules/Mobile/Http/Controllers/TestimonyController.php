<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Testimonies\Http\Requests\StoreTestimonyRequest;
use App\Modules\Testimonies\Models\Testimony;
use App\Modules\Testimonies\Support\TestimonyFeed;
use Illuminate\Http\JsonResponse;

/**
 * Kesaksian (PRD 4.7). Sending stays anonymous: the token is never linked to
 * the testimony, and captcha applies signed in or not.
 */
class TestimonyController extends Controller
{
    public function index(TestimonyFeed $feed): JsonResponse
    {
        $testimonies = Testimony::query()->approved()->paginate((int) config('modules.testimonies.per_page'));

        return response()->json([
            'data' => collect($testimonies->items())->map(fn (Testimony $testimony) => $feed->present($testimony))->values(),
            'meta' => ['currentPage' => $testimonies->currentPage(), 'lastPage' => $testimonies->lastPage(), 'total' => $testimonies->total()],
        ]);
    }

    public function store(StoreTestimonyRequest $request): JsonResponse
    {
        Testimony::query()->create($request->safe()->only(['title', 'body', 'category', 'display_name']));

        return response()->json([
            'message' => 'Terima kasih sudah berbagi. Kesaksian Anda akan tampil setelah ditinjau Admin.',
        ], 201);
    }
}
