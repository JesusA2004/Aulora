<?php

namespace App\Services\Reportes;

use App\Enums\EstadoCargo;
use App\Enums\EstatusAlumno;
use App\Enums\MetodoPago;
use App\Enums\Modulo;
use App\Enums\NivelEducativo;
use App\Enums\TipoBeca;
use App\Enums\TipoConcepto;
use App\Enums\TipoInscripcion;
use App\Enums\Turno;
use App\Models\Alumno;
use App\Models\Beca;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\Documento;
use App\Models\Empleado;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Pago;
use App\Models\Plantel;
use App\Models\TipoDocumento;
use App\Models\Tutor;
use App\Models\User;
use App\Services\Escolar\Catalogos;
use App\Support\Tenancy\InstitucionActual;
use BackedEnum;
use Carbon\CarbonInterface;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * Catálogo CERRADO de los reportes configurables: qué fuentes existen, qué
 * campos ofrece cada una, qué módulo y permiso exige cada fuente y cada campo,
 * y de dónde sale cada valor. No hay SQL libre ni expresiones: una definición
 * solo puede nombrar claves de esta lista. Todas las consultas usan modelos con
 * PerteneceAInstitucion, así que nunca salen de la institución activa.
 *
 * Tipos: texto, numero, moneda, porcentaje, fecha (AAAA-MM-DD), mes (AAAA-MM,
 * solo para agrupar y graficar) y catalogo (lista cerrada de valores reales).
 *
 * @phpstan-type Campo array{etiqueta: string, grupo: string, tipo: string, permiso: string|null, modulo: Modulo|null, valor: Closure(Model): mixed, opciones: (Closure(): list<string>)|null, columna: string|null, filtrable: bool}
 * @phpstan-type Fuente array{etiqueta: string, descripcion: string, icono: string, modulo: Modulo, permiso: string, consulta: Closure(list<string>): Builder<Model>, campos: array<string, Campo>}
 */
class CatalogoReportes
{
    public const PERMISO_SENSIBLE = 'alumnos.datos_sensibles';

    public const TIPOS = ['texto', 'numero', 'moneda', 'porcentaje', 'fecha', 'mes', 'catalogo'];

    /** @var array<string, Fuente>|null */
    private ?array $fuentes = null;

    /** @var array<int, string>|null */
    private ?array $ciclos = null;

    /** @var EloquentCollection<int, TipoDocumento>|null */
    private ?EloquentCollection $obligatorios = null;

    public function __construct(private readonly InstitucionActual $contexto) {}

    /**
     * @return array<string, Fuente>
     */
    public function fuentes(): array
    {
        return $this->fuentes ??= [
            'alumnos' => [
                'etiqueta' => 'Alumnos',
                'descripcion' => 'Un renglón por alumno con su inscripción actual, tutores y saldo.',
                'icono' => 'graduation-cap',
                'modulo' => Modulo::ControlEscolar,
                'permiso' => 'alumnos.ver',
                'consulta' => fn (array $necesarios): Builder => Alumno::query()
                    ->select('alumnos.*')
                    ->with(['plantel', 'inscripcionActual.grupo.grado', 'inscripcionActual.cicloEscolar'])
                    ->when(array_intersect($necesarios, ['tutor_principal', 'tutor_parentesco', 'tutor_telefono', 'tutor_correo', 'tutores_numero']) !== [], fn (Builder $q) => $q->with('tutores'))
                    ->when(in_array('consentimiento', $necesarios, true), fn (Builder $q) => $q->with('consentimientos'))
                    ->when(in_array('becas_activas', $necesarios, true), fn (Builder $q) => $q->with(['becas' => fn ($b) => $b->where('activa', true)]))
                    ->when(in_array('saldo', $necesarios, true), fn (Builder $q) => $q->addSelect(['saldo_reporte' => $this->subconsultaSaldo()])),
                'campos' => $this->camposAlumno(),
            ],
            'inscripciones' => [
                'etiqueta' => 'Inscripciones',
                'descripcion' => 'Altas, reinscripciones y bajas por ciclo, grupo y tipo.',
                'icono' => 'clipboard-list',
                'modulo' => Modulo::ControlEscolar,
                'permiso' => 'alumnos.ver',
                'consulta' => fn (array $necesarios): Builder => Inscripcion::query()->with(['alumno.plantel', 'grupo.grado', 'cicloEscolar']),
                'campos' => $this->camposInscripcion(),
            ],
            'tutores' => [
                'etiqueta' => 'Tutores',
                'descripcion' => 'Madres, padres y tutores con los alumnos a su cargo.',
                'icono' => 'users',
                'modulo' => Modulo::ControlEscolar,
                'permiso' => 'alumnos.ver',
                'consulta' => fn (array $necesarios): Builder => Tutor::query()->with(['alumnos.plantel', 'alumnos.inscripcionActual.grupo.grado']),
                'campos' => $this->camposTutor(),
            ],
            'cargos' => [
                'etiqueta' => 'Cargos',
                'descripcion' => 'Colegiaturas y demás adeudos con su saldo y vencimiento.',
                'icono' => 'receipt-text',
                'modulo' => Modulo::Finanzas,
                'permiso' => 'finanzas.ver',
                'consulta' => fn (array $necesarios): Builder => Cargo::query()->with(['alumno.plantel', 'alumno.inscripcionActual.grupo.grado', 'concepto']),
                'campos' => $this->camposCargo(),
            ],
            'pagos' => [
                'etiqueta' => 'Pagos',
                'descripcion' => 'Pagos recibidos por fecha, método y alumno.',
                'icono' => 'wallet',
                'modulo' => Modulo::Finanzas,
                'permiso' => 'finanzas.ver',
                'consulta' => fn (array $necesarios): Builder => Pago::query()
                    ->with(['alumno.plantel', 'alumno.inscripcionActual.grupo.grado', 'registrador'])
                    ->when(in_array('conceptos', $necesarios, true), fn (Builder $q) => $q->with('aplicaciones.cargo')),
                'campos' => $this->camposPago(),
            ],
            'becas' => [
                'etiqueta' => 'Becas',
                'descripcion' => 'Becas y descuentos otorgados por ciclo y tipo.',
                'icono' => 'award',
                'modulo' => Modulo::Finanzas,
                'permiso' => 'finanzas.ver',
                'consulta' => fn (array $necesarios): Builder => Beca::query()->with(['alumno.plantel', 'alumno.inscripcionActual.grupo.grado']),
                'campos' => $this->camposBeca(),
            ],
            'personal' => [
                'etiqueta' => 'Personal',
                'descripcion' => 'Docentes y personal administrativo con su antigüedad y expediente.',
                'icono' => 'id-card',
                'modulo' => Modulo::RecursosHumanos,
                'permiso' => 'personal.ver',
                'consulta' => fn (array $necesarios): Builder => Empleado::query()
                    ->with('plantel')
                    ->when(array_intersect($necesarios, ['documentos_entregados', 'documentos_faltantes', 'expediente']) !== [], fn (Builder $q) => $q->with('documentos')),
                'campos' => $this->camposEmpleado(),
            ],
            'expedientes' => [
                'etiqueta' => 'Expedientes',
                'descripcion' => 'Completitud del expediente de cada alumno contra los documentos obligatorios.',
                'icono' => 'folder-check',
                'modulo' => Modulo::ControlEscolar,
                'permiso' => 'expedientes.ver',
                'consulta' => fn (array $necesarios): Builder => Alumno::query()->with(['plantel', 'inscripcionActual.grupo.grado', 'documentos']),
                'campos' => $this->camposExpediente(),
            ],
        ];
    }

