<?php

/*
| PDF con Chrome headless (spatie/browsershot + puppeteer). Rutas vacías =
| se buscan en el PATH. Chrome se descarga en .cache/puppeteer (ver
| .puppeteerrc.cjs) para que el usuario de despliegue y el de PHP lo encuentren.
*/
return [
    'node_binary' => env('BROWSERSHOT_NODE_BINARY'),
    'npm_binary' => env('BROWSERSHOT_NPM_BINARY'),
    'chrome_path' => env('BROWSERSHOT_CHROME_PATH'),
    'node_modules_path' => env('BROWSERSHOT_NODE_MODULES_PATH', base_path('node_modules')),
    'puppeteer_cache_dir' => env('PUPPETEER_CACHE_DIR', base_path('.cache/puppeteer')),
    'no_sandbox' => (bool) env('BROWSERSHOT_NO_SANDBOX', true),
    'timeout' => (int) env('BROWSERSHOT_TIMEOUT', 60),
];
