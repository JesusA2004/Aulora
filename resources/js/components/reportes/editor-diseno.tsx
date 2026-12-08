import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import type { Opcion } from '@/components/sistema/selector';
import { Selector } from '@/components/sistema/selector';
import { cn } from '@/lib/utils';
import type { CampoCatalogo, ColorReporte, Diseno, TipoGrafica } from './tipos';

export function Segmentado<T extends string>({
    etiqueta,
    opciones,
    valor,
    alCambiar,
}: {
    etiqueta: string;
    opciones: { valor: T; etiqueta: ReactNode }[];
    valor: T;
    alCambiar: (valor: T) => void;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={etiqueta}
            className="inline-flex w-full rounded-md border border-input bg-surface p-0.5"
        >
            {opciones.map((opcion) => (
                <button
                    key={opcion.valor}
                    type="button"
                    role="radio"
                    aria-checked={valor === opcion.valor}
                    onClick={() => alCambiar(opcion.valor)}
                    className={cn(
                        'flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-[5px] px-2 text-[13px] text-muted-foreground transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25',
                        valor === opcion.valor &&
                            'bg-primary text-primary-foreground shadow-xs',
                    )}
                >
                    {opcion.etiqueta}
                </button>
            ))}
        </div>
    );
}

function Hoja({ horizontal }: { horizontal: boolean }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'inline-block rounded-[2px] border-[1.5px] border-current',
                horizontal ? 'h-2.5 w-3.5' : 'h-3.5 w-2.5',
            )}
        />
    );
}

/**
 * Diseño del PDF: textos, página, color de acento, densidad, encabezado y
 * gráfica (conteo o suma de un campo numérico).
 */
