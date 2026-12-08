import { router } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    Banknote,
    BookOpenCheck,
    Briefcase,
    CalendarDays,
    ClipboardCheck,
    Clock,
    FileBarChart2,
    GraduationCap,
    House,
    Layers,
    LoaderCircle,
    Megaphone,
    Package,
    RotateCcw,
    ScanLine,
    Sparkles,
    UserPlus,
    Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import ModulosInstitucionController from '@/actions/App/Http/Controllers/Plataforma/ModulosInstitucionController';
import { avisarError } from '@/components/administracion/errores';
import { Confirmar } from '@/components/sistema/confirmar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ModuloCatalogo } from '@/types/auth';

const ICONOS: Record<string, LucideIcon> = {
    control_escolar: GraduationCap,
    estructura_academica: Layers,
    finanzas: Wallet,
    reportes: FileBarChart2,
    admisiones: UserPlus,
    asistencia: ClipboardCheck,
    calificaciones: BookOpenCheck,
    horarios: Clock,
    comunicacion: Megaphone,
    calendario: CalendarDays,
    portal_familiar: House,
    recursos_humanos: Briefcase,
    nomina: Banknote,
    inventario: Package,
    punto_venta: ScanLine,
};

type Origen = 'plan' | 'extra' | 'quitado' | null;

/**
 * Rejilla de módulos de una institución con interruptores de guardado
 * inmediato. Marca qué viene del plan, qué se agregó y qué se quitó.
 */
export function ModulosInstitucion({
    institucionId,
    catalogo,
    activos,
    personalizados,
    delPlan,
    nombrePlan,
}: {
    institucionId: number;
    catalogo: ModuloCatalogo[];
    activos: string[];
    /** `true` si la institución tiene módulos propios (no sigue al plan). */
    personalizados: boolean;
    delPlan: string[];
    nombrePlan: string | null;
}) {
    const [lista, setLista] = useState(activos);
    const [pendiente, setPendiente] = useState<string | null>(null);
    const [restablecer, setRestablecer] = useState(false);
    const [restableciendo, setRestableciendo] = useState(false);

    useEffect(() => setLista(activos), [activos]);

    const alternar = (clave: string) => {
        if (pendiente) {
            return;
        }

        const activo = !lista.includes(clave);
        const anterior = lista;
        setLista(activo ? [...lista, clave] : lista.filter((m) => m !== clave));

        router.patch(
            ModulosInstitucionController.update.url(institucionId),
            { modulo: clave, activo },
            {
                preserveScroll: true,
                onStart: () => setPendiente(clave),
                onFinish: () => setPendiente(null),
                onError: (e) => {
                    setLista(anterior);
                    avisarError(e);
                },
            },
        );
    };

    const volverAlPlan = () =>
        router.delete(ModulosInstitucionController.destroy.url(institucionId), {
            preserveScroll: true,
            onStart: () => setRestableciendo(true),
            onFinish: () => setRestableciendo(false),
            onSuccess: () => setRestablecer(false),
            onError: avisarError,
        });

    const disponibles = catalogo.filter((m) => m.disponible);
    const encendidos = disponibles.filter((m) =>
        lista.includes(m.clave),
    ).length;

    const origen = (clave: string, activo: boolean): Origen => {
        const enPlan = delPlan.includes(clave);

        if (activo) {
            return enPlan ? 'plan' : 'extra';
        }

        return enPlan ? 'quitado' : null;
    };

    return (
        <section
            className="rounded-xl border border-border bg-surface shadow-xs"
            aria-labelledby="modulos-titulo"
        >
            <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
                <div className="min-w-0 flex-1">
                    <h2
                        id="modulos-titulo"
                        className="font-display text-[15px] font-bold"
                    >
                        Módulos
                    </h2>
                    <p className="text-[13px] text-muted-foreground">
                        <span className="cifras font-semibold text-foreground">
                            {encendidos}
                        </span>{' '}
                        de {disponibles.length} encendidos ·{' '}
                        {personalizados
                            ? 'personalizados'
                            : `los del plan ${nombrePlan ?? ''}`.trim()}
                    </p>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!personalizados || restableciendo}
                    onClick={() => setRestablecer(true)}
                >
                    <RotateCcw aria-hidden="true" /> Restablecer a los del plan
                </Button>
            </div>

            <ul className="grid gap-3 p-5 sm:grid-cols-2 2xl:grid-cols-3">
                {[
                    ...catalogo.filter((m) => m.disponible),
                    ...catalogo.filter((m) => !m.disponible),
                ].map((m) => {
                    const Icono = ICONOS[m.clave] ?? Sparkles;
                    const activo = m.disponible && lista.includes(m.clave);
                    const tipo = m.disponible ? origen(m.clave, activo) : null;
                    const cargando = pendiente === m.clave;

                    return (
                        <li key={m.clave}>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={activo}
                                aria-describedby={`modulo-${m.clave}`}
                                disabled={!m.disponible || pendiente !== null}
                                onClick={() => alternar(m.clave)}
                                title={m.descripcion}
                                className={cn(
                                    'group flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-[background-color,border-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                                    activo
                                        ? 'border-primary/25 bg-secondary/45 hover:border-primary/40'
                                        : 'border-border bg-surface hover:border-border-strong hover:bg-accent/50',
                                    !m.disponible &&
                                        'cursor-not-allowed border-dashed bg-muted/40 hover:border-border hover:bg-muted/40',
                                    pendiente !== null &&
                                        m.disponible &&
                                        !cargando &&
                                        'cursor-wait',
                                )}
                            >
                                <span
                                    className={cn(
                                        'grid size-10 shrink-0 place-items-center rounded-md transition-colors',
                                        activo
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted text-muted-foreground',
                                        !m.disponible && 'opacity-60',
                                    )}
                                >
                                    <Icono
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span
                                        className={cn(
                                            'block truncate text-sm font-semibold',
                                            !m.disponible &&
                                                'text-muted-foreground',
                                        )}
                                    >
                                        {m.etiqueta}
                                    </span>
                                    <span
                                        id={`modulo-${m.clave}`}
                                        className="mt-0.5 block"
                                    >
                                        <Etiqueta
                                            tipo={tipo}
                                            disponible={m.disponible}
                                        />
                                    </span>
                                </span>
                                <Interruptor
                                    activo={activo}
                                    cargando={cargando}
                                    deshabilitado={!m.disponible}
                                />
                            </button>
                        </li>
                    );
                })}
            </ul>

            <Confirmar
                abierto={restablecer}
                alCambiar={setRestablecer}
                titulo="Restablecer módulos"
                descripcion={`La institución tendrá exactamente los módulos del plan ${nombrePlan ?? ''}. Se quitan los extras y vuelven los que se habían quitado.`}
                accion="Restablecer"
                procesando={restableciendo}
                alConfirmar={volverAlPlan}
            />
        </section>
    );
}

