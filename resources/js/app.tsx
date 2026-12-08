import { createInertiaApp } from '@inertiajs/react';
import { MotionConfig } from 'motion/react';
import { I18nProvider } from 'react-aria-components';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { registrarPwa } from '@/lib/pwa';

const appName = import.meta.env.VITE_APP_NAME || 'Aulora';

void createInertiaApp({
    title: (title) => (title ? `${title} · ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name.startsWith('publico/'):
            case name.startsWith('firma/'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <I18nProvider locale="es-MX">
                <MotionConfig reducedMotion="user">
                    <TooltipProvider delayDuration={200}>
                        {app}
                        <Toaster position="top-right" />
                    </TooltipProvider>
                </MotionConfig>
            </I18nProvider>
        );
    },
    progress: {
        color: '#D7A76B',
        showSpinner: false,
    },
});

initializeTheme();
registrarPwa();
