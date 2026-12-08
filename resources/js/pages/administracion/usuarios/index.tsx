import { Link, router } from '@inertiajs/react';
import {
    KeyRound,
    MoreHorizontal,
    Pencil,
    Send,
    ShieldCheck,
    ShieldOff,
    UserCheck,
    UserPlus,
    UserX,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import RolController from '@/actions/App/Http/Controllers/Administracion/RolController';
import UsuarioController from '@/actions/App/Http/Controllers/Administracion/UsuarioController';
import { BarraUso } from '@/components/administracion/barra-uso';
import { CredencialesUnaVez } from '@/components/administracion/credenciales-una-vez';
import { avisarError } from '@/components/administracion/errores';
import { cambiarFiltros } from '@/components/administracion/filtros';
import { FormularioUsuario } from '@/components/administracion/formulario-usuario';
import type { UsuarioFila } from '@/components/administracion/formulario-usuario';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { Selector } from '@/components/sistema/selector';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { formatoRelativo, iniciales } from '@/lib/formato';
import type { Paginado } from '@/types/ui';

type Props = {
    usuarios: Paginado<UsuarioFila>;
    filtros: { buscar: string; estado: string; rol: number | null };
    roles: { id: number; nombre: string }[];
    totales: { todos: number; activos: number; inactivos: number };
    limite: number | null;
};

type Accion = { tipo: 'desactivar' | 'dos-pasos'; usuario: UsuarioFila } | null;

export default function Usuarios({
    usuarios,
    filtros,
    roles,
    totales,
    limite,
}: Props) {
    const [panel, setPanel] = useState<{
        abierto: boolean;
        usuario: UsuarioFila | null;
    }>({ abierto: false, usuario: null });
    const [accion, setAccion] = useState<Accion>(null);
    const [procesando, setProcesando] = useState(false);
    // El ancho de pantalla solo existe en el navegador; antes de montar se usa la vista compacta.
    const [ancho, setAncho] = useState<boolean | null>(null);
    useEffect(() => setAncho(window.innerWidth >= 768), []);
    const lleno = limite !== null && totales.activos >= limite;

    const ejecutar = (
        visita: { url: string; method: 'post' | 'patch' | 'delete' },
        datos: Record<string, boolean | string> = {},
        alTerminar?: () => void,
    ) => {
        router.visit(visita.url, {
            method: visita.method,
            data: datos,
            preserveScroll: true,
            onStart: () => setProcesando(true),
            onFinish: () => setProcesando(false),
            onSuccess: () => alTerminar?.(),
            onError: avisarError,
        });
    };

    const columnas = useMemo<ColumnDef<UsuarioFila>[]>(
        () => [
            {
                id: 'usuario',
                header: 'Usuario',
                accessorFn: (u) => u.nombre,
                meta: { fija: true },
                cell: ({ row: { original: u } }) => (
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                            {iniciales(u.nombre)}
                        </span>
                        <span className="min-w-0">
                            <span className="block truncate font-medium">
                                {u.nombre}
                                {u.es_tu && (
                                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                        (tú)
                                    </span>
                                )}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                                {u.email}
                            </span>
                        </span>
                    </div>
                ),
            },
            {
                id: 'roles',
                header: 'Roles',
                enableSorting: false,
                meta: { etiqueta: 'Roles' },
                cell: ({ row: { original: u } }) => (
                    <div className="flex flex-wrap gap-1">
                        {u.roles.length === 0 ? (
                            <span className="text-xs text-muted-foreground">
                                Sin rol
                            </span>
                        ) : (
                            u.roles.map((r) => (
                                <span
                                    key={r.id}
                                    className="inline-flex h-6 items-center rounded-md bg-muted px-2 text-xs font-medium"
                                >
                                    {r.nombre}
                                </span>
                            ))
                        )}
                    </div>
                ),
            },
            {
                id: 'estado',
                header: 'Estado',
                accessorFn: (u) => (u.activo ? 1 : 0),
                meta: { etiqueta: 'Estado' },
                cell: ({ row: { original: u } }) =>
                    u.activo ? (
                        <Estado tono="exito">Activo</Estado>
                    ) : (
                        <Estado tono="neutro">Desactivado</Estado>
                    ),
            },
            {
                id: 'dos_pasos',
                header: 'Dos pasos',
                enableSorting: false,
                meta: { etiqueta: 'Verificación en dos pasos' },
                cell: ({ row: { original: u } }) =>
                    u.dos_pasos ? (
                        <span className="inline-flex items-center gap-1 text-xs text-success">
                            <ShieldCheck
                                className="size-3.5"
                                aria-hidden="true"
                            />{' '}
                            Activa
                        </span>
                    ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                    ),
            },
            {
                id: 'ultimo_acceso',
                header: 'Último acceso',
                accessorFn: (u) => u.ultimo_acceso_en ?? '',
                meta: { etiqueta: 'Último acceso' },
                cell: ({ row: { original: u } }) => (
                    <span className="text-[13px] text-muted-foreground">
                        {u.ultimo_acceso_en
                            ? formatoRelativo(u.ultimo_acceso_en)
                            : 'Nunca'}
                    </span>
                ),
            },
            {
                id: 'acciones',
                header: () => <span className="sr-only">Acciones</span>,
                enableSorting: false,
                enableHiding: false,
                meta: { className: 'w-12', fija: true },
                cell: ({ row: { original: u } }) => (
                    <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                aria-label={`Acciones para ${u.nombre}`}
                            >
                                <MoreHorizontal
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-60">
                                <DropdownMenuItem
                                    onSelect={() =>
                                        setPanel({ abierto: true, usuario: u })
                                    }
                                >
                                    <Pencil aria-hidden="true" /> Editar datos y
                                    roles
                                </DropdownMenuItem>
                                {u.activo && (
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            ejecutar(
                                                UsuarioController.reenviarAcceso(
                                                    u.id,
                                                ),
                                            )
                                        }
                                    >
                                        <Send aria-hidden="true" /> Enviar
                                        enlace de acceso
                                    </DropdownMenuItem>
                                )}
                                {u.dos_pasos && (
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            setAccion({
                                                tipo: 'dos-pasos',
                                                usuario: u,
                                            })
                                        }
                                    >
                                        <ShieldOff aria-hidden="true" />{' '}
                                        Restablecer dos pasos
                                    </DropdownMenuItem>
                                )}
                                {!u.es_tu && (
                                    <>
                                        <DropdownMenuSeparator />
                                        {u.activo ? (
                                            <DropdownMenuItem
                                                variant="destructive"
                                                onSelect={() =>
                                                    setAccion({
                                                        tipo: 'desactivar',
                                                        usuario: u,
                                                    })
                                                }
                                            >
                                                <UserX aria-hidden="true" />{' '}
                                                Desactivar
                                            </DropdownMenuItem>
                                        ) : (
                                            <DropdownMenuItem
                                                onSelect={() =>
                                                    ejecutar(
                                                        UsuarioController.estado(
                                                            u.id,
                                                        ),
                                                        { activo: true },
                                                    )
                                                }
                                            >
                                                <UserCheck aria-hidden="true" />{' '}
                                                Reactivar
                                            </DropdownMenuItem>
                                        )}
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                ),
            },
        ],
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );

    const invitar = lleno ? (
        <Tooltip>
            <TooltipTrigger asChild>
                <span tabIndex={0}>
                    <Button disabled>
                        <UserPlus aria-hidden="true" /> Invitar usuario
                    </Button>
                </span>
            </TooltipTrigger>
            <TooltipContent>
                Llegaste al límite de usuarios de tu plan
            </TooltipContent>
        </Tooltip>
    ) : (
        <Button onClick={() => setPanel({ abierto: true, usuario: null })}>
            <UserPlus aria-hidden="true" /> Invitar usuario
        </Button>
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Usuarios"
                descripcion="Quién entra al sistema y qué puede hacer. Los permisos se definen en los roles."
                migas={[{ titulo: 'Administración' }, { titulo: 'Usuarios' }]}
                acciones={
                    <>
                        <Button variant="outline" asChild>
                            <Link href={RolController.index.url()} prefetch>
                                <KeyRound aria-hidden="true" /> Roles y permisos
                            </Link>
                        </Button>
                        {invitar}
                    </>
                }
                debajo={
                    <BarraUso
                        etiqueta="Usuarios activos de tu plan"
                        usados={totales.activos}
                        limite={limite}
                        className="max-w-sm"
                    />
                }
            />

            <TablaDatos
                key={ancho === null ? 'servidor' : 'cliente'}
                columnas={columnas}
                datos={usuarios.data}
                idFila={(u) => String(u.id)}
                alSeleccionarFila={(u) =>
                    setPanel({ abierto: true, usuario: u })
                }
                filaActiva={
                    panel.abierto && panel.usuario
                        ? String(panel.usuario.id)
                        : null
                }
                claveAlmacen="administracion-usuarios"
                visibilidadInicial={{
                    dos_pasos: ancho === true,
                    ultimo_acceso: ancho === true,
                }}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar por nombre o correo…"
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            opciones={[
                                {
                                    valor: '',
                                    etiqueta: 'Todos',
                                    total: totales.todos,
                                },
                                {
                                    valor: 'activos',
                                    etiqueta: 'Activos',
                                    total: totales.activos,
                                },
                                {
                                    valor: 'inactivos',
                                    etiqueta: 'Desactivados',
                                    total: totales.inactivos,
                                },
                            ]}
                        />
                        <Selector
                            aria-label="Filtrar por rol"
                            className="w-44"
                            marcador="Todos los roles"
                            opciones={[
                                { valor: 0, etiqueta: 'Todos los roles' },
                                ...roles.map((r) => ({
                                    valor: r.id,
                                    etiqueta: r.nombre,
                                })),
                            ]}
                            valor={filtros.rol ?? 0}
                            alCambiar={(v) =>
                                cambiarFiltros({
                                    rol: v && Number(v) !== 0 ? v : null,
                                })
                            }
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={Users}
                        titulo={
                            filtros.buscar || filtros.estado || filtros.rol
                                ? 'Ningún usuario coincide'
                                : 'Aún no hay más usuarios'
                        }
                        descripcion={
                            filtros.buscar || filtros.estado || filtros.rol
                                ? 'Prueba con otra búsqueda o quita los filtros.'
                                : 'Invita a tu equipo y asígnale un rol.'
                        }
                    />
                }
            />
            <Paginacion pagina={usuarios} />

            <FormularioUsuario
                abierto={panel.abierto}
                alCambiar={(v) => setPanel((p) => ({ ...p, abierto: v }))}
                usuario={panel.usuario}
                roles={roles}
            />

            <Confirmar
                abierto={accion?.tipo === 'desactivar'}
                alCambiar={(v) => !v && setAccion(null)}
                titulo={`¿Desactivar a ${accion?.usuario.nombre}?`}
                descripcion="Se cerrarán sus sesiones y ya no podrá entrar. Su historial en la bitácora se conserva y puedes reactivarlo cuando quieras."
                accion="Desactivar usuario"
                peligro
                procesando={procesando}
                alConfirmar={() =>
                    accion &&
                    ejecutar(
                        UsuarioController.estado(accion.usuario.id),
                        { activo: false },
                        () => setAccion(null),
                    )
                }
            />
            <Confirmar
                abierto={accion?.tipo === 'dos-pasos'}
                alCambiar={(v) => !v && setAccion(null)}
                titulo="¿Restablecer la verificación en dos pasos?"
                descripcion={`${accion?.usuario.nombre} podrá entrar solo con su contraseña y deberá configurar la verificación de nuevo. Hazlo únicamente si perdió su teléfono y sus códigos de recuperación.`}
                accion="Restablecer dos pasos"
                peligro
                procesando={procesando}
                alConfirmar={() =>
                    accion &&
                    ejecutar(
                        UsuarioController.restablecerDosPasos(
                            accion.usuario.id,
                        ),
                        {},
                        () => setAccion(null),
                    )
                }
            />
            <CredencialesUnaVez />
        </>
    );
}