    /**
     * @return Fuente|null
     */
    public function fuente(string $clave): ?array
    {
        return $this->fuentes()[$clave] ?? null;
    }

    /**
     * La institución tiene el módulo y el usuario el permiso de la fuente.
     *
     * @param  Fuente  $fuente
     */
    public function puedeFuente(User $usuario, array $fuente): bool
    {
        $institucion = $this->contexto->obtener();

        return $institucion !== null
            && $institucion->tieneModulo($fuente['modulo'])
            && $usuario->can($fuente['permiso']);
    }

    /**
     * @param  Campo  $campo
     */
    public function puedeCampo(User $usuario, array $campo): bool
    {
        if ($campo['modulo'] !== null && ! ($this->contexto->obtener()?->tieneModulo($campo['modulo']) ?? false)) {
            return false;
        }

        return $campo['permiso'] === null || $usuario->can($campo['permiso']);
    }

    /**
     * Lo que ve el constructor: solo fuentes y campos permitidos, sin cierres.
     *
     * @return list<array{clave: string, etiqueta: string, descripcion: string, icono: string, campos: list<array{clave: string, etiqueta: string, grupo: string, tipo: string, restringido: bool, filtrable: bool}>}>
     */
    public function paraUsuario(User $usuario): array
    {
        $resultado = [];

        foreach ($this->fuentes() as $clave => $fuente) {
            if (! $this->puedeFuente($usuario, $fuente)) {
                continue;
            }

            $campos = [];

            foreach ($fuente['campos'] as $claveCampo => $campo) {
                if ($this->puedeCampo($usuario, $campo)) {
                    $campos[] = [
                        'clave' => $claveCampo,
                        'etiqueta' => $campo['etiqueta'],
                        'grupo' => $campo['grupo'],
                        'tipo' => $campo['tipo'],
                        'restringido' => $campo['permiso'] !== null,
                        'filtrable' => $campo['filtrable'],
                    ];
                }
            }

            $resultado[] = [
                'clave' => $clave,
                'etiqueta' => $fuente['etiqueta'],
                'descripcion' => $fuente['descripcion'],
                'icono' => $fuente['icono'],
                'campos' => $campos,
            ];
        }

        return $resultado;
    }

    /**
     * Valores reales de un campo de catálogo (para el filtro «es alguno de»).
     *
     * @return list<string>|null null si el campo no existe, no es de catálogo o no está permitido.
     */
    public function opciones(User $usuario, string $claveFuente, string $claveCampo): ?array
    {
        $fuente = $this->fuente($claveFuente);
        $campo = $fuente['campos'][$claveCampo] ?? null;

        if ($fuente === null || $campo === null || $campo['opciones'] === null || ! $this->puedeFuente($usuario, $fuente) || ! $this->puedeCampo($usuario, $campo)) {
            return null;
        }

        return array_values(array_unique(array_filter(($campo['opciones'])(), fn (mixed $v): bool => is_string($v) && $v !== '')));
    }

    // ── Fuentes ──────────────────────────────────────────────────────────