export function EditorDiseno({
    diseno,
    campos,
    colores,
    alCambiar,
}: {
    diseno: Diseno;
    campos: CampoCatalogo[];
    colores: ColorReporte[];
    alCambiar: (diseno: Diseno) => void;
}) {
    const poner = <K extends keyof Diseno>(clave: K, valor: Diseno[K]) =>
        alCambiar({ ...diseno, [clave]: valor });
    const categorias: Opcion[] = campos
        .filter((c) => ['catalogo', 'texto', 'mes', 'fecha'].includes(c.tipo))
        .map((c) => ({ valor: c.clave, etiqueta: c.etiqueta, grupo: c.grupo }));
    const valores: Opcion[] = [
        { valor: 'conteo', etiqueta: 'Número de registros' },
        ...campos
            .filter((c) => c.tipo === 'numero' || c.tipo === 'moneda')
            .map((c) => ({
                valor: c.clave,
                etiqueta: `Suma de ${c.etiqueta.toLocaleLowerCase('es-MX')}`,
            })),
    ];
    const ponerGrafica = (cambios: Partial<Diseno['grafica']>) => {
        const grafica = { ...diseno.grafica, ...cambios };

        if (grafica.tipo !== 'ninguna' && !grafica.campo && categorias[0]) {
            grafica.campo = String(
                categorias.find((c) => String(c.valor).includes('mes'))
                    ?.valor ?? categorias[0].valor,
            );
        }

        poner('grafica', grafica);
    };

    return (
        <div className="space-y-4">
            <Campo etiqueta="Título">
                {(props) => (
                    <input
                        {...props}
                        value={diseno.titulo}
                        onChange={(e) => poner('titulo', e.target.value)}
                        maxLength={120}
                        placeholder="Reporte de…"
                        className={claseControl}
                    />
                )}
            </Campo>
            <Campo
                etiqueta="Subtítulo"
                ayuda="Aparece bajo el título: periodo, ciclo o para quién es el reporte."
            >
                {(props) => (
                    <input
                        {...props}
                        value={diseno.subtitulo}
                        onChange={(e) => poner('subtitulo', e.target.value)}
                        maxLength={200}
                        className={claseControl}
                    />
                )}
            </Campo>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                    <p className="text-sm font-medium">Orientación</p>
                    <Segmentado
                        etiqueta="Orientación"
                        valor={diseno.orientacion}
                        alCambiar={(v) => poner('orientacion', v)}
                        opciones={[
                            {
                                valor: 'horizontal',
                                etiqueta: (
                                    <>
                                        <Hoja horizontal /> Horizontal
                                    </>
                                ),
                            },
                            {
                                valor: 'vertical',
                                etiqueta: (
                                    <>
                                        <Hoja horizontal={false} /> Vertical
                                    </>
                                ),
                            },
                        ]}
                    />
                </div>
                <div className="space-y-1.5">
                    <p className="text-sm font-medium">Tamaño</p>
                    <Segmentado
                        etiqueta="Tamaño de página"
                        valor={diseno.tamano}
                        alCambiar={(v) => poner('tamano', v)}
                        opciones={[
                            { valor: 'carta', etiqueta: 'Carta' },
                            { valor: 'a4', etiqueta: 'A4' },
                            { valor: 'oficio', etiqueta: 'Oficio' },
                        ]}
                    />
                </div>
            </div>

            <div className="space-y-1.5">
                <p className="text-sm font-medium" id="reporte-color">
                    Color de acento
                </p>
                <div
                    role="radiogroup"
                    aria-labelledby="reporte-color"
                    className="flex flex-wrap gap-2"
                >
                    {colores.map((color) => (
                        <button
                            key={color.clave}
                            type="button"
                            role="radio"
                            aria-checked={diseno.color === color.clave}
                            aria-label={color.etiqueta}
                            title={color.etiqueta}
                            onClick={() => poner('color', color.clave)}
                            style={{
                                backgroundColor: color.hex,
                                color: color.texto,
                            }}
                            className={cn(
                                'grid size-9 place-items-center rounded-full ring-offset-2 ring-offset-background transition-shadow outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
                                diseno.color === color.clave &&
                                    'ring-2 ring-foreground/70',
                            )}
                        >
                            {diseno.color === color.clave && (
                                <Check className="size-4" aria-hidden="true" />
                            )}
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-1.5">
                <p className="text-sm font-medium">Densidad de la tabla</p>
                <Segmentado
                    etiqueta="Densidad"
                    valor={diseno.densidad}
                    alCambiar={(v) => poner('densidad', v)}
                    opciones={[
                        { valor: 'compacta', etiqueta: 'Compacta' },
                        { valor: 'normal', etiqueta: 'Normal' },
                        { valor: 'amplia', etiqueta: 'Amplia' },
                    ]}
                />
            </div>

            <div className="space-y-2.5">
                <Interruptor
                    etiqueta="Encabezado con logotipo"
                    detalle="Nombre, logotipo y datos fiscales de la institución."
                    valor={diseno.encabezado}
                    alCambiar={(v) => poner('encabezado', v)}
                />
                <Interruptor
                    etiqueta="Mostrar filtros aplicados"
                    detalle="Quien lea el PDF sabrá qué incluye."
                    valor={diseno.mostrar_filtros}
                    alCambiar={(v) => poner('mostrar_filtros', v)}
                />
            </div>

            <div className="space-y-2 border-t border-border pt-4">
                <p className="text-sm font-medium">Gráfica</p>
                <Segmentado<TipoGrafica>
                    etiqueta="Tipo de gráfica"
                    valor={diseno.grafica.tipo}
                    alCambiar={(tipo) => ponerGrafica({ tipo })}
                    opciones={[
                        { valor: 'ninguna', etiqueta: 'Ninguna' },
                        { valor: 'barras', etiqueta: 'Barras' },
                        { valor: 'pastel', etiqueta: 'Dona' },
                        { valor: 'lineas', etiqueta: 'Líneas' },
                    ]}
                />
                {diseno.grafica.tipo !== 'ninguna' && (
                    <div className="grid gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                            <label
                                className="text-xs text-muted-foreground"
                                htmlFor="grafica-campo"
                            >
                                Por
                            </label>
                            <Selector
                                id="grafica-campo"
                                opciones={categorias}
                                valor={diseno.grafica.campo || null}
                                alCambiar={(v) =>
                                    ponerGrafica({ campo: v ? String(v) : '' })
                                }
                            />
                        </div>
                        <div className="space-y-1">
                            <label
                                className="text-xs text-muted-foreground"
                                htmlFor="grafica-valor"
                            >
                                Medir
                            </label>
                            <Selector
                                id="grafica-valor"
                                opciones={valores}
                                valor={diseno.grafica.valor}
                                alCambiar={(v) =>
                                    ponerGrafica({
                                        valor: v ? String(v) : 'conteo',
                                    })
                                }
                            />
                        </div>
                    </div>
                )}
                {diseno.grafica.tipo === 'pastel' && (
                    <p className="text-xs text-muted-foreground">
                        La dona muestra hasta seis categorías; el resto se suma
                        en «Otros».
                    </p>
                )}
            </div>
        </div>
    );
}

function Interruptor({
    etiqueta,
    detalle,
    valor,
    alCambiar,
}: {
    etiqueta: string;
    detalle: string;
    valor: boolean;
    alCambiar: (v: boolean) => void;
}) {
    return (
        <label className="flex cursor-pointer items-start gap-3">
            <input
                type="checkbox"
                checked={valor}
                onChange={(e) => alCambiar(e.target.checked)}
                className="mt-0.5 size-4 accent-primary"
            />
            <span>
                <span className="block text-sm font-medium">{etiqueta}</span>
                <span className="block text-xs text-muted-foreground">
                    {detalle}
                </span>
            </span>
        </label>
    );
}
