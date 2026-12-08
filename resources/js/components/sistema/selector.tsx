import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Key } from 'react-aria-components';
import {
    Autocomplete,
    Button,
    ComboBox,
    Dialog,
    DialogTrigger,
    Header,
    Input,
    ListBox,
    ListBoxItem,
    ListBoxSection,
    Popover,
    SearchField,
    useFilter,
} from 'react-aria-components';
import { claseControl } from '@/components/sistema/campo';
import { cn } from '@/lib/utils';

export type Opcion = {
    valor: string | number;
    etiqueta: string;
    /** Texto secundario (matrícula, grupo, correo…). */
    detalle?: string;
    /** Agrupa las opciones bajo un encabezado. */
    grupo?: string;
    deshabilitada?: boolean;
};

function agrupar(
    opciones: Opcion[],
): { grupo: string | null; opciones: Opcion[] }[] {
    const grupos = new Map<string | null, Opcion[]>();

    for (const opcion of opciones) {
        const clave = opcion.grupo ?? null;
        grupos.set(clave, [...(grupos.get(clave) ?? []), opcion]);
    }

    return [...grupos.entries()].map(([grupo, lista]) => ({
        grupo,
        opciones: lista,
    }));
}

const clasePopover =
    'min-w-(--trigger-width) overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg outline-none data-[entering]:animate-in data-[entering]:fade-in-0 data-[entering]:zoom-in-[0.98] data-[exiting]:animate-out data-[exiting]:fade-out-0';

const claseOpcion =
    'group relative flex cursor-default items-center gap-2 rounded-md py-1.5 pr-8 pl-2.5 text-sm outline-none select-none data-[disabled]:opacity-45 data-[focused]:bg-accent data-[focused]:text-accent-foreground';

function ContenidoOpcion({ opcion }: { opcion: Opcion }) {
    return (
        <>
            <span className="min-w-0 flex-1">
                <span className="block truncate">{opcion.etiqueta}</span>
                {opcion.detalle && (
                    <span className="block truncate text-xs text-muted-foreground">
                        {opcion.detalle}
                    </span>
                )}
            </span>
            <Check
                aria-hidden="true"
                className="absolute right-2 size-4 text-primary opacity-0 group-data-[selected]:opacity-100"
            />
        </>
    );
}

function Opciones({ opciones }: { opciones: Opcion[] }) {
    const grupos = agrupar(opciones);

    return grupos.map(({ grupo, opciones: lista }) => {
        const items = lista.map((opcion) => (
            <ListBoxItem
                key={String(opcion.valor)}
                id={opcion.valor}
                textValue={`${opcion.etiqueta} ${opcion.detalle ?? ''}`}
                isDisabled={opcion.deshabilitada}
                className={claseOpcion}
            >
                <ContenidoOpcion opcion={opcion} />
            </ListBoxItem>
        ));

        return grupo ? (
            <ListBoxSection
                key={grupo}
                className="[&:not(:first-child)]:mt-1 [&:not(:first-child)]:border-t [&:not(:first-child)]:pt-1"
            >
                <Header className="px-2.5 pt-1.5 pb-1 text-2xs font-semibold text-muted-foreground">
                    {grupo}
                </Header>
                {items}
            </ListBoxSection>
        ) : (
            items
        );
    });
}

/**
 * Selector con búsqueda (una opción). Filtra por etiqueta y detalle, agrupa
 * por `grupo` y se maneja completo con teclado.
 */
export function Selector({
    opciones,
    valor,
    alCambiar,
    marcador = 'Selecciona…',
    id,
    deshabilitado,
    invalido,
    className,
    'aria-label': ariaLabel,
    'aria-describedby': ariaDescribedBy,
    vacioTexto = 'Sin coincidencias',
}: {
    opciones: Opcion[];
    valor: string | number | null;
    alCambiar: (valor: string | number | null) => void;
    marcador?: string;
    id?: string;
    deshabilitado?: boolean;
    invalido?: boolean;
    className?: string;
    'aria-label'?: string;
    'aria-describedby'?: string;
    vacioTexto?: string;
}) {
    const { contains } = useFilter({ sensitivity: 'base' });

    return (
        <ComboBox
            id={id}
            aria-label={ariaLabel}
            aria-describedby={ariaDescribedBy}
            selectedKey={valor ?? null}
            onSelectionChange={(clave: Key | null) =>
                alCambiar(clave as string | number | null)
            }
            defaultFilter={contains}
            isDisabled={deshabilitado}
            isInvalid={invalido}
            menuTrigger="focus"
            className={cn('group relative w-full', className)}
        >
            <div className="relative">
                <Input
                    placeholder={marcador}
                    className={cn(claseControl, 'pr-9')}
                />
                <Button className="absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-md text-muted-foreground outline-none hover:text-foreground">
                    <ChevronsUpDown className="size-4" aria-hidden="true" />
                </Button>
            </div>
            <Popover
                offset={6}
                className={cn(clasePopover, 'w-(--trigger-width)')}
            >
                <ListBox
                    className="scroll-fino max-h-72 overflow-auto p-1 outline-none"
                    renderEmptyState={() => (
                        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                            {vacioTexto}
                        </p>
                    )}
                >
                    <Opciones opciones={opciones} />
                </ListBox>
            </Popover>
        </ComboBox>
    );
}

