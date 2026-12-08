import type {
    Auth,
    AvisoSuscripcion,
    InstitucionCompartida,
    ModuloCatalogo,
} from '@/types/auth';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            institucion: InstitucionCompartida | null;
            avisoSuscripcion: AvisoSuscripcion | null;
            catalogoModulos: ModuloCatalogo[];
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
