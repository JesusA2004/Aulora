import { usePage } from '@inertiajs/react';
import { Check, Copy, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useClipboard } from '@/hooks/use-clipboard';

type Credenciales = { nombre: string; correo: string; contrasena: string };

/**
 * Muestra UNA sola vez la contraseña temporal que el backend envía como
 * dato flash (`credenciales`). Al cerrar se pierde: no se guarda en claro.
 */
export function CredencialesUnaVez() {
    const [datos, setDatos] = useState<Credenciales | null>(null);
    const [copiado, copiar] = useClipboard();

    const { flash } = usePage();

    useEffect(() => {
        const credenciales = (
            flash as { credenciales?: Credenciales } | undefined
        )?.credenciales;

        if (credenciales) {
            setDatos(credenciales);
        }
    }, [flash]);

    const texto = datos
        ? `Aulora\nUsuario: ${datos.correo}\nContraseña temporal: ${datos.contrasena}\nCámbiala al entrar en Mi cuenta › Seguridad.`
        : '';

    return (
        <Dialog
            open={datos !== null}
            onOpenChange={(v) => !v && setDatos(null)}
        >
            <DialogContent
                className="sm:max-w-md"
                onInteractOutside={(e) => e.preventDefault()}
            >
                <DialogHeader>
                    <DialogTitle>
                        Contraseña temporal de {datos?.nombre}
                    </DialogTitle>
                    <DialogDescription>
                        Cópiala y compártela por un medio seguro. Al cerrar esta
                        ventana no se volverá a mostrar.
                    </DialogDescription>
                </DialogHeader>
                {datos && (
                    <div className="space-y-3 rounded-lg border border-dashed border-border-strong bg-background p-4">
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Usuario
                            </p>
                            <p className="text-sm font-medium break-all">
                                {datos.correo}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Contraseña temporal
                            </p>
                            <p className="flex items-center gap-2 font-mono text-lg font-semibold tracking-wider">
                                <KeyRound
                                    className="size-4 text-brass"
                                    aria-hidden="true"
                                />
                                {datos.contrasena}
                            </p>
                        </div>
                    </div>
                )}
                <DialogFooter>
                    <Button variant="outline" onClick={() => copiar(texto)}>
                        {copiado === texto ? (
                            <Check aria-hidden="true" />
                        ) : (
                            <Copy aria-hidden="true" />
                        )}
                        {copiado === texto
                            ? 'Copiado'
                            : 'Copiar datos de acceso'}
                    </Button>
                    <Button onClick={() => setDatos(null)}>Ya la guardé</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
