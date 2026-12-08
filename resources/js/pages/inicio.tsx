import { Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    Banknote,
    CalendarRange,
    LayoutDashboard,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { CarteraAntiguedad } from '@/components/finanzas/cartera-antiguedad';
import { GraficaIngresos } from '@/components/finanzas/grafica-ingresos';
import type {
    Cartera,
    Corriente,
    Proximos,
    PuntoSerie,
    Recaudacion,
    Ventas,
} from '@/components/finanzas/tipos';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Indicador } from '@/components/sistema/cifra';
import { Vacio } from '@/components/sistema/vacio';
import { AccesosRapidos } from '@/components/tablero/accesos-rapidos';
import { LineaCiclo } from '@/components/tablero/linea-ciclo';
import { ProximosVencimientos } from '@/components/tablero/proximos-vencimientos';
import {
    formatoFecha,
    formatoMoneda,
    formatoNumero,
    formatoPorcentaje,
    formatoRelativo,
    iniciales,
} from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';

type Props = {
    ciclo: {
        id: number;
        nombre: string;
        inicia_en: string;
        termina_en: string;
        avance: number;
    } | null;
    alumnos: { activos: number; altas: number; bajas: number } | null;
    ocupacion: {
        inscritos: number;
        cupo: number;
        grupos: number;
        llenos: number;
        niveles: { nivel: string; inscritos: number; cupo: number }[];
    } | null;
    finanzas: {
        mes: Recaudacion;
        mesAnterior: Recaudacion;
        ventas: Ventas;
        ventasAnterior: Ventas;
        hayVentas: boolean;
        cartera: Cartera;
        corriente: Corriente;
        serie: PuntoSerie[];
        proximos: Proximos;
    } | null;
    pagosRecientes:
        | {
              id: number;
              folio: string;
              monto: string;
              metodo: string;
              pagado_en: string;
              alumno: { id: number; nombre: string };
          }[]
        | null;
};

function saludo(): string {
    const hora = new Date().getHours();

    return hora < 12
        ? 'Buenos días'
        : hora < 19
          ? 'Buenas tardes'
          : 'Buenas noches';
}

function variacion(
    actual: number,
    anterior: number,
): { texto: string; tono: 'positivo' | 'negativo' | 'neutro' } | undefined {
    if (anterior <= 0) {
        return undefined;
    }

    const cambio = (actual - anterior) / anterior;

    return {
        texto: `${cambio >= 0 ? '+' : ''}${formatoPorcentaje(cambio)}`,
        tono:
            Math.abs(cambio) < 0.005
                ? 'neutro'
                : cambio > 0
                  ? 'positivo'
                  : 'negativo',
    };
}

const mesActual = new Intl.DateTimeFormat('es-MX', { month: 'long' }).format(
    new Date(),
);

