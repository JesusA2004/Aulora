import { Check, Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useClipboard } from '@/hooks/use-clipboard';
import { formatoFecha } from '@/lib/formato';
import type { EnlaceFirma } from './tipos';

/**
 * Enlace de firma recién generado: copiar o compartir por WhatsApp. El token
 * solo existe en esta respuesta; si se pierde, se genera otro.
 */
export function DialogoEnlace({
    enlace,
    alCerrar,
}: {
    enlace: EnlaceFirma | null;
    alCerrar: () => void;
}) {
    return (
        <Dialog open={enlace !== null} onOpenChange={(v) => !v && alCerrar()}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Enlace de firma listo</DialogTitle>
                    <DialogDescription>
                        {enlace?.tutor ? `Envíaselo a ${enlace.tutor}. ` : ''}
                        Sirve una sola vez y vence el{' '}
                        {formatoFecha(enlace?.expira_en)}. Por seguridad no se
                        vuelve a mostrar: si se pierde, genera otro.
                    </DialogDescription>
                </DialogHeader>
                {enlace && <AccionesEnlace enlace={enlace} />}
            </DialogContent>
        </Dialog>
    );
}

export function AccionesEnlace({
    enlace,
    compacto = false,
}: {
    enlace: EnlaceFirma;
    compacto?: boolean;
}) {
    const [, copiar] = useClipboard();
    const [copiado, setCopiado] = useState(false);

    const alCopiar = async () => {
        if (await copiar(enlace.url)) {
            setCopiado(true);
            window.setTimeout(() => setCopiado(false), 1800);
        }
    };

    return (
        <div className="grid gap-3">
            {!compacto && (
                <div className="rounded-lg border border-border bg-muted/60 px-3 py-2">
                    <p
                        className="truncate font-mono text-xs text-foreground"
                        title={enlace.url}
                    >
                        {enlace.url}
                    </p>
                </div>
            )}
            <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-10" onClick={alCopiar}>
                    {copiado ? (
                        <Check aria-hidden="true" />
                    ) : (
                        <Copy aria-hidden="true" />
                    )}
                    {copiado ? 'Copiado' : 'Copiar enlace'}
                </Button>
                <Button
                    className="h-10 bg-success text-white hover:bg-success/90"
                    asChild
                >
                    <a
                        href={enlace.whatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <MessageCircle aria-hidden="true" />
                        WhatsApp
                    </a>
                </Button>
            </div>
        </div>
    );
}
