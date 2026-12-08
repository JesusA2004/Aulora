import { useForm } from '@inertiajs/react';
import { LoaderCircle, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoMoneda } from '@/components/sistema/campo-numero';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector, SelectorMultiple } from '@/components/sistema/selector';
import type { Opcion } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Button } from '@/components/ui/button';
import { formatoMoneda } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { colegiaturas, store } from '@/routes/finanzas/cargos';
import type { OpcionCatalogo } from '@/types/ui';
import { BuscadorAlumno } from './buscador-alumno';
import type { AlumnoEncontrado } from './buscador-alumno';

export type ConceptoOpcion = {
    id: number;
    nombre: string;
    tipo: string;
    monto: string;
    dia_vencimiento: number | null;
    activo: boolean;
    colegiatura: boolean;
};

const mesActual = () => {
    const d = new Date();

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const venceEnMes = (periodo: string, dia: number | null) =>
    `${periodo}-${String(Math.min(dia ?? 10, 28)).padStart(2, '0')}`;

/** Genera la colegiatura de un mes para todos, un nivel o grupos. */
export function GenerarColegiaturas({
    abierto,
    alCambiar,
    conceptos,
    niveles,
    grupos,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    conceptos: ConceptoOpcion[];
    niveles: OpcionCatalogo[];
    grupos: Opcion[];
}) {
    const recurrentes = conceptos.filter((c) => c.activo && c.colegiatura);
    const form = useForm<{
        concepto_cobro_id: number | null;
        periodo: string;
        vence_en: string;
        alcance: 'todos' | 'nivel' | 'grupos';
        nivel: string;
        grupos: number[];
    }>({
        concepto_cobro_id: recurrentes[0]?.id ?? null,
        periodo: mesActual(),
        vence_en: venceEnMes(
            mesActual(),
            recurrentes[0]?.dia_vencimiento ?? 10,
        ),
        alcance: 'nivel',
        nivel: niveles[0]?.valor ?? '',
        grupos: [],
    });
    const concepto = recurrentes.find(
        (c) => c.id === form.data.concepto_cobro_id,
    );

    useEffect(() => {
        if (abierto) {
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(colegiaturas(), {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        });
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Generar colegiaturas"
            subtitulo="Crea el cargo del mes a los alumnos inscritos del ciclo actual. Las becas se aplican como descuento y no se duplican cargos ya generados."
            pie={
                <>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="form-colegiaturas"
                        disabled={
                            form.processing || !form.data.concepto_cobro_id
                        }
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        Generar colegiaturas
                    </Button>
                </>
            }
        >
            <form
                id="form-colegiaturas"
                onSubmit={enviar}
                noValidate
                className="grid gap-5"
            >
                <Campo
                    etiqueta="Concepto"
                    requerido
                    error={form.errors.concepto_cobro_id}
                    ayuda={
                        concepto
                            ? `${formatoMoneda(concepto.monto)} por alumno antes de becas`
                            : undefined
                    }
                >
                    {(p) => (
                        <Selector
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            invalido={Boolean(form.errors.concepto_cobro_id)}
                            opciones={recurrentes.map((c) => ({
                                valor: c.id,
                                etiqueta: c.nombre,
                                detalle: formatoMoneda(c.monto),
                            }))}
                            valor={form.data.concepto_cobro_id}
                            alCambiar={(v) => {
                                const elegido = recurrentes.find(
                                    (c) => c.id === Number(v),
                                );
                                form.setData((d) => ({
                                    ...d,
                                    concepto_cobro_id:
                                        v === null ? null : Number(v),
                                    vence_en: venceEnMes(
                                        d.periodo,
                                        elegido?.dia_vencimiento ?? 10,
                                    ),
                                }));
                            }}
                            vacioTexto="No hay conceptos de colegiatura activos"
                        />
                    )}
                </Campo>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Mes" requerido error={form.errors.periodo}>
                        {(p) => (
                            <input
                                {...p}
                                type="month"
                                className={claseControl}
                                value={form.data.periodo}
                                onChange={(e) =>
                                    form.setData((d) => ({
                                        ...d,
                                        periodo: e.target.value,
                                        vence_en: venceEnMes(
                                            e.target.value,
                                            concepto?.dia_vencimiento ?? 10,
                                        ),
                                    }))
                                }
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Vence el"
                        requerido
                        error={form.errors.vence_en}
                    >
                        {(p) => (
                            <SelectorFecha
                                id={p.id}
                                aria-describedby={p['aria-describedby']}
                                valor={form.data.vence_en}
                                alCambiar={(v) =>
                                    form.setData('vence_en', v ?? '')
                                }
                                invalido={Boolean(form.errors.vence_en)}
                            />
                        )}
                    </Campo>
                </div>
                <Campo etiqueta="Para" requerido error={form.errors.alcance}>
                    {(p) => (
                        <div
                            id={p.id}
                            role="radiogroup"
                            className="inline-flex w-fit rounded-lg bg-muted/70 p-0.5"
                        >
                            {(
                                [
                                    ['todos', 'Todos'],
                                    ['nivel', 'Un nivel'],
                                    ['grupos', 'Grupos'],
                                ] as const
                            ).map(([valor, etiqueta]) => (
                                <button
                                    key={valor}
                                    type="button"
                                    role="radio"
                                    aria-checked={form.data.alcance === valor}
                                    onClick={() =>
                                        form.setData('alcance', valor)
                                    }
                                    className={cn(
                                        'h-8 rounded-md px-3 text-[13px] font-medium transition-colors',
                                        form.data.alcance === valor
                                            ? 'bg-surface text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {etiqueta}
                                </button>
                            ))}
                        </div>
                    )}
                </Campo>
                {form.data.alcance === 'nivel' && (
                    <Campo etiqueta="Nivel" requerido error={form.errors.nivel}>
                        {(p) => (
                            <Selector
                                id={p.id}
                                opciones={niveles}
                                valor={form.data.nivel}
                                alCambiar={(v) =>
                                    form.setData('nivel', v ? String(v) : '')
                                }
                                invalido={Boolean(form.errors.nivel)}
                            />
                        )}
                    </Campo>
                )}
                {form.data.alcance === 'grupos' && (
                    <Campo
                        etiqueta="Grupos"
                        requerido
                        error={form.errors.grupos}
                    >
                        {(p) => (
                            <SelectorMultiple
                                id={p.id}
                                opciones={grupos}
                                valores={form.data.grupos}
                                alCambiar={(v) =>
                                    form.setData('grupos', v.map(Number))
                                }
                                marcador="Elige uno o varios grupos"
                            />
                        )}
                    </Campo>
                )}
                {form.data.alcance === 'todos' && (
                    <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
                        Se aplicará el mismo concepto a todos los niveles. Si
                        cada nivel tiene su colegiatura, genera por nivel.
                    </p>
                )}
            </form>
        </PanelLateral>
    );
}

/** Cargo a un alumno (material, servicio, inscripción…). */
export function CargoIndividual({
    abierto,
    alCambiar,
    conceptos,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    conceptos: ConceptoOpcion[];
}) {
    const activos = conceptos.filter((c) => c.activo);
    const [alumno, setAlumno] = useState<AlumnoEncontrado | null>(null);
    const form = useForm<{
        alumno_id: number | null;
        concepto_cobro_id: number | null;
        descripcion: string;
        monto: number | null;
        descuento: number | null;
        vence_en: string;
    }>({
        alumno_id: null,
        concepto_cobro_id: null,
        descripcion: '',
        monto: null,
        descuento: null,
        vence_en: `${mesActual()}-${String(new Date().getDate()).padStart(2, '0')}`,
    });

    useEffect(() => {
        if (abierto) {
            form.reset();
            form.clearErrors();
            setAlumno(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(store(), {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        });
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Nuevo cargo"
            subtitulo="Un adeudo para un alumno: material, servicio, inscripción u otro concepto."
            pie={
                <>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="form-cargo"
                        disabled={form.processing}
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        Crear cargo
                    </Button>
                </>
            }
        >
            <form
                id="form-cargo"
                onSubmit={enviar}
                noValidate
                className="grid gap-5"
            >
                <Campo
                    etiqueta="Alumno"
                    requerido
                    error={form.errors.alumno_id}
                >
                    {(p) =>
                        alumno ? (
                            <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                                <UserRound
                                    className="size-4 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                    {alumno.nombre}{' '}
                                    <span className="font-normal text-muted-foreground">
                                        {alumno.matricula}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    className="text-xs font-medium text-muted-foreground hover:text-foreground"
                                    onClick={() => {
                                        setAlumno(null);
                                        form.setData('alumno_id', null);
                                    }}
                                >
                                    Cambiar
                                </button>
                            </div>
                        ) : (
                            <BuscadorAlumno
                                id={p.id}
                                invalido={Boolean(form.errors.alumno_id)}
                                alElegir={(a) => {
                                    setAlumno(a);
                                    form.setData('alumno_id', a.id);
                                }}
                            />
                        )
                    }
                </Campo>
                <Campo
                    etiqueta="Concepto"
                    requerido
                    error={form.errors.concepto_cobro_id}
                >
                    {(p) => (
                        <Selector
                            id={p.id}
                            opciones={activos.map((c) => ({
                                valor: c.id,
                                etiqueta: c.nombre,
                                detalle: formatoMoneda(c.monto),
                            }))}
                            valor={form.data.concepto_cobro_id}
                            invalido={Boolean(form.errors.concepto_cobro_id)}
                            alCambiar={(v) => {
                                const c = activos.find(
                                    (x) => x.id === Number(v),
                                );
                                form.setData((d) => ({
                                    ...d,
                                    concepto_cobro_id:
                                        v === null ? null : Number(v),
                                    monto: c ? Number(c.monto) : d.monto,
                                }));
                            }}
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Descripción"
                    ayuda="Si la dejas vacía se usa el nombre del concepto."
                    error={form.errors.descripcion}
                >
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            maxLength={160}
                            value={form.data.descripcion}
                            onChange={(e) =>
                                form.setData('descripcion', e.target.value)
                            }
                        />
                    )}
                </Campo>
                <div className="grid gap-4 sm:grid-cols-3">
                    <Campo etiqueta="Monto" requerido error={form.errors.monto}>
                        {(p) => (
                            <CampoMoneda
                                id={p.id}
                                valor={form.data.monto}
                                alCambiar={(v) => form.setData('monto', v)}
                                invalido={Boolean(form.errors.monto)}
                            />
                        )}
                    </Campo>
                    <Campo etiqueta="Descuento" error={form.errors.descuento}>
                        {(p) => (
                            <CampoMoneda
                                id={p.id}
                                valor={form.data.descuento}
                                alCambiar={(v) => form.setData('descuento', v)}
                                invalido={Boolean(form.errors.descuento)}
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Vence el"
                        requerido
                        error={form.errors.vence_en}
                    >
                        {(p) => (
                            <SelectorFecha
                                id={p.id}
                                valor={form.data.vence_en}
                                alCambiar={(v) =>
                                    form.setData('vence_en', v ?? '')
                                }
                                invalido={Boolean(form.errors.vence_en)}
                            />
                        )}
                    </Campo>
                </div>
            </form>
        </PanelLateral>
    );
}
