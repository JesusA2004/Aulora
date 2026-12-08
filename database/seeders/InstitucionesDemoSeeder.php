<?php

namespace Database\Seeders;

use App\Enums\EstadoCargo;
use App\Enums\EstadoInscripcion;
use App\Enums\EstadoInstitucion;
use App\Enums\EstatusAlumno;
use App\Enums\MetodoPago;
use App\Enums\NivelEducativo;
use App\Enums\TipoBeca;
use App\Enums\TipoConcepto;
use App\Enums\TipoInscripcion;
use App\Enums\Turno;
use App\Models\Alumno;
use App\Models\AplicacionPago;
use App\Models\Beca;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Pago;
use App\Models\Plan;
use App\Models\Plantel;
use App\Models\Tutor;
use App\Models\User;
use App\Services\Plataforma\ProvisionarInstitucion;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Faker\Factory as Faker;
use Faker\Generator;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Dos colegios de demostración para desarrollo local. Los datos viven en la
 * base de datos como cualquier dato real: nada se simula en el frontend.
 */
class InstitucionesDemoSeeder extends Seeder
{
    private Generator $faker;

    public function run(ProvisionarInstitucion $provisionar, InstitucionActual $contexto): void
    {
        $this->faker = Faker::create('es_ES');
        $this->faker->seed(2026);

        $valle = $provisionar->ejecutar([
            'nombre' => 'Colegio Valle Alto',
            'nombre_corto' => 'Valle Alto',
            'slug' => 'valle-alto',
            'razon_social' => 'Educación Valle Alto, S.C.',
            'rfc' => 'EVA0908153K1',
            'correo_contacto' => 'direccion@vallealto.test',
            'telefono' => '3331234567',
            'estado' => EstadoInstitucion::Activa,
            'prueba_hasta' => null,
            'plan_id' => Plan::query()->where('clave', 'institucional')->value('id'),
            'color_primario' => '#193F35',
            'color_acento' => '#D7A76B',
        ], ['name' => 'Mariana', 'apellidos' => 'Ríos Elizondo', 'email' => 'direccion@vallealto.test', 'password' => 'password']);

        $contexto->dentroDe($valle, function (): void {
            $this->usuario('Héctor', 'Salas Méndez', 'escolar@vallealto.test', 'Control escolar');
            $this->usuario('Lucía', 'Ortega Paz', 'caja@vallealto.test', 'Caja');
            $this->usuario('Andrés', 'Villa Cano', 'contabilidad@vallealto.test', 'Contabilidad');
            $this->poblar([
                ['nombre' => 'Plantel Providencia', 'clave_ct' => '14PPR0123X', 'niveles' => [NivelEducativo::Preescolar, NivelEducativo::Primaria]],
                ['nombre' => 'Plantel Andares', 'clave_ct' => '14PES0456Y', 'niveles' => [NivelEducativo::Secundaria, NivelEducativo::Bachillerato]],
            ], 260);
        });

        $bosque = $provisionar->ejecutar([
            'nombre' => 'Instituto Bosque Norte',
            'nombre_corto' => 'Bosque Norte',
            'slug' => 'bosque-norte',
            'correo_contacto' => 'direccion@bosquenorte.test',
            'plan_id' => Plan::query()->where('clave', 'esencial')->value('id'),
            'color_primario' => '#2D3A5C',
            'color_acento' => '#C98B5B',
        ], ['name' => 'Ramón', 'apellidos' => 'Treviño Garza', 'email' => 'direccion@bosquenorte.test', 'password' => 'password']);

        $contexto->dentroDe($bosque, function (): void {
            $this->poblar([
                ['nombre' => 'Plantel Cumbres', 'clave_ct' => '19PPR0789Z', 'niveles' => [NivelEducativo::Primaria]],
            ], 70);
        });
    }

    private function usuario(string $nombre, string $apellidos, string $correo, string $rol): void
    {
        $usuario = User::query()->create([
            'name' => $nombre,
            'apellidos' => $apellidos,
            'email' => $correo,
            'password' => 'password',
            'institucion_id' => app(InstitucionActual::class)->id(),
        ]);
        $usuario->forceFill(['email_verified_at' => now()])->save();
        $usuario->assignRole($rol);
    }