export default function Inicio({
    ciclo,
    alumnos,
    ocupacion,
    finanzas,
    pagosRecientes,
}: Props) {
    const { auth } = usePage().props;
    const { puede } = usePermisos();
    const hoy = formatoFecha(new Date(), 'larga');
    const sinBloques = !alumnos && !ocupacion && !finanzas;

    const ingresosMes = finanzas
        ? Number(finanzas.mes.total) + Number(finanzas.ventas.total)
        : 0;
    const ingresosAnterior = finanzas
        ? Number(finanzas.mesAnterior.total) +
          Number(finanzas.ventasAnterior.total)
        : 0;
    const alCorriente =
        finanzas && finanzas.corriente.activos > 0
            ? finanzas.corriente.alCorriente / finanzas.corriente.activos
            : 0;
    const ocupado =
        ocupacion && ocupacion.cupo > 0
            ? ocupacion.inscritos / ocupacion.cupo
            : 0;

    return (
        <>
            <EncabezadoPagina
                titulo={`${saludo()}, ${auth.user.name}`}
                descripcion={
                    <span className="first-letter:uppercase">{hoy}</span>
                }
                className="mb-5"
            />

            <div className="mb-8">
                <AccesosRapidos />
            </div>

            {ciclo ? (
                <div className="mb-8 max-w-3xl">
                    <LineaCiclo ciclo={ciclo} />
                </div>
            ) : (
                puede('estructura.ver') && (
                    <Link
                        href="/estructura/ciclos"
                        className="mb-8 flex items-center gap-3 rounded-xl border border-dashed border-border-strong px-4 py-3 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                    >
                        <CalendarRange
                            className="size-4 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="flex-1">Sin ciclo escolar actual</span>
                        <span className="font-medium text-foreground">
                            Configurar ciclo
                        </span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                )
            )}

            {sinBloques ? (
                <Vacio
                    icono={LayoutDashboard}
                    titulo="Tu tablero está listo"
                    descripcion="Elige una tarea del menú para empezar."
                />
            ) : (
                <>
                    {/* Lecturas clave en una sola franja, separadas por líneas finas. */}
                    <section
                        aria-label="Indicadores"
                        className="grid grid-cols-2 gap-x-6 gap-y-6 border-y border-border py-6 md:flex md:flex-wrap md:gap-0 md:divide-x md:divide-border"
                    >
                        {finanzas && (
                            <Indicador
                                className="col-span-2 md:flex-[1.4] md:pr-8"
                                orden={0}
                                etiqueta={`Ingresos de ${mesActual}`}
                                valor={ingresosMes}
                                formato="moneda"
                                tendencia={variacion(
                                    ingresosMes,
                                    ingresosAnterior,
                                )}
                                contexto={
                                    <span>
                                        vs. mes pasado
                                        {finanzas.hayVentas && (
                                            <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span
                                                        aria-hidden="true"
                                                        className="size-2 rounded-sm bg-primary"
                                                    />
                                                    Cuotas{' '}
                                                    {formatoMoneda(
                                                        finanzas.mes.total,
                                                    )}
                                                </span>
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span
                                                        aria-hidden="true"
                                                        className="size-2 rounded-sm bg-brass"
                                                    />
                                                    Ventas{' '}
                                                    {formatoMoneda(
                                                        finanzas.ventas.total,
                                                    )}
                                                </span>
                                            </span>
                                        )}
                                    </span>
                                }
                            />
                        )}
                        {finanzas && (
                            <Indicador
                                className="md:flex-1 md:px-8"
                                etiqueta="Cartera vencida"
                                orden={1}
                                valor={Number(finanzas.cartera.total)}
                                formato="moneda"
                                contexto={`${formatoNumero(finanzas.cartera.alumnos)} alumnos con adeudo`}
                            />
                        )}
                        {finanzas && (
                            <Indicador
                                className="md:flex-1 md:px-8"
                                etiqueta="Alumnos al corriente"
                                orden={2}
                                valor={alCorriente}
                                formato="porcentaje"
                                progreso={alCorriente}
                                contexto={`${formatoNumero(finanzas.corriente.alCorriente)} de ${formatoNumero(finanzas.corriente.activos)}`}
                            />
                        )}
                        {alumnos && (
                            <Indicador
                                className="md:flex-1 md:px-8"
                                etiqueta="Alumnos activos"
                                orden={3}
                                valor={alumnos.activos}
                                contexto={
                                    <>
                                        <span className="text-success">
                                            +{formatoNumero(alumnos.altas)}{' '}
                                            nuevos
                                        </span>
                                        <span
                                            className={
                                                alumnos.bajas > 0
                                                    ? 'text-danger'
                                                    : undefined
                                            }
                                        >
                                            −{formatoNumero(alumnos.bajas)}{' '}
                                            bajas
                                        </span>
                                    </>
                                }
                            />
                        )}
                        {ocupacion && (
                            <Indicador
                                className="md:flex-1 md:pl-8"
                                etiqueta="Ocupación de grupos"
                                orden={4}
                                valor={ocupado}
                                formato="porcentaje"
                                progreso={ocupado}
                                contexto={`${formatoNumero(ocupacion.inscritos)} de ${formatoNumero(ocupacion.cupo)} lugares`}
                            />
                        )}
                    </section>

                    {finanzas && (
                        <div
                            className="entrada-escalonada grid gap-x-10 gap-y-8 py-8 lg:grid-cols-5"
                            style={{ '--i': 9 } as CSSProperties}
                        >
                            <section
                                className="min-w-0 lg:col-span-3"
                                aria-labelledby="titulo-ingresos"
                            >
                                <div className="mb-4 flex items-baseline justify-between gap-3">
                                    <h2
                                        id="titulo-ingresos"
                                        className="font-display text-[15px] font-semibold"
                                    >
                                        Ingresos{' '}
                                        {ciclo
                                            ? `del ciclo ${ciclo.nombre}`
                                            : 'por mes'}
                                    </h2>
                                    <Link
                                        href="/finanzas"
                                        className="group/enlace inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
                                    >
                                        Cobranza{' '}
                                        <ArrowUpRight
                                            className="size-3.5 transition-transform duration-200 ease-[var(--ease-salida)] motion-safe:group-hover/enlace:translate-x-px motion-safe:group-hover/enlace:-translate-y-px"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </div>
                                <GraficaIngresos
                                    serie={finanzas.serie}
                                    conVentas={finanzas.hayVentas}
                                    alto={260}
                                />
                            </section>
                            <section
                                className="min-w-0 lg:col-span-2"
                                aria-labelledby="titulo-cartera"
                            >
                                <h2
                                    id="titulo-cartera"
                                    className="mb-3 font-display text-[15px] font-semibold"
                                >
                                    Cartera vencida
                                </h2>
                                <CarteraAntiguedad
                                    cartera={finanzas.cartera}
                                    compacta
                                />
                                <div className="mt-7 border-t border-border pt-5">
                                    <h3 className="mb-3 text-[13px] font-medium">
                                        Vence en 7 días
                                    </h3>
                                    <ProximosVencimientos
                                        proximos={finanzas.proximos}
                                        maximo={5}
                                    />
                                </div>
                            </section>
                        </div>
                    )}

                    {(pagosRecientes ||
                        (ocupacion && ocupacion.niveles.length > 0)) && (
                        <div
                            style={{ '--i': 11 } as CSSProperties}
                            className={cn(
                                'entrada-escalonada grid gap-x-10 gap-y-8 border-t border-border pt-7',
                                pagosRecientes && ocupacion
                                    ? 'lg:grid-cols-5'
                                    : '',
                            )}
                        >
                            {pagosRecientes && (
                                <section
                                    className="min-w-0 lg:col-span-3"
                                    aria-labelledby="titulo-pagos"
                                >
                                    <div className="mb-3 flex items-baseline justify-between gap-3">
                                        <h2
                                            id="titulo-pagos"
                                            className="font-display text-[15px] font-semibold"
                                        >
                                            Pagos recientes
                                        </h2>
                                        <Link
                                            href="/finanzas/pagos"
                                            className="group/enlace inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
                                        >
                                            Todos los pagos{' '}
                                            <ArrowUpRight
                                                className="size-3.5 transition-transform duration-200 ease-[var(--ease-salida)] motion-safe:group-hover/enlace:translate-x-px motion-safe:group-hover/enlace:-translate-y-px"
                                                aria-hidden="true"
                                            />
                                        </Link>
                                    </div>
                                    {pagosRecientes.length === 0 ? (
                                        <Vacio
                                            compacto
                                            icono={Banknote}
                                            titulo="Aún no hay pagos"
                                        />
                                    ) : (
                                        <ul className="divide-y divide-border">
                                            {pagosRecientes.map((p) => (
                                                <li key={p.id}>
                                                    <Link
                                                        href={`/finanzas/estado-cuenta/${p.alumno.id}`}
                                                        className="group/pago -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-accent/60"
                                                    >
                                                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
                                                            {iniciales(
                                                                p.alumno.nombre,
                                                            )}
                                                        </span>
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate text-sm font-medium">
                                                                {
                                                                    p.alumno
                                                                        .nombre
                                                                }
                                                            </span>
                                                            <span
                                                                className="block truncate text-xs text-muted-foreground"
                                                                suppressHydrationWarning
                                                            >
                                                                {p.folio},{' '}
                                                                {p.metodo.toLowerCase()}
                                                                ,{' '}
                                                                {formatoRelativo(
                                                                    p.pagado_en,
                                                                )}
                                                            </span>
                                                        </span>
                                                        <span className="cifras shrink-0 text-sm font-semibold">
                                                            {formatoMoneda(
                                                                p.monto,
                                                            )}
                                                        </span>
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>
                            )}
                            {ocupacion && ocupacion.niveles.length > 0 && (
                                <section
                                    className="min-w-0 lg:col-span-2"
                                    aria-labelledby="titulo-ocupacion"
                                >
                                    <h2
                                        id="titulo-ocupacion"
                                        className="mb-4 font-display text-[15px] font-semibold"
                                    >
                                        Ocupación por nivel
                                    </h2>
                                    <ul className="grid gap-4">
                                        {ocupacion.niveles.map((n, i) => {
                                            const fraccion =
                                                n.cupo > 0
                                                    ? Math.min(
                                                          1,
                                                          n.inscritos / n.cupo,
                                                      )
                                                    : 0;

                                            return (
                                                <li key={n.nivel}>
                                                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                                                        <span className="font-medium">
                                                            {n.nivel}
                                                        </span>
                                                        <span className="cifras text-muted-foreground">
                                                            {formatoNumero(
                                                                n.inscritos,
                                                            )}{' '}
                                                            /{' '}
                                                            {formatoNumero(
                                                                n.cupo,
                                                            )}
                                                            <span className="ml-2 font-semibold text-foreground">
                                                                {formatoPorcentaje(
                                                                    fraccion,
                                                                )}
                                                            </span>
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className={cn(
                                                                'crecer-x h-full rounded-full',
                                                                fraccion >= 0.95
                                                                    ? 'bg-brass'
                                                                    : 'bg-primary',
                                                            )}
                                                            style={
                                                                {
                                                                    width: `${fraccion * 100}%`,
                                                                    '--i': i,
                                                                } as CSSProperties
                                                            }
                                                        />
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                    <p className="mt-4 text-xs text-muted-foreground">
                                        {formatoNumero(ocupacion.grupos)} grupos
                                        {ocupacion.llenos > 0 &&
                                            ` · ${formatoNumero(ocupacion.llenos)} llenos`}
                                    </p>
                                </section>
                            )}
                        </div>
                    )}
                </>
            )}
        </>
    );
}
