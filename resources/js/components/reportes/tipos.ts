/** Tipos de los reportes configurables (espejo de MotorReportes / CatalogoReportes). */

export type TipoCampo =
    | 'texto'
    | 'numero'
    | 'moneda'
    | 'porcentaje'
    | 'fecha'
    | 'mes'
    | 'catalogo';

export type CampoCatalogo = {
    clave: string;
    etiqueta: string;
    grupo: string;
    tipo: TipoCampo;
    restringido: boolean;
    filtrable: boolean;
};

export type FuenteCatalogo = {
    clave: string;
    etiqueta: string;
    descripcion: string;
    icono: string;
    campos: CampoCatalogo[];
};

export type ColumnaDefinicion = { campo: string; etiqueta: string };

export type ValorFiltro = string | number | null | (string | number)[];

export type FiltroDefinicion = {
    id: string;
    campo: string;
    operador: string;
    valor: ValorFiltro;
};

export type OrdenDefinicion = {
    id: string;
    campo: string;
    direccion: 'asc' | 'desc';
};

export type TipoGrafica = 'ninguna' | 'barras' | 'pastel' | 'lineas';

export type Diseno = {
    titulo: string;
    subtitulo: string;
    orientacion: 'horizontal' | 'vertical';
    tamano: 'carta' | 'a4' | 'oficio';
    color: string;
    densidad: 'compacta' | 'normal' | 'amplia';
    encabezado: boolean;
    mostrar_filtros: boolean;
    grafica: { tipo: TipoGrafica; campo: string; valor: string };
};

export type Definicion = {
    fuente: string;
    columnas: ColumnaDefinicion[];
    filtros: FiltroDefinicion[];
    orden: OrdenDefinicion[];
    agrupar: string | null;
    totales: boolean;
    diseno: Diseno;
};

export type ColorReporte = {
    clave: string;
    etiqueta: string;
    hex: string;
    texto: string;
};

export type PuntoGrafica = { etiqueta: string; valor: number };

export type GraficaResultado = {
    tipo: Exclude<TipoGrafica, 'ninguna'>;
    titulo: string;
    serie: string;
    moneda: boolean;
    puntos: PuntoGrafica[];
};

export type ResultadoVistaPrevia = {
    titulo: string;
    columnas: {
        clave: string;
        etiqueta: string;
        tipo: TipoCampo;
        agregado?: 'suma' | 'promedio' | null;
    }[];
    filas: string[][];
    total: number;
    limite: number;
    totales: (string | null)[] | null;
    grupos:
        | { etiqueta: string; conteo: number; subtotales: (string | null)[] }[]
        | null;
    agrupado_por: string | null;
    grafica: GraficaResultado | null;
    avisos: string[];
    filtros_texto: string[];
};

export type ReporteGuardadoResumen = {
    id: number;
    nombre: string;
    fuente: string;
    fuente_etiqueta: string | null;
    compartido: boolean;
    autor: string | null;
    columnas: number;
    actualizado: string | null;
};

export type PredefinidoResumen = {
    clave: string;
    nombre: string;
    descripcion: string;
    icono: string;
    fuente_etiqueta: string;
    grafica: TipoGrafica;
};

export const ETIQUETAS_OPERADOR: Record<string, string> = {
    contiene: 'contiene',
    es: 'es igual a',
    no_es: 'no es',
    en: 'es alguno de',
    no_en: 'no es ninguno de',
    vacio: 'está vacío',
    no_vacio: 'tiene dato',
    igual: 'igual a',
    mayor: 'mayor que',
    menor: 'menor que',
    entre: 'entre',
    desde: 'desde',
    hasta: 'hasta',
};

export const ETIQUETAS_TIPO: Record<TipoCampo, string> = {
    texto: 'Texto',
    numero: 'Número',
    moneda: 'Dinero',
    porcentaje: 'Porcentaje',
    fecha: 'Fecha',
    mes: 'Mes',
    catalogo: 'Lista',
};

export const esNumerico = (tipo: TipoCampo) =>
    tipo === 'numero' || tipo === 'moneda' || tipo === 'porcentaje';

let contador = 0;

export const nuevoId = () =>
    `r${Date.now().toString(36)}${(contador++).toString(36)}`;

/** Lo que viaja al servidor: sin ids de interfaz. */
export function paraServidor(definicion: Definicion) {
    return {
        ...definicion,
        filtros: definicion.filtros.map(({ campo, operador, valor }) => ({
            campo,
            operador,
            valor,
        })),
        orden: definicion.orden.map(({ campo, direccion }) => ({
            campo,
            direccion,
        })),
    };
}

/** Definición guardada (sin ids) → estado del editor. */
export function desdeServidor(
    datos: Partial<Definicion> & Record<string, unknown>,
    diseno: Diseno,
): Definicion {
    const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

    return {
        fuente: String(datos.fuente ?? ''),
        columnas: lista<ColumnaDefinicion | string>(datos.columnas).map((c) =>
            typeof c === 'string'
                ? { campo: c, etiqueta: '' }
                : { campo: c.campo, etiqueta: c.etiqueta ?? '' },
        ),
        filtros: lista<Omit<FiltroDefinicion, 'id'>>(datos.filtros).map(
            (f) => ({ ...f, id: nuevoId() }),
        ),
        orden: lista<Omit<OrdenDefinicion, 'id'>>(datos.orden).map((o) => ({
            ...o,
            id: nuevoId(),
        })),
        agrupar:
            typeof datos.agrupar === 'string' && datos.agrupar !== ''
                ? datos.agrupar
                : null,
        totales: Boolean(datos.totales),
        diseno: {
            ...diseno,
            ...(datos.diseno as Partial<Diseno> | undefined),
            grafica: {
                ...diseno.grafica,
                ...(datos.diseno as Diseno | undefined)?.grafica,
            },
        },
    };
}
