<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Support\CurrentChurch;
use App\Modules\Mobile\Models\MobileDevice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Registers a phone for push notifications and stores which topics it
 * wants. Signed in, the phone also gets personal messages (prayer status).
 */
class DeviceController extends Controller
{
    public function update(Request $request, CurrentChurch $current): JsonResponse
    {
        $data = $request->validate([
            'push_token' => ['required', 'string', 'max:255', 'regex:/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/'],
            'platform' => ['required', Rule::in(['ios', 'android'])],
            'app_version' => ['nullable', 'string', 'max:20'],
            'topics' => ['sometimes', 'array'],
            'topics.*' => ['boolean'],
        ], ['push_token.regex' => 'Token notifikasi tidak valid.']);

        $user = $request->user();
        $device = MobileDevice::query()->firstOrNew(['push_token' => $data['push_token']]);

        $device->fill([
            'platform' => $data['platform'],
            'app_version' => $data['app_version'] ?? $device->app_version,
            'user_id' => $user?->getAuthIdentifier(),
            'church_id' => $user?->church_id ?? $current->idForNewRecords(),
            'last_seen_at' => now(),
        ]);

        foreach (MobileDevice::TOPICS as $topic) {
            if (array_key_exists($topic, $data['topics'] ?? [])) {
                $device->setAttribute("notify_{$topic}", (bool) $data['topics'][$topic]);
            }
        }

        $device->save();

        return response()->json(['topics' => $device->topics()]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $token = $request->validate(['push_token' => ['required', 'string', 'max:255']])['push_token'];

        MobileDevice::query()->where('push_token', $token)->delete();

        return response()->json(['message' => 'Notifikasi dimatikan untuk perangkat ini.']);
    }
}