function Etiqueta({ tipo, disponible }: { tipo: Origen; disponible: boolean }) {
    if (!disponible) {
        return (
            <span className="inline-flex rounded bg-muted px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">
                En preparación
            </span>
        );
    }

    if (tipo === null) {
        return <span className="text-xs text-muted-foreground">Apagado</span>;
    }

    const estilos: Record<Exclude<Origen, null>, [string, string]> = {
        plan: ['Del plan', 'text-muted-foreground'],
        extra: ['Extra', 'bg-brass/20 text-brass-foreground'],
        quitado: ['Quitado del plan', 'bg-warning-soft text-warning'],
    };
    const [texto, clase] = estilos[tipo];

    return (
        <span
            className={cn(
                'inline-flex rounded px-1.5 py-0.5 text-2xs font-medium',
                tipo === 'plan' && 'px-0',
                clase,
            )}
        >
            {texto}
        </span>
    );
}

function Interruptor({
    activo,
    cargando,
    deshabilitado,
}: {
    activo: boolean;
    cargando: boolean;
    deshabilitado: boolean;
}) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150',
                activo ? 'bg-primary' : 'bg-border-strong',
                deshabilitado && 'opacity-40',
            )}
        >
            <span
                className={cn(
                    'grid size-5 place-items-center rounded-full bg-white shadow-sm transition-transform duration-150 ease-[var(--ease-salida)]',
                    activo ? 'translate-x-[22px]' : 'translate-x-0.5',
                )}
            >
                {cargando && (
                    <LoaderCircle className="size-3 animate-spin text-primary" />
                )}
            </span>
        </span>
    );
}
