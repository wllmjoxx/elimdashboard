<?php

namespace App\Modules\Teams\Http\Requests;

use App\Modules\Teams\Enums\TeamLevel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'level' => ['required', Rule::enum(TeamLevel::class)],
            'team_role_id' => ['nullable', 'integer'],
            'joined_at' => ['nullable', 'date', 'before_or_equal:today'],
        ];
    }

    public function attributes(): array
    {
        return ['level' => 'tingkatan', 'team_role_id' => 'akses lanjutan', 'joined_at' => 'tanggal bergabung'];
    }
}
