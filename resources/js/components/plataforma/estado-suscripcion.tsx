import { Estado } from '@/components/sistema/estado';
import type { TonoEstado } from '@/components/sistema/estado';
import { formatoFecha } from '@/lib/formato';

export type ResumenSuscripcion = {
    estado: 'al_corriente' | 'por_vencer' | 'vencida' | 'sin_pagos';
    etiqueta: string;
    vigente_hasta: string | null;
    dias: number | null;
};

export const tonoSuscripcion: Record<ResumenSuscripcion['estado'], TonoEstado> =
    {
        al_corriente: 'exito',
        por_vencer: 'aviso',
        vencida: 'peligro',
        sin_pagos: 'neutro',
    };

/** «vence en 3 d», «vence hoy», «venció hace 4 d». */
export function textoDias(dias: number | null): string | null {
    if (dias === null) {
        return null;
    }

    if (dias < 0) {
        return `venció hace ${Math.abs(dias)} d`;
    }

    if (dias === 0) {
        return 'vence hoy';
    }

    return `vence en ${dias} d`;
}

/** Píldora del estado de la suscripción con la fecha de vigencia debajo. */
export function EstadoSuscripcion({
    suscripcion,
    conFecha = true,
}: {
    suscripcion: ResumenSuscripcion;
    conFecha?: boolean;
}) {
    return (
        <span className="flex flex-col items-start gap-0.5">
            <Estado tono={tonoSuscripcion[suscripcion.estado]}>
                {suscripcion.etiqueta}
            </Estado>
            {conFecha && suscripcion.vigente_hasta && (
                <span className="text-xs whitespace-nowrap text-muted-foreground">
                    {suscripcion.estado === 'al_corriente'
                        ? `hasta ${formatoFecha(suscripcion.vigente_hasta)}`
                        : textoDias(suscripcion.dias)}
                </span>
            )}
        </span>
    );
}
