import type { LucideIcon } from 'lucide-react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { HTMLAttributes } from 'react';
import type { Appearance } from '@/hooks/use-appearance';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';

const opciones: {
    value: Appearance;
    icon: LucideIcon;
    label: string;
    detalle: string;
}[] = [
    {
        value: 'light',
        icon: Sun,
        label: 'Claro',
        detalle: 'Papel y bosque, ideal con buena luz.',
    },
    {
        value: 'dark',
        icon: Moon,
        label: 'Oscuro',
        detalle: 'Menos brillo en jornadas largas.',
    },
    {
        value: 'system',
        icon: Monitor,
        label: 'Del sistema',
        detalle: 'Sigue la configuración de tu equipo.',
    },
];

/** Selector del tema de la interfaz (se guarda en este navegador). */
export default function AppearanceToggleTab({
    className = '',
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    const { appearance, updateAppearance } = useAppearance();

    return (
        <div
            role="radiogroup"
            aria-label="Tema"
            className={cn('grid gap-2 sm:grid-cols-3', className)}
            {...props}
        >
            {opciones.map(({ value, icon: Icon, label, detalle }) => {
                const activo = appearance === value;

                return (
                    <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        onClick={() => updateAppearance(value)}
                        className={cn(
                            'flex min-h-11 items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                            activo
                                ? 'border-primary bg-secondary/50'
                                : 'border-border bg-surface hover:border-border-strong',
                        )}
                    >
                        <Icon
                            className={cn(
                                'mt-0.5 size-4 shrink-0',
                                activo
                                    ? 'text-primary'
                                    : 'text-muted-foreground',
                            )}
                            aria-hidden="true"
                        />
                        <span>
                            <span className="block text-sm font-semibold">
                                {label}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {detalle}
                            </span>
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
