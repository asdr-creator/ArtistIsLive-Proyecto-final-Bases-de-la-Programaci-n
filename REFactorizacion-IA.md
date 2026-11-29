# Refactorización y comentarios — ArtistIsLive AI

## Cambios conservadores
- `app.js`: el estado global usa el nombre `appState`; el selector DOM se documenta como `selectElement(selector)`; los helpers y acciones principales ahora incluyen comentarios JSDoc en español.
- `server.mjs`: se documentaron lectura/escritura de datos, validaciones, asignación de colores, ejecución del bot, bloqueo de mutaciones y rutas API.
- `bot/weverse-notice-bot.mjs`: se documentaron detección de restricciones, normalización de fechas, extracción, persistencia, transporte HTTP/navegador e importación de avisos.
- `bot/scraper-core.mjs`: se documentaron normalización de URL, detección de desafíos, lectura de metadatos y selección de títulos.
- `diagnosticar-aviso.mjs`: se describieron la consulta de diagnóstico y la inspección del DOM público.
- `index.html`: se identificaron mediante comentarios la navegación, portada y módulos principales.
- `style.css`: se añadió un mapa de secciones y comentarios para variables, componentes, temas y puntos responsive.
- `INICIAR.bat`: se explicaron la comprobación de Node.js, instalación inicial y arranque del servidor.
- `tests/*.mjs`: cada prueba tiene un comentario breve sobre la condición que verifica.

## Criterio para archivos JSON
`data.json`, `package.json` y `package-lock.json` no admiten comentarios según la sintaxis JSON. Se dejaron intactos para preservar su validez y se documentó su propósito en `README.md`.

## Integridad del comportamiento
No se cambiaron rutas API ni nombres de campos del modelo JSON. Durante la revisión se corrigieron dos nombres de clase CSS que habían quedado accidentalmente alterados durante un renombramiento anterior (`empty-appState` → `empty-state` y `.appState-light` → `.state-light`), para volver a alinearlos con las clases definidas en `style.css`.
