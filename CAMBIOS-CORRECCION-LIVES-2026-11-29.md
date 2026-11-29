# Corrección de navegación y búsqueda LIVE — 29/11/2026

## Cambios

1. La opción «Lives» de la navegación superior ahora desplaza a la sección e inicia la consulta automática.
2. El botón «Buscar Lives recientes de mis artistas» mantiene su acción directa.
3. Se evita iniciar consultas simultáneas.
4. La interfaz valida que existan comunidades seguidas y que la aplicación esté abierta desde el servidor local.
5. Si la aplicación se abre desde un sitio estático remoto (por ejemplo, Vercel), explica que esa copia no puede ejecutar `server.mjs` ni Playwright.
6. Los errores de servidor/navegador se muestran con diagnóstico en lugar de quedar como una pulsación sin respuesta.
7. El recolector LIVE espera a la hidratación de Weverse y busca rutas en enlaces, atributos `data-*` y HTML renderizado/hidratado.
8. Se normalizan también enlaces `www.weverse.io` a su host canónico y se conservan los controles para no salir de la comunidad consultada.
9. `INICIAR.bat` comprueba/instala el navegador Chromium de Playwright, además de instalar la dependencia Node cuando hace falta.
10. Se agregaron pruebas para la interacción de la pestaña Lives y la extracción de rutas desde HTML de hidratación.

## Comprobaciones de esta revisión

- `node --check app.js`: correcto.
- `node --check server.mjs`: correcto.
- `node --check bot/weverse-live-bot.mjs`: correcto.
- `node --test tests/*.test.mjs`: 18 pruebas aprobadas.
- Prueba local del servidor: `/api/health` respondió `ok`, `/api/data` devolvió 5 comunidades (4 seguidas) y `app.js` se sirvió con HTTP 200.

## Límite de verificación

No se pudo ejecutar el navegador Playwright contra Weverse desde este entorno porque no hay conexión DNS externa ni navegadores instalados en la sesión de comprobación. Por eso esta revisión verifica código, extracción mediante fixtures y el servidor local, pero no afirma que el scraping en vivo haya sido confirmado aquí. La prueba final con los servicios de Weverse debe hacerse desde el equipo local, con conexión a Internet y navegador disponible.
