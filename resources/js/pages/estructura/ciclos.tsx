import { router, useForm } from '@inertiajs/react';
import {
    CalendarRange,
    CheckCircle2,
    LoaderCircle,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    ErroresGenerales,
    Interruptor,
} from '@/components/escolar/estructura-controles';
import { urlsEscolar } from '@/components/escolar/url';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatoFecha, formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';

type Ciclo = {
    id: number;
    nombre: string;
    inicia_en: string;
    termina_en: string;
    actual: boolean;
    grupos_count: number;
    inscritos: number;
};

type FormCiclo = {
    nombre: string;
    inicia_en: string | null;
    termina_en: string | null;
    actual: boolean;
};

/** Avance del ciclo hoy: 0 a 1, o null si no ha empezado o ya terminó. */
function avance(c: Ciclo, hoy: Date | null): number | null {
    if (!hoy) {
        return null;
    }

    const inicio = new Date(`${c.inicia_en}T00:00:00`);
    const fin = new Date(`${c.termina_en}T23:59:59`);

    if (hoy < inicio || hoy > fin) {
        return null;
    }

    return (
        (hoy.getTime() - inicio.getTime()) / (fin.getTime() - inicio.getTime())
    );
}

export default function Ciclos({ ciclos }: { ciclos: Ciclo[] }) {
    const { puede } = usePermisos();
    const gestionar = puede('estructura.gestionar');
    const [editando, setEditando] = useState<Ciclo | 'nuevo' | null>(null);
    // La fecha de hoy solo se conoce en el navegador: así el HTML del servidor y el del cliente coinciden.
    const [hoy, setHoy] = useState<Date | null>(null);
    useEffect(() => setHoy(new Date()), []);
    const [marcando, setMarcando] = useState<Ciclo | null>(null);
    const [eliminando, setEliminando] = useState<Ciclo | null>(null);
    const [procesando, setProcesando] = useState(false);

    const opciones = (alTerminar: () => void) => ({
        preserveScroll: true,
        onStart: () => setProcesando(true),
        onFinish: () => {
            setProcesando(false);
            alTerminar();
        },
    });

    return (
        <>
            <EncabezadoPagina
                titulo="Ciclos escolares"
                migas={[
                    { titulo: 'Académico' },
                    { titulo: 'Ciclos escolares' },
                ]}
                descripcion="El ciclo actual es el que se usa al dar de alta alumnos, inscribir y generar colegiaturas."
                acciones={
                    gestionar && (
                        <Button onClick={() => setEditando('nuevo')}>
                            <Plus aria-hidden="true" />
                            Agregar ciclo
                        </Button>
                    )
                }
            />

            <ErroresGenerales claves={['ciclo']} />

            {ciclos.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface shadow-xs">
                    <Vacio
                        icono={CalendarRange}
                        titulo="Aún no hay ciclos escolares"
                        descripcion="Agrega el ciclo en curso para crear grupos e inscribir alumnos."
                        accion={
                            gestionar && (
                                <Button onClick={() => setEditando('nuevo')}>
                                    <Plus aria-hidden="true" />
                                    Agregar ciclo
                                </Button>
                            )
                        }
                    />
                </div>
            ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
                    {ciclos.map((c) => {
                        const progreso = avance(c, hoy);

                        return (
                            <li
                                key={c.id}
                                className={cn(
                                    'relative flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5',
                                    c.actual && 'bg-secondary/35',
                                )}
                            >
                                {c.actual && (
                                    <span
                                        aria-hidden="true"
                                        className="absolute inset-y-0 left-0 w-[3px] bg-brass"
                                    />
                                )}
                                <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-display text-[15px] font-semibold text-foreground">
                                            {c.nombre}
                                        </p>
                                        {c.actual && (
                                            <Estado tono="marca">
                                                Ciclo actual
                                            </Estado>
                                        )}
                                    </div>
                                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                                        {formatoFecha(c.inicia_en)} al{' '}
                                        {formatoFecha(c.termina_en)}
                                    </p>
                                    {progreso !== null && (
                                        <div className="mt-2 flex max-w-xs items-center gap-2">
                                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-primary/70"
                                                    style={{
                                                        width: `${progreso * 100}%`,
                                                    }}
                                                />
                                            </div>
                                            <span className="cifras text-xs text-muted-foreground">
                                                {Math.round(progreso * 100)} %
                                                transcurrido
                                            </span>
                                        </div>
                                    )}
                                </div>
                                <dl className="flex gap-6 text-sm">
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Grupos
                                        </dt>
                                        <dd className="cifras font-medium">
                                            {formatoNumero(c.grupos_count)}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Inscritos
                                        </dt>
                                        <dd className="cifras font-medium">
                                            {formatoNumero(c.inscritos)}
                                        </dd>
                                    </div>
                                </dl>
                                {gestionar && (
                                    <div className="ml-auto flex items-center gap-1">
                                        {!c.actual && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setMarcando(c)}
                                            >
                                                <CheckCircle2 aria-hidden="true" />
                                                <span className="hidden sm:inline">
                                                    Marcar como actual
                                                </span>
                                                <span className="sm:hidden">
                                                    Actual
                                                </span>
                                            </Button>
                                        )}
                                        <DropdownMenu>
                                            <DropdownMenuTrigger
                                                className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                                aria-label={`Acciones de ${c.nombre}`}
                                            >
                                                <MoreHorizontal
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem
                                                    onSelect={() =>
                                                        setEditando(c)
                                                    }
                                                >
                                                    <Pencil aria-hidden="true" />
                                                    Editar
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    variant="destructive"
                                                    onSelect={() =>
                                                        setEliminando(c)
                                                    }
                                                >
                                                    <Trash2 aria-hidden="true" />
                                                    Eliminar
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            {editando !== null && (
                <FormularioCiclo
                    key={editando === 'nuevo' ? 'nuevo' : editando.id}
                    ciclo={editando === 'nuevo' ? null : editando}
                    alCerrar={() => setEditando(null)}
                />
            )}

            <Confirmar
                abierto={marcando !== null}
                alCambiar={(a) => !a && setMarcando(null)}
                titulo={`¿Marcar ${marcando?.nombre ?? ''} como ciclo actual?`}
                descripcion="Las altas, inscripciones y colegiaturas nuevas usarán este ciclo. El ciclo actual anterior deja de serlo; sus datos no cambian."
                accion="Marcar como actual"
                procesando={procesando}
                alConfirmar={() =>
                    marcando &&
                    router.post(
                        urlsEscolar.cicloActual(marcando.id),
                        {},
                        opciones(() => setMarcando(null)),
                    )
                }
            />

            <Confirmar
                abierto={eliminando !== null}
                alCambiar={(a) => !a && setEliminando(null)}
                titulo={`¿Eliminar el ciclo ${eliminando?.nombre ?? ''}?`}
                descripcion="Solo se pueden eliminar ciclos sin grupos ni inscripciones."
                accion="Eliminar ciclo"
                peligro
                procesando={procesando}
                alConfirmar={() =>
                    eliminando &&
                    router.delete(
                        urlsEscolar.ciclo(eliminando.id),
                        opciones(() => setEliminando(null)),
                    )
                }
            />
        </>
    );
}

function FormularioCiclo({
    ciclo,
    alCerrar,
}: {
    ciclo: Ciclo | null;
    alCerrar: () => void;
}) {
    const [abierto, setAbierto] = useState(true);
    const form = useForm<FormCiclo>(
        ciclo
            ? {
                  nombre: ciclo.nombre,
                  inicia_en: ciclo.inicia_en,
                  termina_en: ciclo.termina_en,
                  actual: ciclo.actual,
              }
            : { nombre: '', inicia_en: null, termina_en: null, actual: false },
    );

    const cerrar = () => {
        setAbierto(false);
        window.setTimeout(alCerrar, 220);
    };

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        const opciones = { preserveScroll: true, onSuccess: cerrar };

        if (ciclo) {
            form.put(urlsEscolar.ciclo(ciclo.id), opciones);
        } else {
            form.post(urlsEscolar.ciclos, opciones);
        }
    };

    // Sugiere el nombre «2026-2027» a partir de las fechas si aún está vacío.
    const sugerirNombre = (inicia: string | null, termina: string | null) => {
        if (form.data.nombre === '' && inicia && termina) {
            form.setData((d) => ({
                ...d,
                nombre: `${inicia.slice(0, 4)}-${termina.slice(0, 4)}`,
            }));
        }
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={(a) => !a && cerrar()}
            titulo={ciclo ? 'Editar ciclo escolar' : 'Agregar ciclo escolar'}
            subtitulo={
                ciclo
                    ? ciclo.nombre
                    : 'Periodo lectivo con fecha de inicio y de término.'
            }
            ancho="sm"
            pie={
                <>
                    <Button
                        variant="ghost"
                        onClick={cerrar}
                        disabled={form.processing}
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="form-ciclo"
                        disabled={form.processing}
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {ciclo ? 'Guardar cambios' : 'Agregar ciclo'}
                    </Button>
                </>
            }
        >
            <form
                id="form-ciclo"
                onSubmit={enviar}
                className="grid gap-4"
                noValidate
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo
                        etiqueta="Inicia"
                        requerido
                        error={form.errors.inicia_en}
                    >
                        {(p) => (
                            <SelectorFecha
                                id={p.id}
                                aria-label="Fecha de inicio"
                                aria-describedby={p['aria-describedby']}
                                invalido={Boolean(form.errors.inicia_en)}
                                valor={form.data.inicia_en}
                                alCambiar={(v) => {
                                    form.setData('inicia_en', v);
                                    sugerirNombre(v, form.data.termina_en);
                                }}
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Termina"
                        requerido
                        error={form.errors.termina_en}
                    >
                        {(p) => (
                            <SelectorFecha
                                id={p.id}
                                aria-label="Fecha de término"
                                aria-describedby={p['aria-describedby']}
                                invalido={Boolean(form.errors.termina_en)}
                                minimo={form.data.inicia_en ?? undefined}
                                valor={form.data.termina_en}
                                alCambiar={(v) => {
                                    form.setData('termina_en', v);
                                    sugerirNombre(form.data.inicia_en, v);
                                }}
                            />
                        )}
                    </Campo>
                </div>
                <Campo
                    etiqueta="Nombre"
                    requerido
                    ayuda="Como aparecerá en listas y documentos, p. ej. 2026-2027."
                    error={form.errors.nombre}
                >
                    {(p) => (
                        <input
                            {...p}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData('nombre', e.target.value)
                            }
                            className={claseControl}
                            maxLength={40}
                        />
                    )}
                </Campo>
                {!ciclo?.actual && (
                    <Interruptor
                        id="ciclo-actual"
                        etiqueta="Marcar como ciclo actual"
                        descripcion="Las altas, inscripciones y colegiaturas nuevas usarán este ciclo."
                        activo={form.data.actual}
                        alCambiar={(v) => form.setData('actual', v)}
                    />
                )}
            </form>
        </PanelLateral>
    );
}
