<?php

namespace App\Services\Studio;

use App\Models\PaginaSitio;
use App\Models\User;
use App\Models\VersionPaginaSitio;
use Illuminate\Support\Facades\DB;

/**
 * Publicación, despublicación y restauración de páginas del sitio.
 */
class PublicadorPaginas
{
    /** Versiones que se conservan por página. */
    public const MAXIMO_VERSIONES = 40;

    /**
     * @param  list<array<string, mixed>>  $bloques  Ya validados.
     */
    public function publicar(PaginaSitio $pagina, array $bloques, ?User $usuario, ?string $nota = null): VersionPaginaSitio
    {
        return DB::transaction(function () use ($pagina, $bloques, $usuario, $nota): VersionPaginaSitio {
            $pagina->forceFill([
                'bloques_borrador' => $bloques,
                'bloques_publicados' => $bloques,
                'estado' => PaginaSitio::PUBLICADA,
                'publicada_en' => now(),
                'actualizado_por' => $usuario?->id,
            ])->save();

            $version = $pagina->versiones()->create([
                'bloques' => $bloques,
                'nota' => $nota !== null && trim($nota) !== '' ? ValidadorBloques::texto(trim($nota)) : 'Publicación',
                'creado_por' => $usuario?->id,
            ]);

            $this->podar($pagina);

            return $version;
        });
    }

    public function despublicar(PaginaSitio $pagina, ?User $usuario): void
    {
        $pagina->forceFill([
            'bloques_publicados' => null,
            'estado' => PaginaSitio::BORRADOR,
            'actualizado_por' => $usuario?->id,
        ])->save();
    }

    /**
     * Lleva una versión al borrador. Si el borrador actual no está guardado en
     * ninguna versión, se respalda antes para no perderlo.
     */
    public function restaurar(PaginaSitio $pagina, VersionPaginaSitio $version, ?User $usuario): void
    {
        DB::transaction(function () use ($pagina, $version, $usuario): void {
            $ultima = $pagina->versiones()->latest('id')->first();

            if ($pagina->bloques_borrador !== [] && $ultima?->bloques != $pagina->bloques_borrador) {
                $pagina->versiones()->create([
                    'bloques' => $pagina->bloques_borrador,
                    'nota' => 'Respaldo antes de restaurar',
                    'creado_por' => $usuario?->id,
                ]);
            }

            $pagina->forceFill([
                'bloques_borrador' => $version->bloques,
                'actualizado_por' => $usuario?->id,
            ])->save();

            $this->podar($pagina);
        });
    }

    private function podar(PaginaSitio $pagina): void
    {
        $conservar = $pagina->versiones()->latest('id')->limit(self::MAXIMO_VERSIONES)->pluck('id');

        $pagina->versiones()->whereNotIn('id', $conservar)->delete();
    }
}
