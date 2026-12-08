<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Página del sitio comercial editable desde el Studio (nivel plataforma).
 *
 * @property int $id
 * @property string $titulo
 * @property string $slug
 * @property bool $es_inicio
 * @property string|null $descripcion_seo
 * @property string|null $imagen_social
 * @property list<array<string, mixed>> $bloques_borrador
 * @property list<array<string, mixed>>|null $bloques_publicados
 * @property string $estado
 * @property Carbon|null $publicada_en
 * @property int $orden
 * @property bool $en_menu
 * @property int|null $actualizado_por
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class PaginaSitio extends Model
{
    public const BORRADOR = 'borrador';

    public const PUBLICADA = 'publicada';

    protected $table = 'paginas_sitio';

    protected $fillable = [
        'titulo', 'slug', 'es_inicio', 'descripcion_seo', 'imagen_social', 'bloques_borrador',
        'bloques_publicados', 'estado', 'publicada_en', 'orden', 'en_menu', 'actualizado_por',
    ];

    protected $attributes = [
        'bloques_borrador' => '[]',
        'estado' => self::BORRADOR,
    ];

    protected function casts(): array
    {
        return [
            'es_inicio' => 'boolean',
            'en_menu' => 'boolean',
            'bloques_borrador' => 'array',
            'bloques_publicados' => 'array',
            'publicada_en' => 'datetime',
        ];
    }

    /**
     * @param  Builder<PaginaSitio>  $query
     */
    public function scopePublicadas(Builder $query): void
    {
        $query->where('estado', self::PUBLICADA)->whereNotNull('bloques_publicados');
    }

    public function estaPublicada(): bool
    {
        return $this->estado === self::PUBLICADA && $this->bloques_publicados !== null;
    }

    /** El borrador difiere de lo que ve el público. */
    public function tieneCambiosSinPublicar(): bool
    {
        return ! $this->estaPublicada() || $this->bloques_borrador != $this->bloques_publicados;
    }

    /** Dirección pública de la página. */
    public function url(): string
    {
        return $this->es_inicio ? '/' : '/p/'.$this->slug;
    }

    /**
     * @return HasMany<VersionPaginaSitio, $this>
     */
    public function versiones(): HasMany
    {
        return $this->hasMany(VersionPaginaSitio::class, 'pagina_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actualizado_por');
    }

    /**
     * Forma pública que consume el renderizador (`PaginaSitio` en tipos.ts).
     *
     * @return array<string, mixed>
     */
    public function paraPublico(): array
    {
        return [
            'titulo' => $this->titulo,
            'slug' => $this->slug,
            'descripcion_seo' => $this->descripcion_seo,
            'imagen_social' => $this->imagen_social,
            'bloques' => $this->bloques_publicados ?? [],
        ];
    }

    /**
     * Páginas publicadas que aparecen en el menú del sitio.
     *
     * @return list<array{titulo: string, href: string}>
     */
    public static function menu(): array
    {
        return self::query()->publicadas()->where('en_menu', true)
            ->orderByDesc('es_inicio')->orderBy('orden')->orderBy('id')
            ->get(['titulo', 'slug', 'es_inicio'])
            ->map(fn (PaginaSitio $pagina): array => ['titulo' => $pagina->titulo, 'href' => $pagina->url()])
            ->values()->all();
    }
}
