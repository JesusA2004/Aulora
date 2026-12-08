<?php

namespace Database\Seeders\Demo;

use App\Enums\EstadoInstitucion;
use App\Models\Institucion;
use App\Models\Plan;
use App\Models\SolicitudDemo;
use App\Models\User;
use App\Services\Plataforma\ProvisionarInstitucion;
use App\Services\Plataforma\Suscripciones;
use Illuminate\Database\Seeder;

/**
 * Datos de la administración global: una institución suspendida, otra en
 * prueba por vencer, pagos de suscripción (Valle Alto al corriente, Bosque
 * Norte por vencer) y solicitudes de demostración en distintos estados.
 * Se puede ejecutar más de una vez.
 */
class PlataformaDemoSeeder extends Seeder
{
    public function run(ProvisionarInstitucion $provisionar): void
    {
        $admin = User::query()->where('email', 'plataforma@aulora.test')->first();
        $esencial = Plan::query()->where('clave', 'esencial')->value('id');

        if (! Institucion::withTrashed()->where('slug', 'monte-claro')->exists()) {
            $monte = $provisionar->ejecutar([
                'nombre' => 'Colegio Monte Claro',
                'nombre_corto' => 'Monte Claro',
                'slug' => 'monte-claro',
                'correo_contacto' => 'direccion@monteclaro.test',
                'plan_id' => $esencial,
                'estado' => EstadoInstitucion::Suspendida,
                'prueba_hasta' => null,
                'suspendida_en' => now()->subDays(9),
                'motivo_suspension' => 'Falta de pago de octubre y noviembre.',
                'color_primario' => '#5B2333',
                'color_acento' => '#E3C567',
            ], ['name' => 'Esteban', 'apellidos' => 'Quiroga Lara', 'email' => 'direccion@monteclaro.test', 'password' => 'password']);

            activity('instituciones')->event('estado')->performedOn($monte)->causedBy($admin)
                ->withChanges(['attributes' => ['estado' => 'suspendida'], 'old' => ['estado' => 'activa']])
                ->withProperties(['motivo' => $monte->motivo_suspension])
                ->createdAt(now()->subDays(9))
                ->log('Suspendió Colegio Monte Claro');
        }

        if (! Institucion::withTrashed()->where('slug', 'rio-verde')->exists()) {
            $provisionar->ejecutar([
                'nombre' => 'Escuela Río Verde',
                'nombre_corto' => 'Río Verde',
                'slug' => 'rio-verde',
                'correo_contacto' => 'direccion@rioverde.test',
                'plan_id' => $esencial,
                'estado' => EstadoInstitucion::Prueba,
                'prueba_hasta' => now()->addDays(5)->toDateString(),
                'color_primario' => '#1F4E5F',
                'color_acento' => '#9CC2B0',
            ], ['name' => 'Rocío', 'apellidos' => 'Benítez Arriaga', 'email' => 'direccion@rioverde.test', 'password' => 'password']);
        }

        $this->pagosDeSuscripcion($admin?->id);

        if (SolicitudDemo::query()->exists()) {
            return;
        }

        $solicitudes = [
            ['Gabriela Torres', 'gtorres@colegioaltamira.test', '3312457890', 'Colegio Altamira', 'Directora general', '300 a 600', 'Buscamos dejar las hojas de cálculo de colegiaturas antes del siguiente ciclo.', 'nueva', 1, []],
            ['Martín Esquivel', 'administracion@institutoaurora.test', '8183456712', 'Instituto Aurora', 'Administrador', '600 a 1,000', 'Tenemos dos planteles y necesitamos expedientes digitales.', 'nueva', 3, []],
            ['Patricia Nava', 'pnava@escuelalospinos.test', null, 'Escuela Los Pinos', 'Coordinadora', 'Menos de 150', null, 'contactada', 8, ['Le escribí por correo; pide llamada después de las 14:00.']],
            ['Ricardo Salinas', 'rsalinas@liceobosque.test', '5554321098', 'Liceo del Bosque', 'Director', '150 a 300', '¿Se pueden generar recibos con nuestro logotipo?', 'demo_agendada', 12, ['Llamada: interesado en Finanzas y Reportes.', 'Demo agendada para el jueves a las 10:00 por videollamada.']],
            ['Laura Ibarra', 'libarra@colegiosanjose.test', '3398765432', 'Colegio San José', 'Contadora', '300 a 600', null, 'convertida', 40, ['Firmó plan Institucional. Alta pendiente del área de implementación.']],
            ['Hugo Ramírez', 'hramirez@ejemplo.test', null, 'Guardería Pequeños Pasos', 'Dueño', 'Menos de 150', 'Solo necesitamos control de pagos.', 'descartada', 30, ['Busca solo cobranza para guardería; fuera de perfil por ahora.']],
        ];

        foreach ($solicitudes as [$nombre, $correo, $telefono, $institucion, $cargo, $alumnos, $mensaje, $estado, $dias, $notas]) {
            $solicitud = SolicitudDemo::query()->create([
                'nombre' => $nombre, 'correo' => $correo, 'telefono' => $telefono, 'institucion' => $institucion,
                'cargo' => $cargo, 'numero_alumnos' => $alumnos, 'mensaje' => $mensaje, 'estado' => $estado,
            ]);
            $solicitud->forceFill(['created_at' => now()->subDays($dias), 'updated_at' => now()->subDays($dias)])->saveQuietly();

            foreach ($notas as $i => $nota) {
                activity('solicitudes')->event('nota')->performedOn($solicitud)->causedBy($admin)
                    ->withProperties(['nota' => $nota])
                    ->createdAt(now()->subDays(max($dias - 1 - $i * 2, 0)))
                    ->log('Agregó una nota de seguimiento');
            }
        }

    }

