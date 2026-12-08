<?php

namespace Database\Seeders\Demo;

use App\Models\Empleado;
use App\Models\Institucion;
use App\Models\Plantel;
use App\Models\TipoDocumento;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Faker\Factory as Faker;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Plantilla de personal de muestra con expedientes en distintos grados de
 * avance. Datos ficticios generados con Faker.
 */
class PersonalDemoSeeder extends Seeder
{
    /**
     * @var list<array{0: string, 1: string}>
     */
    private const PUESTOS = [
        ['directivo', 'Directora general'],
        ['directivo', 'Coordinador académico'],
        ['docente', 'Docente de primaria'],
        ['docente', 'Docente de primaria'],
        ['docente', 'Docente de inglés'],
        ['docente', 'Docente de matemáticas'],
        ['docente', 'Docente de educación física'],
        ['docente', 'Docente de preescolar'],
        ['docente', 'Docente de ciencias'],
        ['docente', 'Docente de artes'],
        ['administrativo', 'Control escolar'],
        ['administrativo', 'Caja y cobranza'],
        ['administrativo', 'Contabilidad'],
        ['apoyo', 'Enfermería'],
        ['apoyo', 'Intendencia'],
        ['apoyo', 'Vigilancia'],
    ];

    public function run(InstitucionActual $contexto): void
    {
        $faker = Faker::create('es_ES');
        $faker->seed(2027);

        foreach (Institucion::all() as $institucion) {
            $contexto->dentroDe($institucion, function () use ($faker, $institucion): void {
                if (Empleado::query()->exists()) {
                    return;
                }

                // Si el catálogo aún no existe (seeder aislado), se crea.
                if (! TipoDocumento::query()->where('aplica_a', 'empleado')->exists()) {
                    foreach (ExpedientesDemoSeeder::CATALOGO['empleado'] as $orden => [$nombre, $descripcion, $obligatorio, $vigencia]) {
                        TipoDocumento::query()->create(['aplica_a' => 'empleado', 'nombre' => $nombre, 'descripcion' => $descripcion, 'obligatorio' => $obligatorio, 'requiere_vigencia' => $vigencia, 'orden' => $orden + 1]);
                    }
                }

                $planteles = Plantel::query()->pluck('id');
                $tipos = TipoDocumento::query()->where('aplica_a', 'empleado')->orderBy('orden')->get();
                $revisor = User::query()->where('institucion_id', $institucion->id)->first();
                $dominio = Str::after((string) $institucion->correo_contacto, '@') ?: Str::slug($institucion->nombre_corto).'.test';

                foreach (self::PUESTOS as $i => [$tipo, $puesto]) {
                    $sexo = $i % 2 === 0 ? 'female' : 'male';
                    $nombre = $faker->firstName($sexo);
                    $paterno = $faker->lastName();
                    $materno = $faker->lastName();
                    $nacimiento = CarbonImmutable::instance($faker->dateTimeBetween('-58 years', '-24 years'));

                    $empleado = Empleado::query()->create([
                        'plantel_id' => $planteles->isEmpty() ? null : $planteles[$i % $planteles->count()],
                        'numero_empleado' => sprintf('E-%04d', $i + 1),
                        'nombre' => $nombre,
                        'apellido_paterno' => $paterno,
                        'apellido_materno' => $materno,
                        'tipo' => $tipo,
                        'puesto' => $puesto,
                        'curp' => Str::upper(Str::substr(Str::ascii($paterno), 0, 1).'A'.Str::substr(Str::ascii($materno), 0, 1).Str::substr(Str::ascii($nombre), 0, 1))
                            .$nacimiento->format('ymd').($sexo === 'female' ? 'M' : 'H').'JCLRS'.'0'.($i % 10),
                        'rfc' => Str::upper(Str::substr(Str::ascii($paterno), 0, 1).'A'.Str::substr(Str::ascii($materno), 0, 1).Str::substr(Str::ascii($nombre), 0, 1))
                            .$nacimiento->format('ymd').Str::upper($faker->bothify('?#?')),
                        'nss' => $faker->numerify('###########'),
                        'correo' => Str::lower(Str::ascii($nombre.'.'.$paterno)).'@'.$dominio,
                        'telefono' => $faker->numerify('33########'),
                        'fecha_ingreso' => CarbonImmutable::today()->subMonths(6 + $i * 7)->startOfMonth(),
                        'estatus' => $i === 15 ? 'licencia' : 'activo',
                    ]);

                    $cuantos = match (true) {
                        $i < 4 => $tipos->count(),
                        $i % 4 === 3 => 0,
                        default => 2 + ($i % ($tipos->count() - 2)),
                    };

                    foreach ($tipos->take($cuantos) as $j => $tipoDoc) {
                        $estado = $i < 4 ? 'validado' : ($j % 3 === 2 ? 'pendiente' : 'validado');
                        $vence = $tipoDoc->requiere_vigencia ? CarbonImmutable::today()->addDays($i % 6 === 5 ? -15 : 200 + $i * 9) : null;
                        ExpedientesDemoSeeder::documentoDemo($empleado, $tipoDoc, $estado, $vence, $revisor);
                    }
                }
            });
        }
    }
}