    /**
     * @return array<string, Campo>
     */
    private function camposAlumno(): array
    {
        $inscripcion = fn (Alumno $a): ?Inscripcion => $a->inscripcionActual;
        $tutor = fn (Alumno $a): ?Tutor => $a->tutores->firstWhere('pivot.responsable_pago', true) ?? $a->tutores->first();

        return [
            'matricula' => $this->campo('Matrícula', 'Alumno', 'texto', fn (Alumno $a) => $a->matricula, columna: 'alumnos.matricula'),
            'nombre_lista' => $this->campo('Alumno (apellidos primero)', 'Alumno', 'texto', fn (Alumno $a) => $this->apellidosPrimero($a->apellido_paterno, $a->apellido_materno, $a->nombre)),
            'nombre_completo' => $this->campo('Nombre completo', 'Alumno', 'texto', fn (Alumno $a) => $a->nombreCompleto()),
            'nombre' => $this->campo('Nombre(s)', 'Alumno', 'texto', fn (Alumno $a) => $a->nombre, columna: 'alumnos.nombre'),
            'apellido_paterno' => $this->campo('Apellido paterno', 'Alumno', 'texto', fn (Alumno $a) => $a->apellido_paterno, columna: 'alumnos.apellido_paterno'),
            'apellido_materno' => $this->campo('Apellido materno', 'Alumno', 'texto', fn (Alumno $a) => $a->apellido_materno, columna: 'alumnos.apellido_materno'),
            'sexo' => $this->campo('Sexo', 'Alumno', 'catalogo', fn (Alumno $a) => $this->sexo($a->sexo), opciones: fn () => array_values(Catalogos::SEXOS)),
            'estatus' => $this->campo('Estatus', 'Alumno', 'catalogo', fn (Alumno $a) => $a->estatus->etiqueta(), opciones: fn () => $this->etiquetasEnum(EstatusAlumno::cases())),
            'fecha_ingreso' => $this->campo('Fecha de ingreso', 'Alumno', 'fecha', fn (Alumno $a) => $this->fecha($a->fecha_ingreso), columna: 'alumnos.fecha_ingreso'),
            'fecha_baja' => $this->campo('Fecha de baja', 'Alumno', 'fecha', fn (Alumno $a) => $this->fecha($a->fecha_baja), columna: 'alumnos.fecha_baja'),
            'motivo_baja' => $this->campo('Motivo de baja', 'Alumno', 'texto', fn (Alumno $a) => $a->motivo_baja),
            'curp' => $this->campo('CURP', 'Datos sensibles', 'texto', fn (Alumno $a) => $a->curp, permiso: self::PERMISO_SENSIBLE),
            'fecha_nacimiento' => $this->campo('Fecha de nacimiento', 'Datos sensibles', 'fecha', fn (Alumno $a) => $this->fecha($a->fecha_nacimiento), permiso: self::PERMISO_SENSIBLE),
            'edad' => $this->campo('Edad', 'Alumno', 'numero', fn (Alumno $a) => $a->fecha_nacimiento?->age, agregado: 'promedio'),
            'tipo_sangre' => $this->campo('Tipo de sangre', 'Datos sensibles', 'texto', fn (Alumno $a) => $a->tipo_sangre, permiso: self::PERMISO_SENSIBLE),
            'alergias' => $this->campo('Alergias', 'Datos sensibles', 'texto', fn (Alumno $a) => $a->alergias, permiso: self::PERMISO_SENSIBLE),
            ...$this->camposUbicacion($inscripcion, fn (Alumno $a): ?Plantel => $a->plantel, 'Escolaridad'),
            'ciclo' => $this->campo('Ciclo escolar', 'Escolaridad', 'catalogo', fn (Alumno $a) => $inscripcion($a)?->cicloEscolar?->nombre, opciones: fn () => $this->nombresCiclos()),
            'tipo_inscripcion' => $this->campo('Tipo de inscripción', 'Escolaridad', 'catalogo', fn (Alumno $a) => $inscripcion($a)?->tipo->etiqueta(), opciones: fn () => $this->etiquetasEnum(TipoInscripcion::cases())),
            'tutor_principal' => $this->campo('Tutor principal', 'Tutores', 'texto', fn (Alumno $a) => $tutor($a)?->nombreCompleto()),
            'tutor_parentesco' => $this->campo('Parentesco del tutor', 'Tutores', 'texto', fn (Alumno $a) => $this->parentesco($tutor($a)?->pivot?->getAttribute('parentesco'))),
            'tutor_telefono' => $this->campo('Teléfono del tutor', 'Tutores', 'texto', fn (Alumno $a) => $tutor($a)?->telefono, permiso: self::PERMISO_SENSIBLE),
            'tutor_correo' => $this->campo('Correo del tutor', 'Tutores', 'texto', fn (Alumno $a) => $tutor($a)?->correo, permiso: self::PERMISO_SENSIBLE),
            'tutores_numero' => $this->campo('Número de tutores', 'Tutores', 'numero', fn (Alumno $a) => $a->tutores->count()),
            'consentimiento' => $this->campo('Consentimiento de datos', 'Expediente', 'catalogo', fn (Alumno $a) => $this->estadoConsentimiento($a), opciones: fn () => ['Firmado', 'Pendiente', 'Revocado', 'Sin solicitar']),
            'becas_activas' => $this->campo('Beca activa', 'Finanzas', 'porcentaje', fn (Alumno $a) => $a->becas->isEmpty() ? null : (float) $a->becas->max('porcentaje'), permiso: 'finanzas.ver', modulo: Modulo::Finanzas),
            'saldo' => $this->campo('Saldo pendiente', 'Finanzas', 'moneda', fn (Alumno $a) => (float) ($a->getAttribute('saldo_reporte') ?? 0), permiso: 'finanzas.ver', modulo: Modulo::Finanzas),
        ];
    }

