import { Minus, Plus } from 'lucide-react';
import { Button, Group, Input, NumberField } from 'react-aria-components';
import { claseControl } from '@/components/sistema/campo';
import { cn } from '@/lib/utils';

type Base = {
    valor: number | null;
    alCambiar: (valor: number | null) => void;
    id?: string;
    minimo?: number;
    maximo?: number;
    deshabilitado?: boolean;
    invalido?: boolean;
    className?: string;
    marcador?: string;
    'aria-label'?: string;
    'aria-describedby'?: string;
};

function Numerico({
    valor,
    alCambiar,
    id,
    minimo,
    maximo,
    deshabilitado,
    invalido,
    className,
    marcador,
    formato,
    paso,
    conBotones,
    'aria-label': ariaLabel,
    'aria-describedby': ariaDescribedBy,
}: Base & {
    formato: Intl.NumberFormatOptions;
    paso?: number;
    conBotones?: boolean;
}) {
    return (
        <NumberField
            id={id}
            aria-label={ariaLabel}
            aria-describedby={ariaDescribedBy}
            value={valor ?? Number.NaN}
            onChange={(v) => alCambiar(Number.isNaN(v) ? null : v)}
            minValue={minimo}
            maxValue={maximo}
            step={paso}
            isDisabled={deshabilitado}
            isInvalid={invalido}
            formatOptions={formato}
            className={cn('w-full', className)}
        >
            <Group className="relative flex">
                {conBotones && (
                    <Button
                        slot="decrement"
                        className="absolute inset-y-0 left-0 grid w-8 place-items-center text-muted-foreground outline-none hover:text-foreground"
                    >
                        <Minus className="size-3.5" aria-hidden="true" />
                    </Button>
                )}
                <Input
                    // Fijo para que servidor y navegador coincidan (react-aria lo deduce del dispositivo).
                    inputMode={
                        (formato.maximumFractionDigits ?? 2) > 0 ||
                        formato.style === 'currency'
                            ? 'decimal'
                            : 'numeric'
                    }
                    placeholder={marcador}
                    className={cn(
                        claseControl,
                        'text-right tabular-nums',
                        conBotones && 'px-8 text-center',
                    )}
                />
                {conBotones && (
                    <Button
                        slot="increment"
                        className="absolute inset-y-0 right-0 grid w-8 place-items-center text-muted-foreground outline-none hover:text-foreground"
                    >
                        <Plus className="size-3.5" aria-hidden="true" />
                    </Button>
                )}
            </Group>
        </NumberField>
    );
}

/** Pesos mexicanos con separadores y dos decimales mientras se escribe. */
export function CampoMoneda(props: Base) {
    return (
        <Numerico
            {...props}
            minimo={props.minimo ?? 0}
            formato={{
                style: 'currency',
                currency: 'MXN',
                currencyDisplay: 'narrowSymbol',
                minimumFractionDigits: 2,
            }}
            marcador={props.marcador ?? '$0.00'}
        />
    );
}

/** Porcentaje: el valor es la fracción (0.25 = 25 %). */
export function CampoPorcentaje(props: Base) {
    return (
        <Numerico
            {...props}
            minimo={props.minimo ?? 0}
            maximo={props.maximo ?? 1}
            paso={0.005}
            formato={{ style: 'percent', maximumFractionDigits: 1 }}
            marcador={props.marcador ?? '0 %'}
        />
    );
}

/** Cantidades enteras con botones de más y menos. */
export function CampoCantidad(props: Base) {
    return (
        <Numerico
            {...props}
            minimo={props.minimo ?? 0}
            paso={1}
            conBotones
            formato={{ maximumFractionDigits: 0 }}
        />
    );
}

/**
 * Teléfono mexicano a 10 dígitos, mostrado como 33 1234 5678.
 */
export function CampoTelefono({
    valor,
    alCambiar,
    id,
    invalido,
    className,
    'aria-describedby': ariaDescribedBy,
}: {
    valor: string;
    alCambiar: (valor: string) => void;
    id?: string;
    invalido?: boolean;
    className?: string;
    'aria-describedby'?: string;
}) {
    const digitos = valor.replace(/\D/g, '').slice(0, 10);
    const visible = [
        digitos.slice(0, 2),
        digitos.slice(2, 6),
        digitos.slice(6, 10),
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <input
            id={id}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            aria-invalid={invalido || undefined}
            aria-describedby={ariaDescribedBy}
            value={visible}
            onChange={(e) =>
                alCambiar(e.target.value.replace(/\D/g, '').slice(0, 10))
            }
            placeholder="33 1234 5678"
            className={cn(claseControl, 'tabular-nums', className)}
        />
    );
}