/**
 * Selección múltiple con búsqueda: el disparador muestra lo elegido como
 * etiquetas removibles y el panel combina buscador y lista.
 */
export function SelectorMultiple({
    opciones,
    valores,
    alCambiar,
    marcador = 'Selecciona…',
    id,
    deshabilitado,
    className,
    maximoVisibles = 3,
    'aria-label': ariaLabel,
}: {
    opciones: Opcion[];
    valores: (string | number)[];
    alCambiar: (valores: (string | number)[]) => void;
    marcador?: string;
    id?: string;
    deshabilitado?: boolean;
    className?: string;
    maximoVisibles?: number;
    'aria-label'?: string;
}) {
    const { contains } = useFilter({ sensitivity: 'base' });
    const [abierto, setAbierto] = useState(false);
    const elegidas = useMemo(
        () => opciones.filter((o) => valores.includes(o.valor)),
        [opciones, valores],
    );
    const quitar = (valor: string | number) =>
        alCambiar(valores.filter((v) => v !== valor));

    return (
        <DialogTrigger isOpen={abierto} onOpenChange={setAbierto}>
            <Button
                id={id}
                aria-label={ariaLabel}
                isDisabled={deshabilitado}
                className={cn(
                    claseControl,
                    'flex h-auto min-h-9 items-center gap-1.5 py-1 pr-9 text-left data-[pressed]:border-ring',
                    className,
                )}
            >
                {elegidas.length === 0 && (
                    <span className="text-muted-foreground/70">{marcador}</span>
                )}
                <span className="flex flex-wrap gap-1">
                    {elegidas.slice(0, maximoVisibles).map((o) => (
                        <span
                            key={String(o.valor)}
                            className="inline-flex h-6 items-center gap-1 rounded-md bg-secondary pr-1 pl-2 text-xs font-medium text-secondary-foreground"
                        >
                            {o.etiqueta}
                            <span
                                role="button"
                                tabIndex={-1}
                                aria-label={`Quitar ${o.etiqueta}`}
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    quitar(o.valor);
                                }}
                                className="grid size-4 place-items-center rounded-sm hover:bg-primary/10"
                            >
                                <X className="size-3" aria-hidden="true" />
                            </span>
                        </span>
                    ))}
                    {elegidas.length > maximoVisibles && (
                        <span className="inline-flex h-6 items-center rounded-md bg-muted px-2 text-xs text-muted-foreground">
                            +{elegidas.length - maximoVisibles}
                        </span>
                    )}
                </span>
                <ChevronsUpDown
                    className="absolute right-3 size-4 text-muted-foreground"
                    aria-hidden="true"
                />
            </Button>
            <Popover
                offset={6}
                placement="bottom start"
                className={cn(clasePopover, 'w-(--trigger-width) min-w-64')}
            >
                <Dialog
                    aria-label={ariaLabel ?? marcador}
                    className="outline-none"
                >
                    <Autocomplete filter={contains}>
                        <SearchField
                            aria-label="Buscar"
                            autoFocus
                            className="relative border-b border-border"
                        >
                            <Search
                                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <Input
                                placeholder="Buscar…"
                                className="h-10 w-full bg-transparent pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:hidden"
                            />
                        </SearchField>
                        <ListBox
                            aria-label={ariaLabel ?? marcador}
                            selectionMode="multiple"
                            selectedKeys={valores}
                            onSelectionChange={(claves) =>
                                alCambiar(
                                    claves === 'all'
                                        ? opciones.map((o) => o.valor)
                                        : ([...claves] as (string | number)[]),
                                )
                            }
                            className="scroll-fino max-h-72 overflow-auto p-1 outline-none"
                            renderEmptyState={() => (
                                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                                    Sin coincidencias
                                </p>
                            )}
                        >
                            <Opciones opciones={opciones} />
                        </ListBox>
                    </Autocomplete>
                    {valores.length > 0 && (
                        <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
                            <span>
                                {valores.length}{' '}
                                {valores.length === 1
                                    ? 'seleccionado'
                                    : 'seleccionados'}
                            </span>
                            <button
                                type="button"
                                onClick={() => alCambiar([])}
                                className="font-medium text-foreground hover:underline"
                            >
                                Limpiar
                            </button>
                        </div>
                    )}
                </Dialog>
            </Popover>
        </DialogTrigger>
    );
}
