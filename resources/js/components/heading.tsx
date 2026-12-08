/** Encabezado de una sección dentro de una página (p. ej. en Mi cuenta). */
export default function Heading({
    title,
    description,
    variant = 'default',
}: {
    title: string;
    description?: string;
    variant?: 'default' | 'small';
}) {
    return (
        <header className={variant === 'small' ? '' : 'mb-6'}>
            <h2
                className={
                    variant === 'small'
                        ? 'font-display text-[15px] font-bold'
                        : 'font-display text-lg font-bold tracking-tight'
                }
            >
                {title}
            </h2>
            {description && (
                <p className="mt-0.5 text-sm text-muted-foreground">
                    {description}
                </p>
            )}
        </header>
    );
}
