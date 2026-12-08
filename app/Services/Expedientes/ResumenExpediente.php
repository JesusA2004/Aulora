<?php

namespace App\Services\Expedientes;

use App\Models\Alumno;
use App\Models\Documento;
use App\Models\Empleado;
use App\Models\TipoDocumento;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Estado de un expediente frente al catálogo de documentos de la institución:
 * qué se pidió, qué se entregó, qué falta, qué venció. Un expediente está
 * completo cuando cada documento obligatorio tiene un archivo validado y vigente.
 */
class ResumenExpediente
{
    /**
     * @return array{requisitos: list<array<string, mixed>>, documentos: list<array<string, mixed>>, resumen: array{obligatorios: int, cumplidos: int, pendientes: int, vencidos: int, completo: bool}}
     */
    public function paraDueno(Alumno|Empleado $dueno): array
    {
        $hoy = CarbonImmutable::today();
        $tipos = TipoDocumento::query()
            ->where('aplica_a', $dueno->getMorphClass())
            ->where('activo', true)
            ->orderBy('orden')->orderBy('nombre')
            ->get();

        /** @var Collection<int, Documento> $documentos */
        $documentos = $dueno->documentos()->with(['tipo', 'subidoPor'])->latest('id')->get();

        $requisitos = $tipos->map(function (TipoDocumento $tipo) use ($documentos, $hoy): array {
            $propios = $documentos->where('tipo_documento_id', $tipo->id);
            $vigente = $propios->first(fn (Documento $d) => $d->estado === 'validado' && ! $this->vencido($d, $hoy));
            $ultimo = $vigente ?? $propios->first();

            $estado = match (true) {
                $ultimo === null => 'falta',
                $vigente !== null => 'validado',
                $this->vencido($ultimo, $hoy) => 'vencido',
                default => $ultimo->estado,
            };

            return [
                'id' => $tipo->id,
                'nombre' => $tipo->nombre,
                'descripcion' => $tipo->descripcion,
                'obligatorio' => $tipo->obligatorio,
                'requiere_vigencia' => $tipo->requiere_vigencia,
                'estado' => $estado,
                'documento_id' => $ultimo?->id,
                'vence_en' => $ultimo?->vence_en?->toDateString(),
                'total' => $propios->count(),
            ];
        })->values();

        $obligatorios = $requisitos->where('obligatorio', true);

        return [
            'requisitos' => $requisitos->all(),
            'documentos' => $documentos->map(fn (Documento $d) => $this->documento($d, $hoy))->values()->all(),
            'resumen' => [
                'obligatorios' => $obligatorios->count(),
                'cumplidos' => $obligatorios->where('estado', 'validado')->count(),
                'pendientes' => $documentos->where('estado', 'pendiente')->count(),
                'vencidos' => $requisitos->where('estado', 'vencido')->count(),
                'completo' => $obligatorios->every(fn (array $r) => $r['estado'] === 'validado'),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function documento(Documento $d, ?CarbonImmutable $hoy = null): array
    {
        $hoy ??= CarbonImmutable::today();

        return [
            'id' => $d->id,
            'nombre' => $d->nombre,
            'tipo_documento_id' => $d->tipo_documento_id,
            'tipo' => $d->tipo?->nombre,
            'mime' => $d->mime,
            'es_imagen' => str_starts_with($d->mime, 'image/') && $d->mime !== 'image/heic',
            'es_pdf' => $d->mime === 'application/pdf',
            'tamano' => $d->tamano,
            'hash' => $d->hash,
            'origen' => $d->origen,
            'estado' => $d->estado,
            'vencido' => $this->vencido($d, $hoy),
            'observaciones' => $d->observaciones,
            'vence_en' => $d->vence_en?->toDateString(),
            'subido_por' => $d->subidoPor?->name,
            'subido_en' => $d->created_at?->toIso8601String(),
            'revisado_en' => $d->revisado_en?->toIso8601String(),
            'url_ver' => route('expedientes.documentos.ver', $d),
            'url_descargar' => route('expedientes.documentos.descargar', $d),
        ];
    }

    /**
     * Ids de los dueños (alumno o empleado) con expediente completo.
     *
     * @param  'alumno'|'empleado'  $tipo
     * @return Collection<int, int>
     */
    public function completos(string $tipo): Collection
    {
        $obligatorios = TipoDocumento::query()->where('aplica_a', $tipo)->where('activo', true)->where('obligatorio', true)->pluck('id');

        if ($obligatorios->isEmpty()) {
            return collect();
        }

        return Documento::query()
            ->where('documentable_type', $tipo)
            ->where('estado', 'validado')
            ->whereIn('tipo_documento_id', $obligatorios)
            ->where(fn ($q) => $q->whereNull('vence_en')->orWhereDate('vence_en', '>=', CarbonImmutable::today()))
            ->groupBy('documentable_id')
            ->havingRaw('COUNT(DISTINCT tipo_documento_id) = ?', [$obligatorios->count()])
            ->pluck('documentable_id');
    }

    private function vencido(Documento $d, CarbonImmutable $hoy): bool
    {
        return $d->vence_en !== null && $d->vence_en->lt($hoy);
    }
}
