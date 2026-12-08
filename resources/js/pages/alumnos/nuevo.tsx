import { Link, useForm } from '@inertiajs/react';
import { AlertCircle, Check, ChevronLeft, LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { DatosPersonales } from '@/components/escolar/campos-alumno';
import { CamposAlumno } from '@/components/escolar/campos-alumno';
import type { DatosTutor } from '@/components/escolar/formulario-tutor';
import {
    FormularioTutor,
    tutorParaEnviar,
    tutorVacio,
} from '@/components/escolar/formulario-tutor';
import { Ocupacion } from '@/components/escolar/ocupacion';
import type {
    CatalogosAlumno,
    OpcionGrupo,
    OpcionPlantel,
} from '@/components/escolar/tipos';
import { urlsEscolar } from '@/components/escolar/url';
import { Campo, claseControl } from '@/components/sistema/campo';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Button } from '@/components/ui/button';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

type Props = {
    ciclo: { id: number; nombre: string } | null;
    opciones: CatalogosAlumno & {
        planteles: OpcionPlantel[];
        grupos: OpcionGrupo[];
    };
    matriculaSugerida: string;
};

type Formulario = DatosPersonales & {
    matricula: string;
    plantel_id: number | null;
    grupo_id: number | null;
    fecha_ingreso: string | null;
    tutor: DatosTutor;
};

const PASOS = [
    {
        titulo: 'Datos del alumno',
        campos: [
            'nombre',
            'apellido_paterno',
            'apellido_materno',
            'curp',
            'fecha_nacimiento',
            'sexo',
            'tipo_sangre',
            'alergias',
            'notas',
        ],
    },
    {
        titulo: 'Plantel y grupo',
        campos: [
            'matricula',
            'plantel_id',
            'grupo_id',
            'fecha_ingreso',
            'general',
        ],
    },
    { titulo: 'Tutor', campos: ['tutor'] },
] as const;

function pasoDeError(campo: string): number {
    const i = PASOS.findIndex((p) =>
        (p.campos as readonly string[]).some(
            (c) => campo === c || campo.startsWith(`${c}.`),
        ),
    );

    return i === -1 ? 0 : i;
}

