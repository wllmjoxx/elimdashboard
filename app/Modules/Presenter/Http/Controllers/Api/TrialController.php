<?php

namespace App\Modules\Presenter\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Enums\ChurchStatus;
use App\Modules\Presenter\Enums\PlanKey;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Models\Setting;
use App\Modules\Presenter\Support\Codes;
use App\Modules\Presenter\Support\HardwareId;
use App\Modules\Presenter\Support\LicenseTokens;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Starting a trial from the app: send the details, confirm the emailed code,
 * and the trial runs. Nobody on the team has to approve it; one PC and one
 * email get one trial.
 */
class TrialController extends Controller
{
    public function __construct(private readonly Codes $codes, private readonly LicenseTokens $tokens) {}

    public function store(Request $request): JsonResponse
    {
        abort_unless($this->tokens->ready(), 503);
        $this->normalize($request);

        $church = Rule::requiredIf(fn () => $request->input('type') === PlanKey::Church->value);

        $data = $request->validate([
            'type' => ['required', Rule::enum(PlanKey::class)],
            'name' => ['required', 'string', 'max:120'],
            'city' => ['required', 'string', 'max:80'],
            'contact_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'whatsapp' => ['required', 'string', 'max:30', 'regex:/^\+?[0-9 ()-]{8,30}$/'],
            'church_address' => [$church, 'nullable', 'string', 'max:255'],
            'church_link' => [$church, 'nullable', 'url:http,https', 'max:255'],
            'hardware_id' => ['required', 'regex:'.HardwareId::PATTERN],
            'pc_name' => ['nullable', 'string', 'max:80'],
            'app_version' => ['nullable', 'string', 'max:20'],
        ], [], [
            'type' => 'jenis', 'name' => 'nama', 'city' => 'kota', 'contact_name' => 'nama PIC', 'whatsapp' => 'WhatsApp',
            'church_address' => 'alamat gereja', 'church_link' => 'link gereja', 'hardware_id' => 'kode PC',
        ]);

        if (Customer::query()->where('hardware_id', $data['hardware_id'])->exists()) {
            return $this->used('PC ini sudah pernah memakai trial.');
        }

        $this->codes->send("trial:{$data['hardware_id']}", $data['email'], 'memulai trial Elim Presenter', $data);

        return response()->json(['status' => 'code_sent'], 202);
    }

    public function verify(Request $request): JsonResponse
    {
        abort_unless($this->tokens->ready(), 503);
        $this->normalize($request);

        $input = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'hardware_id' => ['required', 'regex:'.HardwareId::PATTERN],
            'code' => ['required', 'string', 'max:12'],
        ]);

        $data = $this->codes->use("trial:{$input['hardware_id']}", $input['email'], $input['code'])?->payload;

        if ($data === null) {
            return response()->json(['status' => 'wrong_code', 'message' => 'Kode salah atau sudah tidak berlaku.'], 422);
        }

        // Only said now: before the code, it would tell strangers who is a
        // customer.
        if (Customer::query()->where('email', $data['email'])->exists()) {
            return $this->used('Email ini sudah pernah memakai trial.');
        }

        try {
            $customer = Customer::query()->create([
                ...$data,
                'code' => Customer::newCode(),
                'church_status' => $data['type'] === PlanKey::Church->value ? ChurchStatus::Pending : ChurchStatus::None,
                'trial_ends_at' => now()->addDays(Setting::number('trial_days')),
                'last_seen_at' => now(),
            ]);
        } catch (UniqueConstraintViolationException) {
            return $this->used('PC atau email ini sudah pernah memakai trial.');
        }

        return response()->json(LicenseController::present($customer, $this->tokens), 201);
    }

    private function normalize(Request $request): void
    {
        $email = $request->input('email');

        $request->merge([
            'email' => is_string($email) ? Str::lower(trim($email)) : null,
            'hardware_id' => HardwareId::normalize($request->input('hardware_id')),
        ]);
    }

    private function used(string $message): JsonResponse
    {
        return response()->json(['status' => 'trial_used', 'message' => $message], 409);
    }
}
