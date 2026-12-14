<?php

namespace App\Modules\Teams\Http\Requests;

use App\Modules\Teams\Enums\TeamLevel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AddMembersRequest extends FormRequest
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
            // Pasted text or a list: "a@x.com, b@y.com" / ["a@x.com"].
            'emails' => ['required'],
            'level' => ['sometimes', Rule::enum(TeamLevel::class)],
            'team_role_id' => ['nullable', 'integer'],
        ];
    }

    public function attributes(): array
    {
        return ['emails' => 'email', 'level' => 'tingkatan', 'team_role_id' => 'akses lanjutan'];
    }
}
