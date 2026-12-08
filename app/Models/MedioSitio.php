<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Imagen de la biblioteca del sitio comercial (disco public, carpeta sitio/).
 *
 * @property int $id
 * @property string $ruta
 * @property string $nombre
 * @property string $mime
 * @property int|null $ancho
 * @property int|null $alto
 * @property int $tamano
 * @property string|null $alt
 * @property int|null $subido_por
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class MedioSitio extends Model
{
    protected $table = 'medios_sitio';

    protected $fillable = ['ruta', 'nombre', 'mime', 'ancho', 'alto', 'tamano', 'alt', 'subido_por'];

    /** URL relativa al sitio: no depende de APP_URL. */
    public function url(): string
    {
        return '/storage/'.$this->ruta;
    }

    /** ¿Alguna página (borrador, publicada o imagen social) la usa? */
    public function enUso(): bool
    {
        $url = $this->url();

        // Pocas páginas: se revisa en PHP para no depender del escape de JSON en LIKE.
        return PaginaSitio::query()->get(['imagen_social', 'bloques_borrador', 'bloques_publicados'])
            ->contains(fn (PaginaSitio $pagina): bool => $pagina->imagen_social === $url
                || str_contains((string) json_encode([$pagina->bloques_borrador, $pagina->bloques_publicados], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $url));
    }

    /**
     * @return array<string, mixed>
     */
    public function paraEditor(): array
    {
        return [
            'id' => $this->id,
            'url' => $this->url(),
            'nombre' => $this->nombre,
            'mime' => $this->mime,
            'ancho' => $this->ancho,
            'alto' => $this->alto,
            'tamano' => $this->tamano,
            'alt' => $this->alt,
            'creado' => $this->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function autor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'subido_por');
    }
}