    /**
     * @return array<string, Campo>
     */
    private function camposInscripcion(): array
    {
        return [
            'fecha' => $this->campo('Fecha de inscripción', 'Inscripción', 'fecha', fn (Inscripcion $i) => $this->fecha($i->fecha), columna: 'inscripciones.fecha'),
            'mes' => $this->campo('Mes de inscripción', 'Inscripción', 'mes', fn (Inscripcion $i) => $i->fecha->format('Y-m')),
            'tipo' => $this->campo('Tipo', 'Inscripción', 'catalogo', fn (Inscripcion $i) => $i->tipo->etiqueta(), opciones: fn () => $this->etiquetasEnum(TipoInscripcion::cases())),
            'estado' => $this->campo('Estado', 'Inscripción', 'catalogo', fn (Inscripcion $i) => $i->estado->etiqueta(), opciones: fn () => ['Activa', 'Baja', 'Concluida']),
            'ciclo' => $this->campo('Ciclo escolar', 'Inscripción', 'catalogo', fn (Inscripcion $i) => $i->cicloEscolar?->nombre, opciones: fn () => $this->nombresCiclos()),
            'fecha_baja' => $this->campo('Fecha de baja', 'Inscripción', 'fecha', fn (Inscripcion $i) => $this->fecha($i->fecha_baja), columna: 'inscripciones.fecha_baja'),
            'motivo_baja' => $this->campo('Motivo de baja', 'Inscripción', 'texto', fn (Inscripcion $i) => $i->motivo_baja),
            'matricula' => $this->campo('Matrícula', 'Alumno', 'texto', fn (Inscripcion $i) => $i->alumno?->matricula),
            'alumno' => $this->campo('Alumno (apellidos primero)', 'Alumno', 'texto', fn (Inscripcion $i) => $i->alumno ? $this->apellidosPrimero($i->alumno->apellido_paterno, $i->alumno->apellido_materno, $i->alumno->nombre) : null),
            'estatus_alumno' => $this->campo('Estatus del alumno', 'Alumno', 'catalogo', fn (Inscripcion $i) => $i->alumno?->estatus->etiqueta(), opciones: fn () => $this->etiquetasEnum(EstatusAlumno::cases())),
            ...$this->camposUbicacion(fn (Inscripcion $i): Inscripcion => $i, fn (Inscripcion $i): ?Plantel => $i->alumno?->plantel, 'Grupo'),
        ];
    }

    /**
     * @return array<string, Campo>
     */
    private function camposTutor(): array
    {
        $alumnos = fn (Tutor $t): Collection => $t->alumnos->sortBy(fn (Alumno $a) => $a->apellido_paterno.' '.$a->nombre);

        return [
            'nombre_lista' => $this->campo('Tutor (apellidos primero)', 'Tutor', 'texto', fn (Tutor $t) => trim(($t->apellidos ?? '').' '.$t->nombre)),
            'nombre_completo' => $this->campo('Nombre completo', 'Tutor', 'texto', fn (Tutor $t) => $t->nombreCompleto()),
            'ocupacion' => $this->campo('Ocupación', 'Tutor', 'texto', fn (Tutor $t) => $t->ocupacion, columna: 'tutores.ocupacion'),
            'telefono' => $this->campo('Teléfono', 'Contacto', 'texto', fn (Tutor $t) => $t->telefono, permiso: self::PERMISO_SENSIBLE),
            'correo' => $this->campo('Correo', 'Contacto', 'texto', fn (Tutor $t) => $t->correo, permiso: self::PERMISO_SENSIBLE),
            'rfc' => $this->campo('RFC', 'Contacto', 'texto', fn (Tutor $t) => $t->rfc, permiso: self::PERMISO_SENSIBLE),
            'parentesco' => $this->campo('Parentesco', 'Alumnos a cargo', 'texto', fn (Tutor $t) => $this->parentesco($t->alumnos->first()?->pivot?->getAttribute('parentesco'))),
            'responsable_pago' => $this->campo('Responsable de pago', 'Alumnos a cargo', 'catalogo', fn (Tutor $t) => $t->alumnos->contains(fn (Alumno $a) => (bool) $a->pivot?->getAttribute('responsable_pago')) ? 'Sí' : 'No', opciones: fn () => ['Sí', 'No']),
            'contacto_emergencia' => $this->campo('Contacto de emergencia', 'Alumnos a cargo', 'catalogo', fn (Tutor $t) => $t->alumnos->contains(fn (Alumno $a) => (bool) $a->pivot?->getAttribute('contacto_emergencia')) ? 'Sí' : 'No', opciones: fn () => ['Sí', 'No']),
            'alumnos' => $this->campo('Alumnos', 'Alumnos a cargo', 'texto', fn (Tutor $t) => $alumnos($t)->map(fn (Alumno $a) => $a->nombreCompleto())->implode(', ') ?: null),
            'grupos' => $this->campo('Grupos', 'Alumnos a cargo', 'texto', fn (Tutor $t) => $alumnos($t)->map(fn (Alumno $a) => $a->inscripcionActual?->grupo ? $this->etiquetaGrupo($a->inscripcionActual->grupo) : null)->filter()->unique()->implode(', ') ?: null),
            'plantel' => $this->campo('Plantel', 'Alumnos a cargo', 'catalogo', fn (Tutor $t) => $t->alumnos->first()?->plantel?->nombre, opciones: fn () => Plantel::query()->orderBy('nombre')->pluck('nombre')->all()),
            'alumnos_numero' => $this->campo('Número de alumnos', 'Alumnos a cargo', 'numero', fn (Tutor $t) => $t->alumnos->count()),
            'alumnos_activos' => $this->campo('Alumnos activos', 'Alumnos a cargo', 'numero', fn (Tutor $t) => $t->alumnos->where('estatus', EstatusAlumno::Activo)->count()),
        ];
    }

