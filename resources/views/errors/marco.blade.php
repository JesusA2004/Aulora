{{-- Marco de las páginas de error de Aulora: HTML y CSS en línea, sin Vite ni sesión, para que funcione aunque la aplicación no arranque. --}}
<!DOCTYPE html>
<html lang="es-MX">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#193F35">
    <title>@yield('titulo') · Aulora</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="/favicon.ico" sizes="any">
    @yield('cabeza')
    <style>
        *,*::before,*::after{box-sizing:border-box}
        html,body{margin:0;height:100%}
        body{min-height:100vh;display:grid;grid-template-rows:auto 1fr auto;background:#F7F8F5;color:#17251F;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased}
        header,footer{padding:24px clamp(20px,5vw,56px)}
        .marca{display:inline-flex;align-items:center;gap:10px;color:#193F35;text-decoration:none;font-family:Manrope,Inter,system-ui,sans-serif;font-weight:800;font-size:20px;letter-spacing:-.03em}
        .marca svg{width:30px;height:30px}
        main{display:grid;align-content:center;padding:24px clamp(20px,5vw,56px) 48px;max-width:1120px;width:100%;margin:0 auto;gap:40px;grid-template-columns:minmax(0,1fr)}
        @media (min-width:860px){main{grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);align-items:center}}
        .codigo{font-family:Manrope,Inter,system-ui,sans-serif;font-weight:800;font-size:15px;color:#7d5624;margin:0 0 14px}
        h1{font-family:Manrope,Inter,system-ui,sans-serif;font-weight:800;font-size:clamp(30px,5vw,46px);line-height:1.08;letter-spacing:-.035em;margin:0 0 16px;color:#193F35;max-width:18ch}
        p{margin:0 0 12px;max-width:52ch;color:#3b4b43}
        .acciones{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
        .boton{display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:8px;font-weight:600;font-size:15px;text-decoration:none;border:1px solid transparent;cursor:pointer;font-family:inherit}
        .boton-primario{background:#193F35;color:#F7F8F5}
        .boton-primario:hover{background:#22513f}
        .boton-secundario{background:transparent;color:#193F35;border-color:#cbd2c8}
        .boton-secundario:hover{background:#eef4ef}
        a:focus-visible,button:focus-visible{outline:3px solid #D7A76B;outline-offset:3px}
        .ilustracion{display:flex;justify-content:center}
        .arco{width:min(320px,70vw);height:auto}
        .arco .exterior{stroke:#193F35}
        .arco .interior{stroke:#193F35;stroke-opacity:.35}
        .arco .sol{fill:#D7A76B}
        .arco .horizonte{stroke:#D7A76B}
        footer{font-size:13px;color:#5b6a62}
        @media (prefers-color-scheme:dark){
            body{background:#101a16;color:#e6ece7}
            .marca,h1{color:#e6ece7}
            p{color:#b6c3bb}
            .codigo{color:#e9c999}
            .boton-primario{background:#D7A76B;color:#17251F}
            .boton-primario:hover{background:#e9c999}
            .boton-secundario{color:#e6ece7;border-color:#2a5646}
            .boton-secundario:hover{background:#1a2a24}
            .arco .exterior{stroke:#9cc2b0}.arco .interior{stroke:#9cc2b0}
            footer{color:#93a39a}
        }
        @yield('estilos')
    </style>
</head>
<body>
    <header>
        <a class="marca" href="/" aria-label="Aulora, ir al inicio">
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path d="M6 25V17C6 11.477 10.477 7 16 7C21.523 7 26 11.477 26 17V25" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
                <path d="M11.5 25V18C11.5 15.515 13.515 13.5 16 13.5C18.485 13.5 20.5 15.515 20.5 18V25" stroke="currentColor" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>
                <circle cx="16" cy="3.2" r="2.2" fill="#D7A76B"/>
                <path d="M3 27.5H29" stroke="#D7A76B" stroke-width="2" stroke-linecap="round"/>
            </svg>
            aulora
        </a>
    </header>
    <main>
        <div>
            <p class="codigo">@yield('codigo')</p>
            <h1>@yield('mensaje')</h1>
            @yield('explicacion')
            <div class="acciones">
                @yield('acciones')
            </div>
        </div>
        <div class="ilustracion" aria-hidden="true">
            <svg class="arco" viewBox="0 0 32 32" fill="none">
                <path class="exterior" d="M6 25V17C6 11.477 10.477 7 16 7C21.523 7 26 11.477 26 17V25" stroke-width="2.4" stroke-linecap="round"/>
                <path class="interior" d="M11.5 25V18C11.5 15.515 13.515 13.5 16 13.5C18.485 13.5 20.5 15.515 20.5 18V25" stroke-width="2.4" stroke-linecap="round"/>
                <circle class="sol" cx="16" cy="3.2" r="1.9"/>
                <path class="horizonte" d="M3 27.5H29" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
        </div>
    </main>
    <footer>Aulora · Gestión escolar</footer>
</body>
</html>
