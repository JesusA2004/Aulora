import { Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { claseControl } from '@/components/sistema/campo';
import {
    CampoCantidad,
    CampoMoneda,
    CampoPorcentaje,
} from '@/components/sistema/campo-numero';
import type { Opcion } from '@/components/sistema/selector';
import { Selector, SelectorMultiple } from '@/components/sistema/selector';
import {
    SelectorFecha,
    SelectorRangoFechas,
} from '@/components/sistema/selector-fecha';
import { Button } from '@/components/ui/button';
import { opciones as rutaOpciones } from '@/routes/reportes';
import { obtenerJson } from './http';
import type { CampoCatalogo, FiltroDefinicion, ValorFiltro } from './tipos';
import { ETIQUETAS_OPERADOR, nuevoId } from './tipos';

/** Valores reales de los campos de catálogo, compartidos entre filtros. */
const cacheOpciones = new Map<string, Promise<string[]>>();

function useOpciones(fuente: string, campo: CampoCatalogo | undefined) {
    const [opciones, setOpciones] = useState<Opcion[] | null>(null);
    const clave =
        campo?.tipo === 'catalogo' ? `${fuente}.${campo.clave}` : null;

    useEffect(() => {
        if (!clave || !campo) {
            return;
        }

        let vigente = true;

        if (!cacheOpciones.has(clave)) {
            cacheOpciones.set(
                clave,
                obtenerJson<string[]>(
                    rutaOpciones.url({ fuente, campo: campo.clave }),
                ).catch(() => {
                    cacheOpciones.delete(clave);

                    return [];
                }),
            );
        }

        void cacheOpciones
            .get(clave)!
            .then(
                (lista) =>
                    vigente &&
                    setOpciones(lista.map((v) => ({ valor: v, etiqueta: v }))),
            );

        return () => {
            vigente = false;
        };
    }, [clave, fuente, campo]);

    return clave ? opciones : [];
}

/**
 * Filtros tipados: el operador y el control del valor dependen del tipo de
 * campo (texto, número, dinero, porcentaje, fecha o lista de valores reales).
 */
export function EditorFiltros({
    fuente,
    campos,
    operadores,
    filtros,
    alCambiar,
    maximo,
}: {
    fuente: string;
    campos: CampoCatalogo[];
    operadores: Record<string, string[]>;
    filtros: FiltroDefinicion[];
    alCambiar: (filtros: FiltroDefinicion[]) => void;
    maximo: number;
}) {
    const filtrables = useMemo(
        () => campos.filter((c) => c.filtrable),
        [campos],
    );
    const opcionesCampo: Opcion[] = filtrables.map((c) => ({
        valor: c.clave,
        etiqueta: c.etiqueta,
        grupo: c.grupo,
    }));
    const porClave = useMemo(
        () => new Map(campos.map((c) => [c.clave, c])),
        [campos],
    );

    const valorInicial = (operador: string): ValorFiltro =>
        operador === 'entre'
            ? []
            : ['en', 'no_en'].includes(operador)
              ? []
              : null;

    const agregar = () => {
        const campo = filtrables[0];

        if (!campo) {
            return;
        }

        const operador = operadores[campo.tipo]?.[0] ?? 'es';
        alCambiar([
            ...filtros,
            {
                id: nuevoId(),
                campo: campo.clave,
                operador,
                valor: valorInicial(operador),
            },
        ]);
    };

    const cambiar = (id: string, cambios: Partial<FiltroDefinicion>) =>
        alCambiar(filtros.map((f) => (f.id === id ? { ...f, ...cambios } : f)));

    return (
        <div className="space-y-2.5">
            {filtros.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    Sin filtros: el reporte incluye todos los registros de la
                    fuente.
                </p>
            )}

            {filtros.map((filtro) => {
                const campo = porClave.get(filtro.campo);
                const ops = campo ? (operadores[campo.tipo] ?? []) : [];

                return (
                    <div
                        key={filtro.id}
                        className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-border bg-surface p-2.5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_auto]"
                    >
                        <Selector
                            aria-label="Campo del filtro"
                            className="order-1"
                            opciones={opcionesCampo}
                            valor={filtro.campo}
                            alCambiar={(v) => {
                                const nuevo = porClave.get(String(v));

                                if (nuevo) {
                                    const operador =
                                        operadores[nuevo.tipo]?.[0] ?? 'es';
                                    cambiar(filtro.id, {
                                        campo: nuevo.clave,
                                        operador,
                                        valor: valorInicial(operador),
                                    });
                                }
                            }}
                        />
                        <button
                            type="button"
                            onClick={() =>
                                alCambiar(
                                    filtros.filter((f) => f.id !== filtro.id),
                                )
                            }
                            aria-label="Quitar filtro"
                            className="order-2 grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger focus-visible:ring-[3px] focus-visible:ring-ring/25 focus-visible:outline-none sm:order-3"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </button>
                        <select
                            aria-label="Condición"
                            value={filtro.operador}
                            onChange={(e) =>
                                cambiar(filtro.id, {
                                    operador: e.target.value,
                                    valor: valorInicial(e.target.value),
                                })
                            }
                            className={`${claseControl} order-3 col-span-2 sm:order-2 sm:col-span-1`}
                        >
                            {ops.map((op) => (
                                <option key={op} value={op}>
                                    {ETIQUETAS_OPERADOR[op] ?? op}
                                </option>
                            ))}
                        </select>
                        {campo &&
                            !['vacio', 'no_vacio'].includes(
                                filtro.operador,
                            ) && (
                                <div className="order-4 col-span-2 sm:col-span-3">
                                    <ValorFiltroControl
                                        fuente={fuente}
                                        campo={campo}
                                        filtro={filtro}
                                        alCambiar={(valor) =>
                                            cambiar(filtro.id, { valor })
                                        }
                                    />
                                </div>
                            )}
                    </div>
                );
            })}

            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={agregar}
                disabled={filtros.length >= maximo || filtrables.length === 0}
            >
                <Plus aria-hidden="true" />
                Agregar filtro
            </Button>
        </div>
    );
}

