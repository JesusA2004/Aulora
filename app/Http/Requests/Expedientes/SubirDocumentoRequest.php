<?php

namespace App\Http\Requests\Expedientes;

use App\Models\Documento;
use App\Models\TipoDocumento;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Un documento por archivo (PDF/JPG/PNG/HEIC) o por varias fotos de cámara
 * que se combinan en un PDF. La autorización se hace en el controlador.
 */
class SubirDocumentoRequest extends FormRequest
{
    public const MAX_KB = 15360;

    public const MAX_FOTOS = 20;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * Al reemplazar, el nuevo archivo hereda tipo y nombre del anterior.
     */
    protected function prepareForValidation(): void
    {
        $anterior = $this->route('documento') !== null ? Documento::query()->find($this->route('documento')) : null;

        if ($anterior !== null) {
            $this->mergeIfMissing(['tipo_documento_id' => $anterior->tipo_documento_id, 'nombre' => $anterior->nombre]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $tipos = 'mimes:pdf,jpg,jpeg,png,heic,heif,webp';

        return [
            'tipo_documento_id' => ['nullable', 'integer'],
            'nombre' => ['nullable', 'string', 'max:150', 'required_without:tipo_documento_id'],
            'vence_en' => ['nullable', 'date_format:Y-m-d'],
            'archivo' => ['required_without:fotos', 'nullable', 'file', $tipos, 'max:'.self::MAX_KB],
            'fotos' => ['required_without:archivo', 'nullable', 'array', 'min:1', 'max:'.self::MAX_FOTOS],
            'fotos.*' => ['file', 'mimes:jpg,jpeg,png,heic,heif,webp', 'max:'.self::MAX_KB],
            'origen' => ['nullable', 'in:archivo,camara'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $id = $this->input('tipo_documento_id');

                if ($id === null || $id === '') {
                    return;
                }

                $tipo = TipoDocumento::query()->find($id);
                $aplica = $this->route('tipo') ?? Documento::query()->find($this->route('documento'))?->documentable_type;

                if ($tipo === null || $tipo->aplica_a !== $aplica) {
                    $validator->errors()->add('tipo_documento_id', 'Elige un tipo de documento del catálogo.');
                } elseif ($tipo->requiere_vigencia && ! $this->filled('vence_en')) {
                    $validator->errors()->add('vence_en', 'Este documento tiene vigencia: indica la fecha en que vence.');
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'archivo.required_without' => 'Elige un archivo o toma una foto del documento.',
            'fotos.required_without' => 'Elige un archivo o toma una foto del documento.',
            'archivo.mimes' => 'El archivo debe ser PDF, JPG, PNG o HEIC.',
            'fotos.*.mimes' => 'Las fotos deben ser JPG, PNG o HEIC.',
            'archivo.max' => 'El archivo pesa más de 15 MB.',
            'fotos.*.max' => 'Una de las fotos pesa más de 15 MB.',
            'fotos.max' => 'Puedes combinar hasta 20 fotos en un documento.',
            'nombre.required_without' => 'Escribe el nombre del documento.',
        ];
    }
}
