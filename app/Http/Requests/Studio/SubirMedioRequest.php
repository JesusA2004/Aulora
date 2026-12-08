<?php

namespace App\Http\Requests\Studio;

use Illuminate\Foundation\Http\FormRequest;

class SubirMedioRequest extends FormRequest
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
            'archivo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:'.config('studio.medios.maximo_kb', 8192)],
            'alt' => ['nullable', 'string', 'max:200'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'archivo.required' => 'Elige una imagen.',
            'archivo.mimes' => 'Sube una imagen JPG, PNG o WebP.',
            'archivo.mimetypes' => 'Sube una imagen JPG, PNG o WebP.',
            'archivo.max' => 'La imagen pesa más de 8 MB.',
        ];
    }
}
