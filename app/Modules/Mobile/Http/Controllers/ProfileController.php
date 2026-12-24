<?php

namespace App\Modules\Mobile\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Members\Http\Requests\UpdateProfileRequest;
use App\Modules\Members\Models\Member;
use App\Modules\Members\Support\ProfilePresenter;
use App\Support\Images\CleanImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The member's own profile (PRD 4.5), with the Members module's validation
 * and presenter. The photo is served to the app with its token.
 */
class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json($this->payload($this->member($request)));
    }

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $member = $this->member($request);
        $profile = $member->profileOrNew();
        $config = config('modules.members.photo');
        $oldPhoto = $profile->photo;

        if ($request->hasFile('photo')) {
            $profile->photo = CleanImage::store($request->file('photo'), $config['directory'], $config['disk'], 'photo');
        } elseif ($request->boolean('remove_photo')) {
            $profile->photo = null;
        }

        $profile->fill([
            'nickname' => $request->validated('nickname'),
            'birth_date' => $request->validated('birth_date'),
            'gender' => $request->validated('gender'),
            'address' => $request->validated('address'),
            'privacy_settings' => [
                'show_birthday' => $request->boolean('show_birthday'),
                'show_phone' => $request->boolean('show_phone'),
            ],
        ]);

        DB::transaction(function () use ($member, $profile, $request) {
            $member->forceFill($request->safe()->only(['name', 'phone']))->save();
            $profile->save();
        });

        if ($oldPhoto && $oldPhoto !== $profile->photo) {
            Storage::disk($config['disk'])->delete($oldPhoto);
        }

        return response()->json(['message' => 'Profil tersimpan.', ...$this->payload($member->refresh()->load(['profile', 'church:id,name']))]);
    }

    public function photo(Request $request): StreamedResponse
    {
        $path = $this->member($request)->profile?->photo;
        $disk = Storage::disk(config('modules.members.photo.disk'));

        abort_unless($path && $disk->exists($path), 404);

        return $disk->response($path, headers: ['Cache-Control' => 'private, max-age=86400']);
    }

    public function requestDeletion(Request $request): JsonResponse
    {
        $profile = $this->member($request)->profileOrNew();
        $profile->deletion_requested_at = now();
        $profile->save();

        return response()->json(['message' => 'Permintaan penghapusan akun sudah dikirim ke Admin.']);
    }

    public function cancelDeletion(Request $request): JsonResponse
    {
        $this->member($request)->profile?->update(['deletion_requested_at' => null]);

        return response()->json(['message' => 'Permintaan penghapusan akun dibatalkan.']);
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(Member $member): array
    {
        $profile = ProfilePresenter::present($member);
        $profile['photoUrl'] = $member->profile?->photo
            ? route('mobile.profile.photo', ['v' => $member->profile->updated_at?->timestamp])
            : null;

        return [
            'profile' => $profile,
            'options' => ProfilePresenter::options(),
            'photoRules' => ProfilePresenter::photoRules(),
        ];
    }

    private function member(Request $request): Member
    {
        return Member::query()->with(['profile', 'church:id,name'])->findOrFail($request->user()->id);
    }
}
