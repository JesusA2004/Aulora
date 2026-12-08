<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Spatie\Permission\Traits\HasRoles;

/**
 * Usuarios de una institución (institucion_id) o de la plataforma
 * (institucion_id null y es_admin_plataforma). Los roles se asignan por
 * institución (spatie/laravel-permission con equipos).
 *
 * @property int $id
 * @property int|null $institucion_id
 * @property string $name
 * @property string|null $apellidos
 * @property string $email
 * @property string|null $telefono
 * @property bool $es_admin_plataforma
 * @property bool $activo
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property Carbon|null $ultimo_acceso_en
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Institucion|null $institucion
 */
#[Fillable(['name', 'apellidos', 'email', 'telefono', 'password', 'institucion_id', 'activo'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable, TwoFactorAuthenticatable;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'two_factor_confirmed_at' => 'datetime',
            'ultimo_acceso_en' => 'datetime',
            'password' => 'hashed',
            'es_admin_plataforma' => 'boolean',
            'activo' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<Institucion, $this>
     */
    public function institucion(): BelongsTo
    {
        return $this->belongsTo(Institucion::class);
    }

    public function nombreCompleto(): string
    {
        return trim(sprintf('%s %s', $this->name, $this->apellidos ?? ''));
    }

    public function esDePlataforma(): bool
    {
        return $this->institucion_id === null && $this->es_admin_plataforma;
    }
}
