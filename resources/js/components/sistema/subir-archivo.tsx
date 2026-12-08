import { FileUp, FileText, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Carga de documentos: arrastrar y soltar o elegir. Valida tipo y tamaño
 * en el navegador (el backend valida de nuevo).
 */
export function SubirArchivo({
    archivo,
    alCambiar,
    aceptar = '.pdf,.jpg,.jpeg,.png',
    maximoMb = 10,
    descripcion = 'PDF, JPG o PNG',
    vistaPrevia,
    id,
    invalido,
}: {
    archivo: File | null;
    alCambiar: (archivo: File | null) => void;
    aceptar?: string;
    maximoMb?: number;
    descripcion?: string;
    /** URL de una imagen ya guardada (logotipo actual, por ejemplo). */
    vistaPrevia?: string | null;
    id?: string;
    invalido?: boolean;
}) {
    const entrada = useRef<HTMLInputElement>(null);
    const [arrastrando, setArrastrando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const tomar = (lista: FileList | null) => {
        const elegido = lista?.[0];

        if (!elegido) {
            return;
        }

        if (elegido.size > maximoMb * 1024 * 1024) {
            setError(`El archivo pesa más de ${maximoMb} MB.`);

            return;
        }

        setError(null);
        alCambiar(elegido);
    };

    const previa =
        archivo && archivo.type.startsWith('image/')
            ? URL.createObjectURL(archivo)
            : vistaPrevia;

    return (
        <div>
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    setArrastrando(true);
                }}
                onDragLeave={() => setArrastrando(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setArrastrando(false);
                    tomar(e.dataTransfer.files);
                }}
                className={cn(
                    'flex items-center gap-4 rounded-lg border border-dashed p-4 transition-colors',
                    arrastrando
                        ? 'border-ring bg-accent'
                        : 'border-border-strong bg-surface',
                    invalido && 'border-danger',
                )}
            >
                {previa ? (
                    <img
                        src={previa}
                        alt=""
                        className="size-14 shrink-0 rounded-md border border-border object-contain p-1"
                    />
                ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                        {archivo ? (
                            <FileText className="size-6" aria-hidden="true" />
                        ) : (
                            <FileUp className="size-6" aria-hidden="true" />
                        )}
                    </span>
                )}
                <div className="min-w-0 flex-1 text-sm">
                    {archivo ? (
                        <p className="truncate font-medium">{archivo.name}</p>
                    ) : (
                        <p>
                            <button
                                type="button"
                                onClick={() => entrada.current?.click()}
                                className="font-medium text-primary underline-offset-4 hover:underline"
                            >
                                Elige un archivo
                            </button>{' '}
                            o arrástralo aquí
                        </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                        {descripcion} · hasta {maximoMb} MB
                    </p>
                </div>
                {archivo && (
                    <button
                        type="button"
                        onClick={() => alCambiar(null)}
                        aria-label="Quitar archivo"
                        className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                        <X className="size-4" aria-hidden="true" />
                    </button>
                )}
                <input
                    id={id}
                    ref={entrada}
                    type="file"
                    accept={aceptar}
                    className="sr-only"
                    onChange={(e) => tomar(e.target.files)}
                />
            </div>
            {error && (
                <p className="mt-1.5 text-xs font-medium text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}