    /**
     * @return array<string, Campo>
     */
    private function camposCargo(): array
    {
        return [
            'descripcion' => $this->campo('Descripción', 'Cargo', 'texto', fn (Cargo $c) => $c->descripcion, columna: 'cargos.descripcion'),
            'concepto' => $this->campo('Concepto', 'Cargo', 'catalogo', fn (Cargo $c) => $c->concepto?->nombre, opciones: fn () => ConceptoCobro::query()->orderBy('nombre')->pluck('nombre')->all()),
            'tipo_concepto' => $this->campo('Tipo de concepto', 'Cargo', 'catalogo', fn (Cargo $c) => $c->concepto?->tipo->etiqueta(), opciones: fn () => $this->etiquetasEnum(TipoConcepto::cases())),
            'periodo' => $this->campo('Periodo', 'Cargo', 'mes', fn (Cargo $c) => $c->periodo),
            'estado' => $this->campo('Estado', 'Cargo', 'catalogo', fn (Cargo $c) => $this->estadoCargo($c)->etiqueta(), opciones: fn () => $this->etiquetasEnum(EstadoCargo::cases())),
            'vence_en' => $this->campo('Vencimiento', 'Cargo', 'fecha', fn (Cargo $c) => $this->fecha($c->vence_en), columna: 'cargos.vence_en'),
            'mes_vencimiento' => $this->campo('Mes de vencimiento', 'Cargo', 'mes', fn (Cargo $c) => $c->vence_en->format('Y-m')),
            'dias_vencido' => $this->campo('Días de atraso', 'Cargo', 'numero', fn (Cargo $c) => $this->diasAtraso($c), agregado: 'promedio'),
            'monto' => $this->campo('Monto', 'Importes', 'moneda', fn (Cargo $c) => (float) $c->monto, columna: 'cargos.monto'),
            'descuento' => $this->campo('Descuento', 'Importes', 'moneda', fn (Cargo $c) => (float) $c->descuento, columna: 'cargos.descuento'),
            'recargo' => $this->campo('Recargo', 'Importes', 'moneda', fn (Cargo $c) => (float) $c->recargo, columna: 'cargos.recargo'),
            'total' => $this->campo('Total', 'Importes', 'moneda', fn (Cargo $c) => (float) $c->total()),
            'pagado' => $this->campo('Pagado', 'Importes', 'moneda', fn (Cargo $c) => (float) $c->pagado, columna: 'cargos.pagado'),
            'saldo' => $this->campo('Saldo', 'Importes', 'moneda', fn (Cargo $c) => $c->estado === EstadoCargo::Cancelado ? 0.0 : (float) $c->saldo()),
            ...$this->camposAlumnoRelacionado(fn (Cargo $c): ?Alumno => $c->alumno),
        ];
    }

    /**
     * @return array<string, Campo>
     */
    private function camposPago(): array
    {
        return [
            'folio' => $this->campo('Folio', 'Pago', 'texto', fn (Pago $p) => $p->folio, columna: 'pagos.folio'),
            'fecha' => $this->campo('Fecha de pago', 'Pago', 'fecha', fn (Pago $p) => $p->pagado_en->format('Y-m-d')),
            'mes' => $this->campo('Mes de pago', 'Pago', 'mes', fn (Pago $p) => $p->pagado_en->format('Y-m')),
            'metodo' => $this->campo('Método', 'Pago', 'catalogo', fn (Pago $p) => $p->metodo->etiqueta(), opciones: fn () => $this->etiquetasEnum(MetodoPago::cases())),
            'referencia' => $this->campo('Referencia', 'Pago', 'texto', fn (Pago $p) => $p->referencia),
            'monto' => $this->campo('Monto', 'Pago', 'moneda', fn (Pago $p) => (float) $p->monto, columna: 'pagos.monto'),
            'estado' => $this->campo('Estado', 'Pago', 'catalogo', fn (Pago $p) => $p->cancelado_en === null ? 'Vigente' : 'Cancelado', opciones: fn () => ['Vigente', 'Cancelado']),
            'cancelado_en' => $this->campo('Fecha de cancelación', 'Pago', 'fecha', fn (Pago $p) => $this->fecha($p->cancelado_en)),
            'motivo_cancelacion' => $this->campo('Motivo de cancelación', 'Pago', 'texto', fn (Pago $p) => $p->motivo_cancelacion),
            'registrado_por' => $this->campo('Registró', 'Pago', 'texto', fn (Pago $p) => $p->registrador?->name),
            'conceptos' => $this->campo('Conceptos pagados', 'Pago', 'texto', fn (Pago $p) => $p->aplicaciones->map(fn ($a) => $a->cargo?->descripcion)->filter()->unique()->implode(', ') ?: null),
            ...$this->camposAlumnoRelacionado(fn (Pago $p): ?Alumno => $p->alumno),
        ];
    }

