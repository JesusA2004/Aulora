import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

/**
 * Confirmación accesible para acciones con consecuencias. El botón dice
 * exactamente lo que pasa («Cancelar pago», no «Aceptar»).
 */
export function Confirmar({
    abierto,
    alCambiar,
    titulo,
    descripcion,
    accion,
    alConfirmar,
    procesando = false,
    peligro = false,
    children,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    titulo: string;
    descripcion?: ReactNode;
    /** Texto del botón de confirmación. */
    accion: string;
    alConfirmar: () => void;
    procesando?: boolean;
    peligro?: boolean;
    /** Campos adicionales (p. ej. motivo de cancelación). */
    children?: ReactNode;
}) {
    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{titulo}</DialogTitle>
                    {descripcion && (
                        <DialogDescription>{descripcion}</DialogDescription>
                    )}
                </DialogHeader>
                {children}
                <DialogFooter>
                    <Button
                        variant="ghost"
                        onClick={() => alCambiar(false)}
                        disabled={procesando}
                    >
                        Volver
                    </Button>
                    <Button
                        variant={peligro ? 'destructive' : 'default'}
                        onClick={alConfirmar}
                        disabled={procesando}
                    >
                        {procesando && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {accion}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
