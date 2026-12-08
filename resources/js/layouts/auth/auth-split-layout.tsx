import { Link } from '@inertiajs/react';
import { motion } from 'motion/react';
import { BotonInstalarApp } from '@/components/boton-instalar-app';
import { LogotipoAulora } from '@/components/sistema/marca';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

/** El símbolo de Aulora dibujándose: arco, arco interior, sol y horizonte. */
function SimboloAnimado() {
    const trazo = { pathLength: 0 };

    return (
        <svg
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="w-[min(340px,70%)]"
        >
            <motion.path
                d="M6 25V17C6 11.477 10.477 7 16 7C21.523 7 26 11.477 26 17V25"
                stroke="#F7F8F5"
                strokeWidth="1.6"
                strokeLinecap="round"
                initial={trazo}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }}
            />
            <motion.path
                d="M11.5 25V18C11.5 15.515 13.515 13.5 16 13.5C18.485 13.5 20.5 15.515 20.5 18V25"
                stroke="#F7F8F5"
                strokeOpacity="0.4"
                strokeWidth="1.6"
                strokeLinecap="round"
                initial={trazo}
                animate={{ pathLength: 1 }}
                transition={{
                    duration: 1.2,
                    delay: 0.35,
                    ease: [0.65, 0, 0.35, 1],
                }}
            />
            <motion.path
                d="M3 27.5H29"
                stroke="#D7A76B"
                strokeWidth="1.1"
                strokeLinecap="round"
                initial={trazo}
                animate={{ pathLength: 1 }}
                transition={{
                    duration: 0.9,
                    delay: 0.2,
                    ease: [0.22, 1, 0.36, 1],
                }}
            />
            <motion.circle
                cx="16"
                cy="3.2"
                r="1.6"
                fill="#D7A76B"
                initial={{ opacity: 0, cy: 7 }}
                animate={{ opacity: 1, cy: 3.2 }}
                transition={{
                    duration: 0.8,
                    delay: 1.1,
                    ease: [0.22, 1, 0.36, 1],
                }}
            />
        </svg>
    );
}

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <aside className="relative hidden flex-col justify-between overflow-hidden bg-bosque-800 p-10 text-papel lg:flex xl:p-14">
                <Link
                    href={home()}
                    className="self-start rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-laton-400"
                    aria-label="Aulora, ir al sitio"
                >
                    <LogotipoAulora tono="claro" />
                </Link>
                <div className="flex flex-1 items-center justify-center py-10">
                    <SimboloAnimado />
                </div>
                <div className="max-w-md">
                    <p className="font-display text-[1.9rem] leading-[1.12] font-bold tracking-[-0.03em] text-balance">
                        Alumnos, cobranza y expedientes de tu colegio en un solo
                        lugar.
                    </p>
                    <p className="mt-4 text-sm text-[#d5e3da]/75">
                        Gestión escolar para colegios en México.
                    </p>
                </div>
            </aside>

            <div className="flex min-h-svh flex-col px-5 py-6 sm:px-10">
                <div className="flex items-center justify-between gap-4">
                    <Link
                        href={home()}
                        className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:hidden"
                        aria-label="Aulora, ir al sitio"
                    >
                        <LogotipoAulora className="dark:hidden" />
                        <LogotipoAulora
                            tono="claro"
                            className="hidden dark:inline-flex"
                        />
                    </Link>
                    <Link
                        href={home()}
                        className="ml-auto rounded-md px-2 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                        Ir al sitio de Aulora
                    </Link>
                </div>

                <main className="flex flex-1 items-center justify-center py-10">
                    <div className="w-full max-w-[400px]">
                        <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                                duration: 0.3,
                                ease: [0.22, 1, 0.36, 1],
                            }}
                        >
                            <h1 className="font-display text-[1.75rem] leading-tight font-extrabold tracking-[-0.03em] text-foreground">
                                {title}
                            </h1>
                            {description && (
                                <p className="mt-2 text-[15px] text-muted-foreground">
                                    {description}
                                </p>
                            )}
                            <motion.div
                                className="mt-8"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                    duration: 0.3,
                                    delay: 0.08,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                {children}
                            </motion.div>
                        </motion.div>
                    </div>
                </main>

                <footer className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                    <p>© {new Date().getFullYear()} Aulora</p>
                    <BotonInstalarApp />
                </footer>
            </div>
        </div>
    );
}
