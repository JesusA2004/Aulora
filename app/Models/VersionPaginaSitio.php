<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $pagina_id
 * @property list<array<string, mixed>> $bloques
 * @property string|null $nota
 * @property int|null $creado_por
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class VersionPaginaSitio extends Model
{
    protected $table = 'versiones_pagina_sitio';

    protected $fillable = ['pagina_id', 'bloques', 'nota', 'creado_por'];

    protected function casts(): array
    {
        return ['bloques' => 'array'];
    }

    /**
     * @return BelongsTo<PaginaSitio, $this>
     */
    public function pagina(): BelongsTo
    {
        return $this->belongsTo(PaginaSitio::class, 'pagina_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function autor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creado_por');
    }
}
