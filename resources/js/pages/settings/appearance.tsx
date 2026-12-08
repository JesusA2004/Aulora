import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import { SeccionCuenta } from '@/components/cuenta/seccion';

export default function Apariencia() {
    return (
        <>
            <Head title="Apariencia" />
            <SeccionCuenta
                titulo="Tema"
                descripcion="Se guarda en este navegador. En otros equipos puedes elegir uno distinto."
            >
                <AppearanceTabs />
            </SeccionCuenta>
        </>
    );
}
