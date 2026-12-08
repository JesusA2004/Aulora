import { cn } from '@/lib/utils';

/**
 * Texto del aviso de privacidad: párrafos separados por línea en blanco y
 * subtítulos con «## ». Nunca se interpreta como HTML.
 */
export function TextoAviso({
    contenido,
    className,
}: {
    contenido: string;
    className?: string;
}) {
    const bloques = contenido
        .replace(/\r\n/g, '\n')
        .trim()
        .split(/\n{2,}/)
        // Un subtítulo «## » seguido de texto en la línea siguiente forma dos bloques.
        .flatMap((b) => {
            const [primera, ...resto] = b.trim().split('\n');

            return primera.startsWith('#') && resto.length > 0
                ? [primera, resto.join('\n')]
                : [b];
        });

    return (
        <div
            className={cn(
                'grid gap-3 text-[15px] leading-relaxed text-foreground/90',
                className,
            )}
        >
            {bloques.map((b, i) => {
                const limpio = b.trim();

                if (limpio.startsWith('#')) {
                    return (
                        <h3
                            key={i}
                            className="mt-2 font-display text-base font-bold text-foreground"
                        >
                            {limpio.replace(/^#+\s*/, '')}
                        </h3>
                    );
                }

                if (/^\[.*\]$/s.test(limpio)) {
                    return (
                        <p
                            key={i}
                            className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm font-medium text-warning"
                        >
                            {limpio.slice(1, -1)}
                        </p>
                    );
                }

                return (
                    <p key={i} className="whitespace-pre-line">
                        {limpio}
                    </p>
                );
            })}
        </div>
    );
}
