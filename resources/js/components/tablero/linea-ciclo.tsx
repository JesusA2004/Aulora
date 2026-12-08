import { motion } from 'motion/react';
import { formatoPorcentaje } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';

const mes = new Intl.DateTimeFormat('es-MX', {
    month: 'short',
    year: 'numeric',
});

function aFecha(valor: string) {
    const [a, m, d] = valor.split('-').map(Number);

    return new Date(a, m - 1, d);
}

/**
 * El ciclo escolar como una regla: meses marcados y una aguja de latón en
 * el día de hoy. Ubica cada cifra del tablero en el año escolar.
 */
export function LineaCiclo({
    ciclo,
}: {
    ciclo: {
        nombre: string;
        inicia_en: string;
        termina_en: string;
        avance: number;
    };
}) {
    const inicio = aFecha(ciclo.inicia_en);
    const fin = aFecha(ciclo.termina_en);
    const total = fin.getTime() - inicio.getTime();
    const marcas: { pos: number; etiqueta: string }[] = [];

    for (
        let d = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 1);
        d < fin;
        d = new Date(d.getFullYear(), d.getMonth() + 1, 1)
    ) {
        marcas.push({
            pos: (d.getTime() - inicio.getTime()) / total,
            etiqueta: new Intl.DateTimeFormat('es-MX', {
                month: 'narrow',
            }).format(d),
        });
    }

    return (
        <div className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                <span>{mes.format(inicio).replace('.', '')}</span>
                <span className="text-foreground">
                    <span className="cifras font-semibold">
                        {formatoPorcentaje(ciclo.avance)}
                    </span>{' '}
                    del ciclo {ciclo.nombre}
                </span>
                <span>{mes.format(fin).replace('.', '')}</span>
            </div>
            <div
                className="relative mt-2 h-6"
                role="img"
                aria-label={`Avance del ciclo escolar ${ciclo.nombre}: ${formatoPorcentaje(ciclo.avance)}`}
            >
                <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border-strong" />
                <motion.div
                    className="absolute top-1/2 left-0 h-[3px] -translate-y-1/2 rounded-full bg-primary"
                    initial={{ width: 0 }}
                    animate={{ width: `${ciclo.avance * 100}%` }}
                    transition={{ ...transicion.resorteSuave, delay: 0.1 }}
                />
                {marcas.map((m, i) => (
                    <span
                        key={i}
                        aria-hidden="true"
                        className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-border-strong"
                        style={{ left: `${m.pos * 100}%` }}
                    />
                ))}
                <motion.span
                    aria-hidden="true"
                    className="absolute top-0 h-6 w-[3px] -translate-x-1/2 rounded-full bg-brass shadow-[0_0_0_3px_var(--background)]"
                    initial={{ left: '0%' }}
                    animate={{ left: `${ciclo.avance * 100}%` }}
                    transition={{ ...transicion.resorteSuave, delay: 0.1 }}
                />
            </div>
        </div>
    );
}