    /**
     * @return array<string, Campo>
     */
    private function camposBeca(): array
    {
        return [
            'tipo' => $this->campo('Tipo de beca', 'Beca', 'catalogo', fn (Beca $b) => $b->tipo->etiqueta(), opciones: fn () => $this->etiquetasEnum(TipoBeca::cases())),
            'porcentaje' => $this->campo('Porcentaje', 'Beca', 'porcentaje', fn (Beca $b) => (float) $b->porcentaje, columna: 'becas.porcentaje'),
            'activa' => $this->campo('Vigente', 'Beca', 'catalogo', fn (Beca $b) => $b->activa ? 'Sí' : 'No', opciones: fn () => ['Sí', 'No']),
            'ciclo' => $this->campo('Ciclo escolar', 'Beca', 'catalogo', fn (Beca $b) => $this->nombreCiclo($b->ciclo_escolar_id), opciones: fn () => $this->nombresCiclos()),
            'otorgada' => $this->campo('Fecha de otorgamiento', 'Beca', 'fecha', fn (Beca $b) => $this->fecha($b->created_at)),
            'observaciones' => $this->campo('Observaciones', 'Beca', 'texto', fn (Beca $b) => $b->observaciones),
            ...$this->camposAlumnoRelacionado(fn (Beca $b): ?Alumno => $b->alumno),
        ];
    }

    /**
     * @return array<string, Campo>
     */
    private function camposEmpleado(): array
    {
        $documentos = fn (Empleado $e): array => $this->completitud($e->documentos, 'empleado');

        return [
            'numero_empleado' => $this->campo('Número de empleado', 'Persona', 'texto', fn (Empleado $e) => $e->numero_empleado, columna: 'empleados.numero_empleado'),
            'nombre_lista' => $this->campo('Nombre (apellidos primero)', 'Persona', 'texto', fn (Empleado $e) => $this->apellidosPrimero($e->apellido_paterno, $e->apellido_materno, $e->nombre)),
            'nombre_completo' => $this->campo('Nombre completo', 'Persona', 'texto', fn (Empleado $e) => $e->nombreCompleto()),
            'tipo' => $this->campo('Tipo de personal', 'Puesto', 'catalogo', fn (Empleado $e) => $this->tipoEmpleado($e->tipo), opciones: fn () => ['Docente', 'Administrativo', 'Directivo', 'Apoyo']),
            'puesto' => $this->campo('Puesto', 'Puesto', 'texto', fn (Empleado $e) => $e->puesto, columna: 'empleados.puesto'),
            'plantel' => $this->campo('Plantel', 'Puesto', 'catalogo', fn (Empleado $e) => $e->plantel?->nombre, opciones: fn () => Plantel::query()->orderBy('nombre')->pluck('nombre')->all()),
            'estatus' => $this->campo('Estatus', 'Puesto', 'catalogo', fn (Empleado $e) => mb_convert_case(str_replace('_', ' ', $e->estatus), MB_CASE_TITLE), opciones: fn () => ['Activo', 'Baja', 'Licencia']),
            'fecha_ingreso' => $this->campo('Fecha de ingreso', 'Puesto', 'fecha', fn (Empleado $e) => $this->fecha($e->fecha_ingreso), columna: 'empleados.fecha_ingreso'),
            'antiguedad' => $this->campo('Antigüedad (años)', 'Puesto', 'numero', fn (Empleado $e) => $e->fecha_ingreso === null ? null : (int) $e->fecha_ingreso->diffInYears($e->fecha_baja ?? now()), agregado: 'promedio'),
            'fecha_baja' => $this->campo('Fecha de baja', 'Puesto', 'fecha', fn (Empleado $e) => $this->fecha($e->fecha_baja), columna: 'empleados.fecha_baja'),
            'correo' => $this->campo('Correo', 'Contacto', 'texto', fn (Empleado $e) => $e->correo),
            'telefono' => $this->campo('Teléfono', 'Contacto', 'texto', fn (Empleado $e) => $e->telefono),
            'curp' => $this->campo('CURP', 'Datos sensibles', 'texto', fn (Empleado $e) => $e->curp, permiso: 'personal.gestionar'),
            'rfc' => $this->campo('RFC', 'Datos sensibles', 'texto', fn (Empleado $e) => $e->rfc, permiso: 'personal.gestionar'),
            'nss' => $this->campo('NSS', 'Datos sensibles', 'texto', fn (Empleado $e) => $e->nss, permiso: 'personal.gestionar'),
            'documentos_entregados' => $this->campo('Documentos entregados', 'Expediente', 'numero', fn (Empleado $e) => $documentos($e)['entregados'], permiso: 'expedientes.ver'),
            'documentos_faltantes' => $this->campo('Documentos faltantes', 'Expediente', 'texto', fn (Empleado $e) => $documentos($e)['lista_faltantes'], permiso: 'expedientes.ver'),
            'expediente' => $this->campo('Expediente', 'Expediente', 'catalogo', fn (Empleado $e) => $documentos($e)['estado'], permiso: 'expedientes.ver', opciones: fn () => ['Completo', 'Incompleto', 'Sin documentos']),
        ];
    }

