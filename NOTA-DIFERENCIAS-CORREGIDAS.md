# Edición local alineada con el prototipo publicado

La versión anterior de cuatro archivos era una reconstrucción académica simplificada. No era una copia visual fiel del sitio publicado en Vercel. Esta edición actualiza el texto del hero, las llamadas a la acción, los textos de Mis artistas y Lives, y amplía el Notification Center para incluir:

- Frecuencia: resumen diario, cada 12 horas o solo urgentes.
- Hora del resumen.
- Canales preferidos: Web Push, correo y móvil.
- Cinco tipos de alerta: Lives, comunicados oficiales, posts de integrantes, merch/preventas y comentarios de fans.
- Estimación visual de notificaciones al día.

Las preferencias se guardan en `data.json`. La elección de un canal es solo una preferencia local; el proyecto no envía correos, push ni notificaciones móviles. Los valores de -87%, 12K y 5 min que aparecen en el hero son métricas ilustrativas tomadas del prototipo, no mediciones del sistema.

La aplicación local se inicia en `http://localhost:3000` (o en el siguiente puerto libre que indique la terminal). `localhost` es la dirección de tu propia computadora; no es la URL pública de Vercel.

## Corrección adicional del recolector Weverse

La revisión de `bot/weverse-notice-bot.mjs` detectó que la rutina visitaba `/notice` antes de `/highlight` y podía interrumpir el recorrido si el navegador no estaba disponible. Esto impedía revisar la página de Highlights, que en la versión pública consultada expone un bloque de avisos. Se cambió el orden, se eliminó esa interrupción prematura y se añadió extracción desde los enlaces del DOM de Playwright. La lógica de extracción se aisló en `bot/scraper-core.mjs` y se añadieron pruebas automáticas.

La interfaz ya diferencia entre navegador no disponible, página sin enlaces detectables, avisos nuevos y avisos existentes actualizados. La extracción en vivo sigue dependiendo de la respuesta pública actual de Weverse y debe comprobarse en la computadora donde se ejecuta la aplicación.
