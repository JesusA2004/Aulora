const { join } = require('path');

/**
 * Chrome headless de Puppeteer dentro del proyecto: el usuario que corre
 * `npm install` y el que corre PHP leen la misma carpeta.
 *
 * @type {import("puppeteer").Configuration}
 */
module.exports = {
    cacheDirectory: join(__dirname, '.cache', 'puppeteer'),
};