    /**
     * @return array<string, Campo>
     */
    private function camposExpediente(): array
    {
        $c = fn (Alumno $a): array => $this->completitud($a->documentos, 'alumno');

        return [
            'matricula' => $this->campo('Matrícula', 'Alumno', 'texto', fn (Alumno $a) => $a->matricula, columna: 'alumnos.matricula'),
            'alumno' => $this->campo('Alumno (apellidos primero)', 'Alumno', 'texto', fn (Alumno $a) => $this->apellidosPrimero($a->apellido_paterno, $a->apellido_materno, $a->nombre)),
            'estatus' => $this->campo('Estatus', 'Alumno', 'catalogo', fn (Alumno $a) => $a->estatus->etiqueta(), opciones: fn () => $this->etiquetasEnum(EstatusAlumno::cases())),
            ...$this->camposUbicacion(fn (Alumno $a): ?Inscripcion => $a->inscripcionActual, fn (Alumno $a): ?Plantel => $a->plantel, 'Escolaridad'),
            'estado' => $this->campo('Estado del expediente', 'Expediente', 'catalogo', fn (Alumno $a) => $c($a)['estado'], opciones: fn () => ['Completo', 'Incompleto', 'Sin documentos']),
            'completitud' => $this->campo('Completitud', 'Expediente', 'porcentaje', fn (Alumno $a) => $c($a)['porcentaje']),
            'obligatorios' => $this->campo('Obligatorios', 'Expediente', 'numero', fn (Alumno $a) => $c($a)['obligatorios']),
            'entregados' => $this->campo('Entregados', 'Expediente', 'numero', fn (Alumno $a) => $c($a)['entregados']),
            'validados' => $this->campo('Validados', 'Expediente', 'numero', fn (Alumno $a) => $c($a)['validados']),
            'por_validar' => $this->campo('Por validar', 'Expediente', 'numero', fn (Alumno $a) => $c($a)['por_validar']),
            'rechazados' => $this->campo('Rechazados', 'Expediente', 'numero', fn (Alumno $a) => $c($a)['rechazados']),
            'vencidos' => $this->campo('Vencidos', 'Expediente', 'numero', fn (Alumno $a) => $c($a)['vencidos']),
            'faltantes' => $this->campo('Faltantes', 'Expediente', 'numero', fn (Alumno $a) => $c($a)['faltantes']),
            'lista_faltantes' => $this->campo('Documentos faltantes', 'Expediente', 'texto', fn (Alumno $a) => $c($a)['lista_faltantes']),
        ];
    }

    // ── Bloques reutilizables ───────────────────────────────────────────

    /**
     * Datos del alumno para fuentes que cuelgan de él (cargos, pagos, becas).
     *
     * @param  Closure(Model): ?Alumno  $alumno
     * @return array<string, Campo>
     */
    private function camposAlumnoRelacionado(Closure $alumno): array
    {
        return [
            'matricula' => $this->campo('Matrícula', 'Alumno', 'texto', fn (Model $m) => $alumno($m)?->matricula),
            'alumno' => $this->campo('Alumno (apellidos primero)', 'Alumno', 'texto', fn (Model $m) => ($a = $alumno($m)) ? $this->apellidosPrimero($a->apellido_paterno, $a->apellido_materno, $a->nombre) : null),
            'estatus_alumno' => $this->campo('Estatus del alumno', 'Alumno', 'catalogo', fn (Model $m) => $alumno($m)?->estatus->etiqueta(), opciones: fn () => $this->etiquetasEnum(EstatusAlumno::cases())),
            ...$this->camposUbicacion(fn (Model $m): ?Inscripcion => $alumno($m)?->inscripcionActual, fn (Model $m): ?Plantel => $alumno($m)?->plantel, 'Alumno'),
        ];
    }

    /**
     * Plantel, nivel, grado, grupo y turno a partir de una inscripción.
     *
     * @param  Closure(Model): ?Inscripcion  $inscripcion
     * @param  Closure(Model): ?Plantel  $plantel
     * @return array<string, Campo>
     */
    private function camposUbicacion(Closure $inscripcion, Closure $plantel, string $grupo): array
    {
        return [
            'plantel' => $this->campo('Plantel', $grupo, 'catalogo', fn (Model $m) => $plantel($m)?->nombre, opciones: fn () => Plantel::query()->orderBy('nombre')->pluck('nombre')->all()),
            'nivel' => $this->campo('Nivel', $grupo, 'catalogo', fn (Model $m) => $inscripcion($m)?->grupo?->grado?->nivel->etiqueta(), opciones: fn () => $this->etiquetasEnum(NivelEducativo::cases())),
            'grado' => $this->campo('Grado', $grupo, 'catalogo', fn (Model $m) => ($g = $inscripcion($m)?->grupo?->grado) ? $g->nombreCompleto() : null, opciones: fn () => Grado::query()->orderBy('orden')->get()->map(fn (Grado $g) => $g->nombreCompleto())->all()),
            'grupo' => $this->campo('Grupo', $grupo, 'catalogo', fn (Model $m) => ($g = $inscripcion($m)?->grupo) ? $this->etiquetaGrupo($g) : null, opciones: fn () => $this->etiquetasGrupos()),
            'turno' => $this->campo('Turno', $grupo, 'catalogo', fn (Model $m) => $inscripcion($m)?->grupo?->turno->etiqueta(), opciones: fn () => $this->etiquetasEnum(Turno::cases())),
        ];
    }

    /**
     * @param  Closure(Model): mixed  $valor
     * @param  (Closure(): list<string>)|null  $opciones
     * @return Campo
     */
    private function campo(string $etiqueta, string $grupo, string $tipo, Closure $valor, ?string $permiso = null, ?Modulo $modulo = null, ?Closure $opciones = null, ?string $columna = null, ?string $agregado = null): array
    {
        return [
            'etiqueta' => $etiqueta,
            'grupo' => $grupo,
            'tipo' => $tipo,
            'permiso' => $permiso,
            'modulo' => $modulo,
            'valor' => $valor,
            'opciones' => $opciones,
            'columna' => $columna,
            'filtrable' => $tipo !== 'mes',
            'agregado' => $agregado ?? match ($tipo) {
                'numero', 'moneda' => 'suma',
                'porcentaje' => 'promedio',
                default => null,
            },
        ];
    }

    // ── Cálculos ────────────────────────────────────────────────────────