    /**
     * @param  list<array{nombre: string, clave_ct: string, niveles: list<NivelEducativo>}>  $planteles
     */
    private function poblar(array $planteles, int $alumnosTotales): void
    {
        $hoy = CarbonImmutable::today();
        $inicioCiclo = CarbonImmutable::create($hoy->month >= 8 ? $hoy->year : $hoy->year - 1, 8, 25);

        CicloEscolar::query()->create([
            'nombre' => sprintf('%d-%d', $inicioCiclo->year - 1, $inicioCiclo->year),
            'inicia_en' => $inicioCiclo->subYear(),
            'termina_en' => $inicioCiclo->subYear()->addMonths(10)->endOfMonth(),
            'actual' => false,
        ]);
        $ciclo = CicloEscolar::query()->create([
            'nombre' => sprintf('%d-%d', $inicioCiclo->year, $inicioCiclo->year + 1),
            'inicia_en' => $inicioCiclo,
            'termina_en' => $inicioCiclo->addMonths(10)->endOfMonth(),
            'actual' => true,
        ]);

        $grados = [
            NivelEducativo::Preescolar->value => ['1°', '2°', '3°'],
            NivelEducativo::Primaria->value => ['1°', '2°', '3°', '4°', '5°', '6°'],
            NivelEducativo::Secundaria->value => ['1°', '2°', '3°'],
            NivelEducativo::Bachillerato->value => ['1er semestre', '3er semestre', '5o semestre'],
        ];
        $colegiaturas = [
            NivelEducativo::Preescolar->value => '3850.00',
            NivelEducativo::Primaria->value => '4600.00',
            NivelEducativo::Secundaria->value => '5200.00',
            NivelEducativo::Bachillerato->value => '5900.00',
        ];

        $grupos = [];

        foreach ($planteles as $datosPlantel) {
            $plantel = Plantel::query()->create([
                ...$datosPlantel,
                'niveles' => array_map(fn (NivelEducativo $n): string => $n->value, $datosPlantel['niveles']),
                'direccion' => $this->faker->streetAddress().', '.$this->faker->city(),
                'telefono' => $this->faker->numerify('33########'),
            ]);

            foreach ($datosPlantel['niveles'] as $nivel) {
                foreach ($grados[$nivel->value] as $orden => $nombreGrado) {
                    $grado = Grado::query()->create(['plantel_id' => $plantel->id, 'nivel' => $nivel, 'nombre' => $nombreGrado, 'orden' => $orden + 1]);

                    foreach (['A', 'B'] as $letra) {
                        $grupos[] = [
                            'grupo' => Grupo::query()->create([
                                'plantel_id' => $plantel->id,
                                'ciclo_escolar_id' => $ciclo->id,
                                'grado_id' => $grado->id,
                                'nombre' => $letra,
                                'turno' => $nivel === NivelEducativo::Bachillerato ? Turno::Vespertino : Turno::Matutino,
                                'cupo' => 28,
                            ]),
                            'nivel' => $nivel->value,
                        ];
                    }
                }
            }
        }

        $conceptosColegiatura = [];

        foreach ($colegiaturas as $nivel => $monto) {
            $conceptosColegiatura[$nivel] = ConceptoCobro::query()->create([
                'nombre' => sprintf('Colegiatura %s', mb_strtolower(NivelEducativo::from($nivel)->etiqueta())),
                'tipo' => TipoConcepto::Colegiatura,
                'monto' => $monto,
                'recurrente' => true,
                'recargo_porcentaje' => '5.00',
                'dia_vencimiento' => 10,
            ]);
        }

        $inscripcion = ConceptoCobro::query()->create(['nombre' => 'Inscripción anual', 'tipo' => TipoConcepto::Inscripcion, 'monto' => '6500.00']);
        ConceptoCobro::query()->create(['nombre' => 'Paquete de libros', 'tipo' => TipoConcepto::Material, 'monto' => '3200.00']);

        $folio = 0;
        $meses = [];

        for ($mes = $inicioCiclo->startOfMonth()->addMonth(); $mes->lte($hoy->startOfMonth()); $mes = $mes->addMonth()) {
            $meses[] = $mes;
        }

        for ($i = 0; $i < $alumnosTotales; $i++) {
            $destino = $grupos[$i % count($grupos)];
            /** @var Grupo $grupo */
            $grupo = $destino['grupo'];
            $sexo = $this->faker->randomElement(['F', 'M']);
            $baja = $i % 37 === 0;

            $alumno = Alumno::query()->create([
                'plantel_id' => $grupo->plantel_id,
                'matricula' => sprintf('%s%04d', $inicioCiclo->format('y'), $i + 1),
                'nombre' => $sexo === 'F' ? $this->faker->firstNameFemale() : $this->faker->firstNameMale(),
                'apellido_paterno' => $this->faker->lastName(),
                'apellido_materno' => $this->faker->lastName(),
                'curp' => Str::upper($this->faker->bothify('????######?????##')).$i % 10,
                'fecha_nacimiento' => $this->faker->dateTimeBetween('-17 years', '-4 years')->format('Y-m-d'),
                'sexo' => $sexo,
                'estatus' => $baja ? EstatusAlumno::Baja : EstatusAlumno::Activo,
                'fecha_ingreso' => $inicioCiclo->subYears($this->faker->numberBetween(0, 5))->toDateString(),
                'fecha_baja' => $baja ? $hoy->subDays($this->faker->numberBetween(5, 60))->toDateString() : null,
                'motivo_baja' => $baja ? 'Cambio de domicilio' : null,
                'tipo_sangre' => $this->faker->randomElement(['O+', 'A+', 'B+', 'O-', 'AB+']),
            ]);

            $tutor = Tutor::query()->create([
                'nombre' => $this->faker->firstName(),
                'apellidos' => $alumno->apellido_paterno.' '.$this->faker->lastName(),
                'telefono' => $this->faker->numerify('33########'),
                'correo' => $this->faker->unique()->safeEmail(),
                'ocupacion' => $this->faker->jobTitle(),
            ]);
            $alumno->tutores()->attach($tutor->id, ['parentesco' => $this->faker->randomElement(['Madre', 'Padre']), 'responsable_pago' => true, 'contacto_emergencia' => true]);

            Inscripcion::query()->create([
                'alumno_id' => $alumno->id,
                'ciclo_escolar_id' => $ciclo->id,
                'grupo_id' => $grupo->id,
                'tipo' => $i % 5 === 0 ? TipoInscripcion::NuevoIngreso : TipoInscripcion::Reinscripcion,
                'estado' => $baja ? EstadoInscripcion::Baja : EstadoInscripcion::Activa,
                'fecha' => $inicioCiclo->subDays(20),
                'fecha_baja' => $alumno->fecha_baja,
                'motivo_baja' => $alumno->motivo_baja,
            ]);

            $porcentajeBeca = $i % 9 === 0 ? '25.00' : ($i % 13 === 0 ? '50.00' : null);

            if ($porcentajeBeca !== null) {
                Beca::query()->create(['alumno_id' => $alumno->id, 'ciclo_escolar_id' => $ciclo->id, 'tipo' => $i % 9 === 0 ? TipoBeca::Hermanos : TipoBeca::Academica, 'porcentaje' => $porcentajeBeca]);
            }

            if ($baja) {
                continue;
            }

            // Cargos del ciclo: inscripción y una colegiatura por mes transcurrido.
            $cargos = [$this->cargo($alumno, $inscripcion, $ciclo, 'Inscripción '.$ciclo->nombre, null, $inscripcion->monto, '0.00', $inicioCiclo->subDays(15))];
            $concepto = $conceptosColegiatura[$destino['nivel']];

            foreach ($meses as $mes) {
                $descuento = $porcentajeBeca !== null ? bcdiv(bcmul((string) $concepto->monto, $porcentajeBeca, 2), '100', 2) : '0.00';
                $cargos[] = $this->cargo($alumno, $concepto, $ciclo, sprintf('Colegiatura %s', $mes->translatedFormat('F Y')), $mes->format('Y-m'), (string) $concepto->monto, $descuento, $mes->setDay(10));
            }

            // Comportamiento de pago variado: la mayoría al corriente, algunos con atraso.
            $mesesSinPagar = match (true) {
                $i % 11 === 0 => 3,
                $i % 6 === 0 => 1,
                default => 0,
            };
            $pagables = array_slice($cargos, 0, max(1, count($cargos) - $mesesSinPagar));

            foreach ($pagables as $cargo) {
                $fecha = $cargo->vence_en->subDays($this->faker->numberBetween(-4, 9))->setTime($this->faker->numberBetween(8, 15), $this->faker->numberBetween(0, 59));

                if ($fecha->isFuture()) {
                    continue;
                }

                $pago = Pago::query()->create([
                    'alumno_id' => $alumno->id,
                    'folio' => sprintf('P-%06d', ++$folio),
                    'monto' => $cargo->total(),
                    'metodo' => $this->faker->randomElement([MetodoPago::Transferencia, MetodoPago::Transferencia, MetodoPago::Tarjeta, MetodoPago::Efectivo]),
                    'referencia' => $this->faker->numerify('REF########'),
                    'pagado_en' => $fecha,
                    'clave_idempotencia' => (string) Str::uuid(),
                ]);
                AplicacionPago::query()->create(['pago_id' => $pago->id, 'cargo_id' => $cargo->id, 'monto' => $cargo->total()]);
                $cargo->forceFill(['pagado' => $cargo->total(), 'estado' => EstadoCargo::Pagado])->save();
            }
        }

        Cargo::query()->where('estado', EstadoCargo::Pendiente)->where('vence_en', '<', $hoy)->update(['estado' => EstadoCargo::Vencido]);
    }

    private function cargo(Alumno $alumno, ConceptoCobro $concepto, CicloEscolar $ciclo, string $descripcion, ?string $periodo, string $monto, string $descuento, CarbonImmutable $vence): Cargo
    {
        return Cargo::query()->create([
            'alumno_id' => $alumno->id,
            'concepto_cobro_id' => $concepto->id,
            'ciclo_escolar_id' => $ciclo->id,
            'descripcion' => $descripcion,
            'periodo' => $periodo,
            'monto' => $monto,
            'descuento' => $descuento,
            'vence_en' => $vence,
            'estado' => EstadoCargo::Pendiente,
        ]);
    }
}
