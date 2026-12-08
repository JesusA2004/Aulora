<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RequiereInstitucion;
use App\Http\Middleware\RequierePlataforma;
use App\Http\Middleware\ResolverInstitucion;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Spatie\Permission\Middleware\PermissionMiddleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        // La institución activa debe fijarse ANTES del route model binding:
        // así el scope de institución aplica al resolver {alumno}, {pago}, etc.
        $middleware->prependToPriorityList(
            before: SubstituteBindings::class,
            prepend: ResolverInstitucion::class,
        );

        $middleware->alias([
            'institucion' => RequiereInstitucion::class,
            'plataforma' => RequierePlataforma::class,
            'permiso' => PermissionMiddleware::class,
        ]);

        $middleware->web(append: [
            HandleAppearance::class,
            ResolverInstitucion::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
