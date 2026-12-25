<?php

namespace App\Modules\Presenter\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Models\BranchLicense;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Support\HardwareId;
use App\Modules\Presenter\Support\LicenseTokens;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The app asks for a fresh license when it opens and once a day. A customer
 * sends the code from their registration; a branch PC only its own code.
 */
class LicenseController extends Controller
{
    public function check(Request $request, LicenseTokens $tokens): JsonResponse
    {
        abort_unless($tokens->ready(), 503);

        $request->merge(['hardware_id' => HardwareId::normalize($request->input('hardware_id'))]);
        $data = $request->validate([
            'hardware_id' => ['required', 'regex:'.HardwareId::PATTERN],
            'customer_code' => ['nullable', 'string', 'max:20'],
            'app_version' => ['nullable', 'string', 'max:20'],
        ]);

        // A free branch license wins over an old trial on the same PC.
        $branch = BranchLicense::query()->open()->where('hardware_id', $data['hardware_id'])->with('church')->first();

        if ($branch?->isActive()) {
            $branch->forceFill(['last_seen_at' => now()])->save();

            return response()->json(['status' => 'branch', 'license' => $tokens->forBranch($branch)]);
        }

        $customer = isset($data['customer_code'])
            ? Customer::query()->where('code', $data['customer_code'])->where('hardware_id', $data['hardware_id'])->first()
            : null;

        if ($customer === null) {
            return response()->json(['status' => 'unknown', 'license' => null], 404);
        }

        $customer->forceFill([
            'last_seen_at' => now(),
            'app_version' => $data['app_version'] ?? $customer->app_version,
        ])->save();

        return response()->json(self::present($customer, $tokens));
    }

    /**
     * @return array<string, mixed>
     */
    public static function present(Customer $customer, LicenseTokens $tokens): array
    {
        return [
            'status' => $customer->state()->value,
            'customer_code' => $customer->code,
            'license' => $tokens->forCustomer($customer),
            'plans_url' => route('presenter.public.tiers', $customer->code),
        ];
    }
}