    /**
     * Saldo vivo de cada alumno en una sola subconsulta (sin N+1).
     *
     * @return Builder<Cargo>
     */
    private function subconsultaSaldo(): Builder
    {
        return Cargo::query()
            ->selectRaw('coalesce(sum(cargos.monto - cargos.descuento + cargos.recargo - cargos.pagado), 0)')
            ->whereColumn('cargos.alumno_id', 'alumnos.id')
            ->where('cargos.estado', '!=', EstadoCargo::Cancelado->value);
    }

    /**
     * Expediente contra los documentos obligatorios activos de la institución.
     *
     * @param  iterable<int, Documento>  $documentos
     * @return array{obligatorios: int, entregados: int, validados: int, por_validar: int, rechazados: int, vencidos: int, faltantes: int, porcentaje: float, estado: string, lista_faltantes: string|null}
     */
    private function completitud(iterable $documentos, string $aplicaA): array
    {
        $this->obligatorios ??= TipoDocumento::query()->where('activo', true)->where('obligatorio', true)->orderBy('orden')->get();
        $tipos = $this->obligatorios->where('aplica_a', $aplicaA);
        $docs = collect($documentos);
        $vigentes = $docs->reject(fn (Documento $d) => $d->estado === 'rechazado');
        $cubiertos = $vigentes->pluck('tipo_documento_id')->filter()->unique();
        $faltan = $tipos->reject(fn (TipoDocumento $t) => $cubiertos->contains($t->id));
        $obligatorios = $tipos->count();
        $cumplidos = $obligatorios - $faltan->count();

        return [
            'obligatorios' => $obligatorios,
            'entregados' => $docs->count(),
            'validados' => $docs->where('estado', 'validado')->count(),
            'por_validar' => $docs->where('estado', 'pendiente')->count(),
            'rechazados' => $docs->where('estado', 'rechazado')->count(),
            'vencidos' => $docs->filter(fn (Documento $d) => $d->vence_en !== null && $d->vence_en->isPast())->count(),
            'faltantes' => $faltan->count(),
            'porcentaje' => $obligatorios === 0 ? 100.0 : round($cumplidos / $obligatorios * 100, 1),
            'estado' => match (true) {
                $docs->isEmpty() && $obligatorios > 0 => 'Sin documentos',
                $faltan->isEmpty() => 'Completo',
                default => 'Incompleto',
            },
            'lista_faltantes' => $faltan->pluck('nombre')->implode(', ') ?: null,
        ];
    }

    private function estadoCargo(Cargo $cargo): EstadoCargo
    {
        if (in_array($cargo->estado, [EstadoCargo::Pendiente, EstadoCargo::Parcial], true) && $cargo->vence_en->isBefore(today())) {
            return EstadoCargo::Vencido;
        }

        return $cargo->estado;
    }

    private function diasAtraso(Cargo $cargo): int
    {
        if (in_array($cargo->estado, [EstadoCargo::Pagado, EstadoCargo::Cancelado], true) || ! $cargo->vence_en->isBefore(today())) {
            return 0;
        }

        return (int) $cargo->vence_en->diffInDays(today());
    }

    private function estadoConsentimiento(Alumno $alumno): string
    {
        $ultimo = $alumno->consentimientos->sortByDesc('id')->first();

        return match ($ultimo?->estado) {
            'firmado' => 'Firmado',
            'revocado' => 'Revocado',
            null => 'Sin solicitar',
            default => 'Pendiente',
        };
    }

    private function etiquetaGrupo(Grupo $grupo): string
    {
        return sprintf('%s %s · %s', $grupo->grado->nombre, $grupo->nombre, $grupo->grado->nivel->etiqueta());
    }

    /**
     * @return list<string>
     */
    private function etiquetasGrupos(): array
    {
        return Grupo::query()
            ->with('grado')
            ->whereHas('cicloEscolar', fn ($q) => $q->where('actual', true))
            ->get()
            ->sortBy(fn (Grupo $g) => sprintf('%04d %s', $g->grado->orden, $g->nombre))
            ->map(fn (Grupo $g) => $this->etiquetaGrupo($g))
            ->values()
            ->all();
    }

    private function nombreCiclo(?int $id): ?string
    {
        $this->ciclos ??= CicloEscolar::query()->pluck('nombre', 'id')->all();

        return $id === null ? null : ($this->ciclos[$id] ?? null);
    }

    /**
     * @return list<string>
     */
    private function nombresCiclos(): array
    {
        return CicloEscolar::query()->orderByDesc('inicia_en')->pluck('nombre')->all();
    }

    /**
     * @param  list<BackedEnum>  $casos
     * @return list<string>
     */
    private function etiquetasEnum(array $casos): array
    {
        return array_map(fn ($caso): string => method_exists($caso, 'etiqueta') ? $caso->etiqueta() : (string) $caso->value, $casos);
    }

    private function apellidosPrimero(?string $paterno, ?string $materno, ?string $nombre): string
    {
        return trim(preg_replace('/\s+/', ' ', sprintf('%s %s %s', $paterno, $materno, $nombre)) ?? '');
    }

    private function fecha(?CarbonInterface $fecha): ?string
    {
        return $fecha?->format('Y-m-d');
    }

    private function sexo(?string $sexo): ?string
    {
        return $sexo === null || $sexo === '' ? null : (Catalogos::SEXOS[mb_strtoupper($sexo)] ?? $sexo);
    }

    private function parentesco(mixed $parentesco): ?string
    {
        return is_string($parentesco) && $parentesco !== '' ? mb_convert_case(str_replace('_', ' ', $parentesco), MB_CASE_TITLE) : null;
    }

    private function tipoEmpleado(string $tipo): string
    {
        return mb_convert_case(str_replace('_', ' ', $tipo), MB_CASE_TITLE);
    }
}
