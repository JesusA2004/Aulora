import { usePage } from '@inertiajs/react';
import { Menu, Search } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Drawer } from 'vaul';
import { SimboloAulora } from '@/components/sistema/marca';
import { AvisoSuscripcion } from '@/components/sistema/shell/aviso-suscripcion';
import { BarraLateral } from '@/components/sistema/shell/barra-lateral';
import { PaletaComandos } from '@/components/sistema/shell/paleta-comandos';
import { useFlashToast } from '@/hooks/use-flash-toast';
import { cn } from '@/lib/utils';

function leerColapsada(): boolean {
    return (
        typeof document !== 'undefined' &&
        document.cookie.includes('sidebar_state=false')
    );
}

/**
 * Marco del sistema (institucional y plataforma): barra lateral, paleta de
 * comandos y transición breve entre vistas.
 */
export default function AppLayout({
    children,
}: {
    children: ReactNode;
    breadcrumbs?: unknown;
}) {
    const { component } = usePage();
    const [colapsada, setColapsada] = useState(leerColapsada);
    const [paleta, setPaleta] = useState(false);
    const [movil, setMovil] = useState(false);

    useFlashToast();

    const alternar = () => {
        setColapsada((v) => {
            document.cookie = `sidebar_state=${v ? 'true' : 'false'};path=/;max-age=31536000;SameSite=Lax`;

            return !v;
        });
    };

    return (
        <div className="min-h-svh bg-background">
            <a
                href="#contenido"
                className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                Saltar al contenido
            </a>

            <aside
                className={cn(
                    'fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 ease-[var(--ease-salida)] lg:block',
                    colapsada ? 'w-[68px]' : 'w-[248px]',
                )}
            >
                <BarraLateral
                    colapsada={colapsada}
                    alColapsar={alternar}
                    alAbrirPaleta={() => setPaleta(true)}
                />
            </aside>

            <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
                <Drawer.Root
                    open={movil}
                    onOpenChange={setMovil}
                    direction="left"
                >
                    <Drawer.Trigger
                        className="grid size-9 place-items-center rounded-md hover:bg-accent"
                        aria-label="Abrir menú"
                    >
                        <Menu className="size-5" aria-hidden="true" />
                    </Drawer.Trigger>
                    <Drawer.Portal>
                        <Drawer.Overlay className="fixed inset-0 z-40 bg-tinta/30" />
                        <Drawer.Content
                            className="fixed inset-y-0 left-0 z-50 w-[280px] outline-none"
                            aria-describedby={undefined}
                        >
                            <Drawer.Title className="sr-only">
                                Menú
                            </Drawer.Title>
                            <BarraLateral
                                alAbrirPaleta={() => {
                                    setMovil(false);
                                    setPaleta(true);
                                }}
                                alNavegar={() => setMovil(false)}
                            />
                        </Drawer.Content>
                    </Drawer.Portal>
                </Drawer.Root>
                <SimboloAulora className="size-7" />
                <div className="flex-1" />
                <button
                    type="button"
                    onClick={() => setPaleta(true)}
                    className="grid size-9 place-items-center rounded-md hover:bg-accent"
                    aria-label="Buscar"
                >
                    <Search className="size-5" aria-hidden="true" />
                </button>
            </header>

            <div
                className={cn(
                    'transition-[padding] duration-200 ease-[var(--ease-salida)]',
                    colapsada ? 'lg:pl-[68px]' : 'lg:pl-[248px]',
                )}
            >
                <motion.main
                    id="contenido"
                    key={component}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
                >
                    <AvisoSuscripcion />
                    {children}
                </motion.main>
            </div>

            <PaletaComandos abierta={paleta} alCambiar={setPaleta} />
        </div>
    );
}
