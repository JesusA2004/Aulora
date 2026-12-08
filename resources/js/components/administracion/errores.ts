import { toast } from 'sonner';

/** Muestra como aviso el primer error de validación de una acción sin formulario. */
export function avisarError(errores: Record<string, string>): void {
    const primero = Object.values(errores)[0];

    if (primero) {
        toast.error(primero);
    }
}
