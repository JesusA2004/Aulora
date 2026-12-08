import { router } from '@inertiajs/react';
import { History, LoaderCircle, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Confirmar } from '@/components/sistema/confirmar';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Vacio } from '@/components/sistema/vacio';
import type { VersionResumen } from '@/components/studio/tipos';
import { formatoFechaHora, formatoRelativo } from '@/lib/formato';
import { restaurar } from '@/routes/studio/paginas/versiones';

export function PanelHistorial({
    paginaId,
    versiones,
    abierto,
    alCambiar,
    alRestaurada,
}: {
    paginaId: number;
    versiones: VersionResumen[] | undefined;
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    /** Se llama al iniciar la restauración: el editor recarga sus bloques con la respuesta. */
    alRestaurada: () => void;
}) {
    const [confirmar, setConfirmar] = useState<VersionResumen | null>(null);
    const [procesando, setProcesando] = useState(false);

    const restaurarVersion = () => {
        if (!confirmar) {
            return;
        }

        router.post(
            restaurar.url({ pagina: paginaId, version: confirmar.id }),
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => {
                    setProcesando(true);
                    alRestaurada();
                },
                onFinish: () => setProcesando(false),
                onSuccess: () => {
                    setConfirmar(null);
                    alCambiar(false);
                },
            },
        );
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Historial"
            subtitulo="Cada publicación guarda una versión. Restaurar la lleva al borrador."
            ancho="sm"
        >
            {versiones === undefined ? (
                <div className="grid place-items-center py-10 text-muted-foreground">
                    <LoaderCircle
                        className="size-5 animate-spin"
                        aria-label="Cargando historial"
                    />
                </div>
            ) : versiones.length === 0 ? (
                <Vacio
                    icono={History}
                    titulo="Sin publicaciones todavía"
                    descripcion="Cuando publiques la página, aquí aparecerá cada versión."
                    compacto
                />
            ) : (
                <ol className="relative grid gap-0 border-l border-border pl-5">
                    {versiones.map((version, i) => (
                        <li
                            key={version.id}
                            className="group relative pb-5 last:pb-0"
                        >
                            <span
                                aria-hidden="true"
                                className={
                                    i === 0
                                        ? 'absolute top-1.5 -left-[25px] size-2.5 rounded-full bg-laton-400 ring-4 ring-surface'
                                        : 'absolute top-1.5 -left-[24px] size-2 rounded-full bg-border-strong ring-4 ring-surface'
                                }
                            />
                            <div className="flex items-start gap-3">
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium">
                                        {version.nota ?? 'Publicación'}
                                    </p>
                                    <p
                                        className="text-xs text-muted-foreground"
                                        title={
                                            version.creada_en
                                                ? formatoFechaHora(
                                                      version.creada_en,
                                                  )
                                                : undefined
                                        }
                                    >
                                        {version.creada_en
                                            ? formatoRelativo(version.creada_en)
                                            : ''}
                                        {version.autor
                                            ? `, por ${version.autor}`
                                            : ''}
                                        . {version.bloques} bloques.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setConfirmar(version)}
                                    className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                                >
                                    <RotateCcw
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Restaurar
                                </button>
                            </div>
                        </li>
                    ))}
                </ol>
            )}

            <Confirmar
                abierto={confirmar !== null}
                alCambiar={(v) => !v && setConfirmar(null)}
                titulo="Restaurar esta versión"
                descripcion="El borrador se reemplaza por esta versión. Lo que tengas sin publicar queda respaldado en el historial. El sitio no cambia hasta que publiques."
                accion="Restaurar versión"
                alConfirmar={restaurarVersion}
                procesando={procesando}
            />
        </PanelLateral>
    );
}