export default function NuevoAlumno({
    ciclo,
    opciones,
    matriculaSugerida,
}: Props) {
    const [paso, setPaso] = useState(0);
    const [direccion, setDireccion] = useState(1);
    const [localErrores, setLocalErrores] = useState<Record<string, string>>(
        {},
    );

    const form = useForm<Formulario>({
        nombre: '',
        apellido_paterno: '',
        apellido_materno: '',
        curp: '',
        fecha_nacimiento: null,
        sexo: null,
        tipo_sangre: null,
        alergias: '',
        notas: '',
        matricula: '',
        plantel_id:
            opciones.planteles.length === 1
                ? opciones.planteles[0].valor
                : null,
        grupo_id: null,
        fecha_ingreso: new Date().toISOString().slice(0, 10),
        tutor: tutorVacio,
    });

    const errores: Record<string, string> = {
        ...(form.errors as Record<string, string>),
        ...localErrores,
    };
    const grupos = opciones.grupos.filter(
        (g) => g.plantel_id === form.data.plantel_id,
    );
    const grupoElegido = grupos.find((g) => g.valor === form.data.grupo_id);

    const validarPaso = (n: number): boolean => {
        const e: Record<string, string> = {};

        if (n === 0) {
            if (!form.data.nombre.trim()) e.nombre = 'Captura el nombre.';
            if (!form.data.apellido_paterno.trim())
                e.apellido_paterno = 'Captura el apellido paterno.';
            if (form.data.curp && form.data.curp.length !== 18)
                e.curp = 'La CURP debe tener 18 caracteres.';
        }

        if (n === 1 && !form.data.plantel_id) {
            e.plantel_id = 'Elige el plantel.';
        }

        if (n === 2 && form.data.tutor.modo !== 'ninguno') {
            if (
                form.data.tutor.modo === 'nuevo' &&
                !form.data.tutor.nombre.trim()
            )
                e['tutor.nombre'] = 'Captura el nombre del tutor.';
            if (form.data.tutor.modo === 'existente' && !form.data.tutor.id)
                e['tutor.id'] = 'Elige un tutor de la lista.';
            if (!form.data.tutor.parentesco)
                e['tutor.parentesco'] = 'Elige el parentesco.';
            if (
                form.data.tutor.telefono &&
                form.data.tutor.telefono.length !== 10
            )
                e['tutor.telefono'] = 'El teléfono debe tener 10 dígitos.';
        }

        setLocalErrores(e);

        return Object.keys(e).length === 0;
    };

    const ir = (n: number) => {
        if (n > paso && !validarPaso(paso)) {
            return;
        }

        setDireccion(n > paso ? 1 : -1);
        setPaso(n);
    };

    const guardar = () => {
        if (!validarPaso(2)) {
            return;
        }

        form.transform((d) => ({
            ...d,
            curp: d.curp || null,
            matricula: d.matricula || null,
            apellido_materno: d.apellido_materno || null,
            alergias: d.alergias || null,
            notas: d.notas || null,
            tutor: tutorParaEnviar(d.tutor),
        }));
        form.post(urlsEscolar.alumnos, {
            onError: (e) => {
                const primero = Object.keys(e)[0];

                if (primero) {
                    setDireccion(-1);
                    setPaso(pasoDeError(primero));
                }
            },
        });
    };

    const cambiar = <K extends keyof Formulario>(
        campo: K,
        valor: Formulario[K],
    ) => {
        form.setData(campo, valor as never);
        setLocalErrores((e) => {
            const { [campo as string]: _, ...resto } = e;

            return resto;
        });
    };

    const errorGeneral = errores.general;
    const pasoConError = (i: number) =>
        Object.keys(errores).some((k) => pasoDeError(k) === i);

    return (
        <>
            <EncabezadoPagina
                titulo="Dar de alta alumno"
                migas={[
                    { titulo: 'Alumnos', href: urlsEscolar.alumnos },
                    { titulo: 'Alta' },
                ]}
                descripcion={
                    ciclo
                        ? `Se inscribirá en el ciclo ${ciclo.nombre} si eliges un grupo.`
                        : 'No hay ciclo escolar actual: podrás inscribirlo más tarde.'
                }
            />

            <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
                <nav aria-label="Pasos del alta">
                    <ol className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-0.5">
                        {PASOS.map((p, i) => {
                            const hecho = i < paso;
                            const actual = i === paso;

                            return (
                                <li key={p.titulo} className="shrink-0">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            i < paso
                                                ? ir(i)
                                                : i === paso + 1
                                                  ? ir(i)
                                                  : undefined
                                        }
                                        aria-current={
                                            actual ? 'step' : undefined
                                        }
                                        disabled={i > paso + 1}
                                        className={cn(
                                            'flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                                            actual
                                                ? 'bg-secondary font-medium text-secondary-foreground'
                                                : 'text-muted-foreground hover:bg-accent disabled:hover:bg-transparent',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'cifras grid size-6 shrink-0 place-items-center rounded-full border text-xs',
                                                actual &&
                                                    'border-primary bg-primary text-primary-foreground',
                                                hecho &&
                                                    'border-primary text-primary',
                                                pasoConError(i) &&
                                                    !actual &&
                                                    'border-danger text-danger',
                                            )}
                                        >
                                            {hecho && !pasoConError(i) ? (
                                                <Check
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                i + 1
                                            )}
                                        </span>
                                        {p.titulo}
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </nav>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (paso < PASOS.length - 1) {
                            ir(paso + 1);
                        } else {
                            guardar();
                        }
                    }}
                    className="min-w-0 rounded-xl border border-border bg-surface shadow-xs"
                    noValidate
                >
                    <div className="border-b border-border px-5 py-4 sm:px-6">
                        <h2 className="font-display text-[15px] font-semibold">
                            {PASOS[paso].titulo}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {paso === 0 &&
                                'Como aparecen en el acta de nacimiento.'}
                            {paso === 1 &&
                                'Plantel donde estudiará y, si ya lo sabes, su grupo del ciclo actual.'}
                            {paso === 2 &&
                                'Quién responde por el alumno y recibe los estados de cuenta.'}
                        </p>
                    </div>

                    {errorGeneral && (
                        <p
                            role="alert"
                            className="mx-5 mt-5 flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger sm:mx-6"
                        >
                            <AlertCircle
                                className="mt-0.5 size-4 shrink-0"
                                aria-hidden="true"
                            />
                            {errorGeneral}
                        </p>
                    )}

                    <div className="overflow-hidden px-5 py-5 sm:px-6">
                        <AnimatePresence
                            mode="wait"
                            initial={false}
                            custom={direccion}
                        >
                            <motion.div
                                key={paso}
                                custom={direccion}
                                initial={{ opacity: 0, x: direccion * 12 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: direccion * -12 }}
                                transition={transicion.rapida}
                            >
                                {paso === 0 && (
                                    <CamposAlumno
                                        datos={form.data}
                                        cambiar={(c, v) =>
                                            cambiar(c, v as never)
                                        }
                                        errores={errores}
                                        catalogos={opciones}
                                    />
                                )}

                                {paso === 1 && (
                                    <div className="grid gap-5">
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <Campo
                                                etiqueta="Plantel"
                                                requerido
                                                error={errores.plantel_id}
                                            >
                                                {(p) => (
                                                    <Selector
                                                        id={p.id}
                                                        invalido={Boolean(
                                                            errores.plantel_id,
                                                        )}
                                                        opciones={
                                                            opciones.planteles
                                                        }
                                                        valor={
                                                            form.data.plantel_id
                                                        }
                                                        alCambiar={(v) => {
                                                            form.setData(
                                                                (d) => ({
                                                                    ...d,
                                                                    plantel_id:
                                                                        v ===
                                                                        null
                                                                            ? null
                                                                            : Number(
                                                                                  v,
                                                                              ),
                                                                    grupo_id:
                                                                        null,
                                                                }),
                                                            );
                                                            setLocalErrores({});
                                                        }}
                                                        marcador="Elige el plantel"
                                                        vacioTexto="No hay planteles activos"
                                                    />
                                                )}
                                            </Campo>
                                            <Campo
                                                etiqueta={
                                                    ciclo
                                                        ? `Grupo en ${ciclo.nombre}`
                                                        : 'Grupo'
                                                }
                                                error={errores.grupo_id}
                                                ayuda={
                                                    !ciclo
                                                        ? 'Marca un ciclo escolar como actual para poder inscribir.'
                                                        : 'Opcional. Los grupos llenos aparecen deshabilitados.'
                                                }
                                            >
                                                {(p) => (
                                                    <Selector
                                                        id={p.id}
                                                        invalido={Boolean(
                                                            errores.grupo_id,
                                                        )}
                                                        deshabilitado={
                                                            !ciclo ||
                                                            !form.data
                                                                .plantel_id
                                                        }
                                                        opciones={grupos}
                                                        valor={
                                                            form.data.grupo_id
                                                        }
                                                        alCambiar={(v) =>
                                                            cambiar(
                                                                'grupo_id',
                                                                v === null
                                                                    ? null
                                                                    : Number(v),
                                                            )
                                                        }
                                                        marcador={
                                                            form.data.plantel_id
                                                                ? 'Sin grupo por ahora'
                                                                : 'Elige primero el plantel'
                                                        }
                                                        vacioTexto="El plantel no tiene grupos en el ciclo actual"
                                                    />
                                                )}
                                            </Campo>
                                        </div>
                                        {grupoElegido && (
                                            <div className="max-w-xs">
                                                <p className="mb-1 text-xs text-muted-foreground">
                                                    Ocupación de{' '}
                                                    {grupoElegido.etiqueta}
                                                </p>
                                                <Ocupacion
                                                    inscritos={
                                                        grupoElegido.inscritos
                                                    }
                                                    cupo={grupoElegido.cupo}
                                                />
                                            </div>
                                        )}
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <Campo
                                                etiqueta="Matrícula"
                                                error={errores.matricula}
                                                ayuda={`Si la dejas vacía se asigna la siguiente: ${matriculaSugerida}.`}
                                            >
                                                {(p) => (
                                                    <input
                                                        {...p}
                                                        className={cn(
                                                            claseControl,
                                                            'cifras',
                                                        )}
                                                        value={
                                                            form.data.matricula
                                                        }
                                                        placeholder={
                                                            matriculaSugerida
                                                        }
                                                        onChange={(e) =>
                                                            cambiar(
                                                                'matricula',
                                                                e.target.value,
                                                            )
                                                        }
                                                        autoComplete="off"
                                                    />
                                                )}
                                            </Campo>
                                            <Campo
                                                etiqueta="Fecha de ingreso"
                                                error={errores.fecha_ingreso}
                                            >
                                                {(p) => (
                                                    <SelectorFecha
                                                        id={p.id}
                                                        valor={
                                                            form.data
                                                                .fecha_ingreso
                                                        }
                                                        alCambiar={(v) =>
                                                            cambiar(
                                                                'fecha_ingreso',
                                                                v,
                                                            )
                                                        }
                                                    />
                                                )}
                                            </Campo>
                                        </div>
                                    </div>
                                )}

                                {paso === 2 && (
                                    <FormularioTutor
                                        datos={form.data.tutor}
                                        cambiar={(parcial) => {
                                            form.setData('tutor', {
                                                ...form.data.tutor,
                                                ...parcial,
                                            });
                                            setLocalErrores({});
                                        }}
                                        errores={errores}
                                        parentescos={opciones.parentescos}
                                        prefijo="tutor."
                                        permitirDespues
                                    />
                                )}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/60 px-5 py-3 sm:px-6">
                        {paso > 0 ? (
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => ir(paso - 1)}
                                disabled={form.processing}
                            >
                                <ChevronLeft aria-hidden="true" />
                                Anterior
                            </Button>
                        ) : (
                            <Button type="button" variant="ghost" asChild>
                                <Link href={urlsEscolar.alumnos}>Cancelar</Link>
                            </Button>
                        )}
                        <div className="flex items-center gap-3">
                            <span
                                className="hidden text-xs text-muted-foreground sm:inline"
                                aria-live="polite"
                            >
                                {form.processing
                                    ? 'Guardando expediente…'
                                    : `Paso ${paso + 1} de ${PASOS.length}`}
                            </span>
                            {paso < PASOS.length - 1 ? (
                                <Button type="submit">Continuar</Button>
                            ) : (
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {form.processing && (
                                        <LoaderCircle
                                            className="animate-spin"
                                            aria-hidden="true"
                                        />
                                    )}
                                    Dar de alta alumno
                                </Button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </>
    );
}
