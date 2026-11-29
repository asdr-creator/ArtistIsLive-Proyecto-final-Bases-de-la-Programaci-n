# Registro de comentarios del código — ArtistIsLive AI

Este registro identifica dónde están los comentarios incorporados para explicar la responsabilidad y las partes importantes del proyecto.

| Archivo | Qué explican los comentarios |
|---|---|
| `index.html` | Metadatos, navegación, portada, panel, buscador de comunidades, formulario, Highlights, Lives, Notification Center, Clean Feed y pie de página. |
| `style.css` | Variables visuales, reglas globales, barra superior, portada, paneles, tarjetas, módulos, temas, colores por artista y puntos de adaptación responsive. |
| `app.js` | Estado del cliente, selector DOM, comunicación con API, mensajes, fechas, comunidades, color identificador, Lives, descubrimiento, avisos, resúmenes, filtros, preferencias, bot e inicialización. Cada función declarada tiene documentación breve en español. |
| `server.mjs` | Configuración del servidor, lectura y escritura del JSON, validaciones, colores únicos, control de ejecución del bot, rutas API, respuestas HTTP y arranque local. Cada función declarada tiene documentación breve en español. |
| `bot/weverse-notice-bot.mjs` | Restricciones de acceso, fechas, extracción de texto, persistencia, consulta HTTP, navegador automatizado, enlaces, importación individual y recorrido de comunidades. Cada función declarada tiene documentación breve en español. |
| `bot/scraper-core.mjs` | Funciones puras de normalización, validación de URLs, estados de página, metadatos y selección de títulos. Cada función declarada tiene documentación breve en español. |
| `diagnosticar-aviso.mjs` | Objetivo de la prueba, captura de evidencia e inspección del DOM público. |
| `INICIAR.bat` | Comprobación de Node.js, instalación inicial de dependencias y arranque del servidor. |
| `tests/*.mjs` | Propósito de cada archivo y condición que verifica cada prueba automatizada. |

## Archivos JSON: excepción necesaria

`data.json`, `package.json` y `package-lock.json` no admiten comentarios dentro de su sintaxis. Agregar `//` o `/* ... */` haría que dejaran de ser JSON válido y Node.js no podría leerlos. Por ello se conservan sin comentarios internos y se explica su finalidad en `README.md` y en este registro.

## Criterio de edición

Los comentarios se añadieron sin cambiar rutas de API ni nombres de propiedades compartidas del modelo JSON. En `app.js` también se restituyeron los nombres de clases CSS `empty-state` y `state-light`, que deben coincidir con las clases definidas en la hoja de estilos.
