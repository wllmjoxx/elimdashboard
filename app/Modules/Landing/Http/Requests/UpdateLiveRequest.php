<?php

namespace App\Modules\Landing\Http\Requests;

use App\Modules\Landing\Support\YoutubeChannel;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateLiveRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'mode' => ['sometimes', 'in:manual,auto'],
            'channel' => ['nullable', 'required_if:mode,auto', 'string', 'max:200', function (string $attribute, mixed $value, \Closure $fail): void {
                if (filled($value) && YoutubeChannel::liveUrl((string) $value) === null) {
                    $fail('Isi tautan channel YouTube, misalnya https://www.youtube.com/@ggpelim.');
                }
            }],
            'url' => ['nullable', 'required_if_accepted:is_live', 'url:https', 'max:500'],
            'title' => ['nullable', 'string', 'max:120'],
            'is_live' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'channel.required_if' => 'Isi tautan channel YouTube untuk mode otomatis.',
            'url.required_if_accepted' => 'Isi tautan live streaming sebelum menandai sedang live.',
            'url.url' => 'Tautan harus diawali https://.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'url' => 'tautan live streaming',
            'title' => 'judul',
            'channel' => 'channel YouTube',
        ];
    }
}
