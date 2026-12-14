<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

/**
 * The in-app inbox: every personal notification that was also emailed.
 */
class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $page = $user->notifications()->latest()->paginate(20);

        return response()->json([
            'data' => collect($page->items())->map(fn (DatabaseNotification $notification) => [
                'id' => $notification->id,
                'title' => $notification->data['title'] ?? 'Notifikasi',
                'body' => $notification->data['body'] ?? '',
                'screen' => $notification->data['screen'] ?? null,
                'read' => $notification->read_at !== null,
                'createdAt' => $notification->created_at?->toIso8601String(),
            ]),
            'meta' => ['currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(), 'total' => $page->total()],
            'unread' => $user->unreadNotifications()->count(),
        ]);
    }

    public function read(Request $request): JsonResponse
    {
        $id = $request->validate(['id' => ['nullable', 'uuid']])['id'] ?? null;

        $request->user()->unreadNotifications()
            ->when($id !== null, fn ($query) => $query->whereKey($id))
            ->update(['read_at' => now()]);

        return response()->json(['unread' => $request->user()->unreadNotifications()->count()]);
    }
}