    /**
     * Pagos manuales de suscripción: Valle Alto pagó el año en efectivo y
     * está al corriente; a Bosque Norte se le vence el mes en unos días.
     */
    private function pagosDeSuscripcion(?int $admin): void
    {
        $suscripciones = app(Suscripciones::class);
        $hoy = today()->toImmutable();

        $valle = Institucion::query()->where('slug', 'valle-alto')->first();

        if ($valle !== null && ! $valle->pagosSuscripcion()->exists()) {
            $suscripciones->registrarPago($valle, [
                'monto' => 3200, 'metodo' => 'transferencia', 'meses' => 1,
                'fecha_pago' => $hoy->subMonthsNoOverflow(3)->toDateString(), 'referencia' => 'SPEI 4471029',
            ], $admin);
            $erroneo = $suscripciones->registrarPago($valle->refresh(), [
                'monto' => 3200, 'metodo' => 'efectivo', 'meses' => 1,
                'fecha_pago' => $hoy->subMonthsNoOverflow(3)->toDateString(),
            ], $admin);
            $suscripciones->cancelarPago($erroneo, 'Capturado dos veces.', $admin);
            $suscripciones->registrarPago($valle->refresh(), [
                'monto' => 34560, 'metodo' => 'efectivo', 'meses' => 12,
                'fecha_pago' => $hoy->subMonthsNoOverflow(2)->addDays(2)->toDateString(), 'referencia' => 'Recibo 0153',
                'notas' => 'Pago anual con 10 % de descuento.',
            ], $admin);
        }

        $bosque = Institucion::query()->where('slug', 'bosque-norte')->first();

        if ($bosque !== null && ! $bosque->pagosSuscripcion()->exists()) {
            $suscripciones->registrarPago($bosque, [
                'monto' => 2400, 'metodo' => 'efectivo', 'meses' => 1,
                'fecha_pago' => $hoy->subMonthsNoOverflow(1)->addDays(5)->toDateString(),
            ], $admin);
        }
    }
}