function ValorFiltroControl({
    fuente,
    campo,
    filtro,
    alCambiar,
}: {
    fuente: string;
    campo: CampoCatalogo;
    filtro: FiltroDefinicion;
    alCambiar: (valor: ValorFiltro) => void;
}) {
    const opciones = useOpciones(fuente, campo);
    const lista = Array.isArray(filtro.valor) ? filtro.valor : [];
    const numero = (v: unknown) =>
        typeof v === 'number'
            ? v
            : v === null || v === '' || v === undefined
              ? null
              : Number(v);

    if (campo.tipo === 'catalogo') {
        return opciones === null ? (
            <div
                className={`${claseControl} flex items-center text-muted-foreground`}
            >
                Cargando valores…
            </div>
        ) : (
            <SelectorMultiple
                aria-label={`Valores de ${campo.etiqueta}`}
                opciones={opciones}
                valores={lista}
                alCambiar={alCambiar}
                marcador="Elige uno o varios…"
            />
        );
    }

    if (campo.tipo === 'fecha') {
        if (filtro.operador === 'entre') {
            return (
                <SelectorRangoFechas
                    aria-label={`Rango de ${campo.etiqueta}`}
                    valor={
                        lista.length === 2
                            ? {
                                  desde: String(lista[0]),
                                  hasta: String(lista[1]),
                              }
                            : null
                    }
                    alCambiar={(r) => alCambiar(r ? [r.desde, r.hasta] : [])}
                />
            );
        }

        return (
            <SelectorFecha
                aria-label={campo.etiqueta}
                valor={typeof filtro.valor === 'string' ? filtro.valor : null}
                alCambiar={alCambiar}
            />
        );
    }

    if (
        campo.tipo === 'numero' ||
        campo.tipo === 'moneda' ||
        campo.tipo === 'porcentaje'
    ) {
        if (filtro.operador === 'entre') {
            return (
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <ControlNumero
                        tipo={campo.tipo}
                        etiqueta="Desde"
                        valor={numero(lista[0])}
                        alCambiar={(v) => alCambiar([v ?? '', lista[1] ?? ''])}
                    />
                    <span className="text-sm text-muted-foreground">y</span>
                    <ControlNumero
                        tipo={campo.tipo}
                        etiqueta="Hasta"
                        valor={numero(lista[1])}
                        alCambiar={(v) => alCambiar([lista[0] ?? '', v ?? ''])}
                    />
                </div>
            );
        }

        return (
            <ControlNumero
                tipo={campo.tipo}
                etiqueta={campo.etiqueta}
                valor={numero(filtro.valor)}
                alCambiar={alCambiar}
            />
        );
    }

    return (
        <input
            aria-label={`Valor de ${campo.etiqueta}`}
            value={
                Array.isArray(filtro.valor)
                    ? filtro.valor.join(', ')
                    : String(filtro.valor ?? '')
            }
            onChange={(e) =>
                alCambiar(
                    filtro.operador === 'en'
                        ? e.target.value.split(',').map((v) => v.trimStart())
                        : e.target.value,
                )
            }
            placeholder={
                filtro.operador === 'en'
                    ? 'Separa los valores con comas'
                    : 'Escribe el valor…'
            }
            maxLength={filtro.operador === 'en' ? 1500 : 150}
            className={claseControl}
        />
    );
}

function ControlNumero({
    tipo,
    valor,
    alCambiar,
    etiqueta,
}: {
    tipo: string;
    valor: number | null;
    alCambiar: (v: number | null) => void;
    etiqueta: string;
}) {
    if (tipo === 'moneda') {
        return (
            <CampoMoneda
                aria-label={etiqueta}
                valor={valor}
                alCambiar={alCambiar}
            />
        );
    }

    if (tipo === 'porcentaje') {
        return (
            <CampoPorcentaje
                aria-label={etiqueta}
                valor={valor === null ? null : valor / 100}
                alCambiar={(v) =>
                    alCambiar(v === null ? null : Math.round(v * 1000) / 10)
                }
            />
        );
    }

    return (
        <CampoCantidad
            aria-label={etiqueta}
            valor={valor}
            alCambiar={alCambiar}
        />
    );
}
