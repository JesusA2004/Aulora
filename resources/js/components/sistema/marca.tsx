import { cn } from '@/lib/utils';

/**
 * Símbolo de Aulora: un arco de aula que se abre como un amanecer sobre una
 * línea de horizonte. El punto de latón marca el «ahora» del ciclo escolar.
 */
export function SimboloAulora({
    className,
    tono = 'bosque',
}: {
    className?: string;
    tono?: 'bosque' | 'claro';
}) {
    const trazo =
        tono === 'claro'
            ? 'var(--marca-claro, #F7F8F5)'
            : 'var(--marca-trazo, #193F35)';
    const acento = 'var(--marca-acento, #D7A76B)';

    return (
        <svg
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className={cn('size-8', className)}
        >
            <path
                d="M6 25V17C6 11.477 10.477 7 16 7C21.523 7 26 11.477 26 17V25"
                style={{ stroke: trazo }}
                strokeWidth="3"
                strokeLinecap="round"
            />
            <path
                d="M11.5 25V18C11.5 15.515 13.515 13.5 16 13.5C18.485 13.5 20.5 15.515 20.5 18V25"
                style={{ stroke: trazo }}
                strokeOpacity="0.45"
                strokeWidth="3"
                strokeLinecap="round"
            />
            <circle cx="16" cy="3.2" r="2.2" style={{ fill: acento }} />
            <path
                d="M3 27.5H29"
                style={{ stroke: acento }}
                strokeWidth="2"
                strokeLinecap="round"
            />
        </svg>
    );
}

export function LogotipoAulora({
    className,
    tono = 'bosque',
}: {
    className?: string;
    tono?: 'bosque' | 'claro';
}) {
    return (
        <span className={cn('inline-flex items-center gap-2', className)}>
            <SimboloAulora tono={tono} className="size-7" />
            <span
                className={cn(
                    'font-display text-[1.2rem] font-extrabold tracking-[-0.03em]',
                    tono === 'claro'
                        ? 'text-[var(--marca-claro,#F7F8F5)]'
                        : 'text-[var(--marca-trazo,#193F35)]',
                )}
            >
                aulora
            </span>
        </span>
    );
}
