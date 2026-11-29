# Guion corto para presentar ArtistIsLive AI

**1. Estructura de cuatro capas**
Mostrar la raíz del proyecto y señalar `index.html`, `style.css`, `app.js` y `data.json`.

**2. Lectura de datos**
Abrir la app en el navegador: el panel consulta `/api/data`; el servidor lee `data.json` y `app.js` dibuja las comunidades y avisos en el DOM.

**3. Inserción**
En Mis artistas, añadir una comunidad con un nombre y enlace oficial. Mostrar cómo aparece en pantalla y cómo se agrega a `data.json`.

**4. Regla de validación**
Intentar añadir un dominio distinto de `weverse.io` o repetir una comunidad. El sistema debe rechazarlo. Explicar que se valida el dominio oficial y se bloquean duplicados.

**5. Bot y persistencia**
Pulsar Buscar avisos ahora. Mostrar el diagnóstico y explicar que, cuando la consulta pública devuelve metadatos autorizados, el bot los guarda en `data.json`; Highlights y Clean Feed vuelven a leer ese mismo archivo.

**Transparencia:** el aviso inicial de NCT 127 está marcado como referencia pública verificada manualmente. No se debe decir que lo importó el bot. Las consultas que haga el bot en tiempo real se identifican como `bot-imported`.


## Demostración: descubrir y agregar una comunidad

1. Ejecuta `INICIAR.bat` y abre la dirección local que aparece en la terminal.
2. En **Mis artistas**, busca `TXT`, `ENHYPEN` o `BLACKPINK` en **Descubre más comunidades**.
3. Pulsa **Añadir** en el resultado deseado.
4. Comprueba que aparece en la lista de Mis artistas.
5. Abre `data.json` y confirma que la comunidad se agregó a `communities` con `isFollowing: true`.
6. En la siguiente ejecución del bot, la comunidad forma parte de las que se consultan porque el bot lee las comunidades seguidas desde el JSON.

El catálogo incluido es una muestra verificada de comunidades públicas, no un índice completo de todas las comunidades existentes en Weverse.


## Nota sobre la interfaz
La versión local usa los cuatro archivos obligatorios para reproducir la estructura y los módulos principales del prototipo publicado. El Notification Center deja guardar la frecuencia, hora, canales seleccionados y tipos de alerta. La selección de canal representa una preferencia; no implica que el envío push/correo/móvil esté desplegado.

## Diagnóstico actualizado del bot

Al pulsar **Buscar avisos ahora**, explicar que el bot revisa primero la página pública de Highlights (donde puede estar el bloque de avisos) y luego la página Notice. El resultado distingue avisos nuevos (`imported`), registros existentes actualizados (`updated`), páginas sin enlaces, problemas de navegador y restricciones. Un contador de cero avisos nuevos por sí solo no significa que Weverse no tenga avisos: revisar los contadores `pagesWithLinks`, `browserUnavailable` y `reports[].pages[].status`.
