<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Consentimiento del tutor para el tratamiento de datos personales del
 * alumno, firmado en la escuela (presencial) o desde su teléfono (remoto).
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $alumno_id
 * @property int|null $tutor_id
 * @property int $aviso_privacidad_id
 * @property string $estado
 * @property string $canal
 * @property string|null $token_hash
 * @property Carbon|null $token_expira_en
 * @property string|null $firmante_nombre
 * @property string|null $firmante_parentesco
 * @property bool $acepta_uso_imagen
 * @property string|null $firma_ruta
 * @property string|null $documento_ruta
 * @property string|null $documento_hash
 * @property Carbon|null $firmado_en
 * @property string|null $ip
 * @property string|null $user_agent
 * @property Carbon|null $revocado_en
 * @property string|null $motivo_revocacion
 * @property int|null $solicitado_por
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Alumno $alumno
 * @property-read Tutor|null $tutor
 * @property-read AvisoPrivacidad $aviso
 */
class Consentimiento extends Model
{
    use PerteneceAInstitucion;

    protected $fillable = [
        'alumno_id', 'tutor_id', 'aviso_privacidad_id', 'estado', 'canal', 'token_hash', 'token_expira_en', 'firmante_nombre',
        'firmante_parentesco', 'acepta_uso_imagen', 'firma_ruta', 'documento_ruta', 'documento_hash', 'firmado_en', 'ip',
        'user_agent', 'revocado_en', 'motivo_revocacion', 'solicitado_por',
    ];

    protected $hidden = ['token_hash'];

    protected function casts(): array
    {
        return [
            'token_expira_en' => 'datetime',
            'firmado_en' => 'datetime',
            'revocado_en' => 'datetime',
            'acepta_uso_imagen' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<Alumno, $this>
     */
    public function alumno(): BelongsTo
    {
        return $this->belongsTo(Alumno::class);
    }

    /**
     * @return BelongsTo<Tutor, $this>
     */
    public function tutor(): BelongsTo
    {
        return $this->belongsTo(Tutor::class);
    }

    /**
     * @return BelongsTo<AvisoPrivacidad, $this>
     */
    public function aviso(): BelongsTo
    {
        return $this->belongsTo(AvisoPrivacidad::class, 'aviso_privacidad_id');
    }
}
