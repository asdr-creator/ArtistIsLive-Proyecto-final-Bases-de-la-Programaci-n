# Revisión técnica de ArtistIsLive AI — 23/11/2026

## Cambios aplicados

- Se eliminó el límite fijo de 180 segundos del servidor local. El bot tiene ahora un límite predeterminado de 300 segundos (5 minutos), configurable con `ARTISTISLIVE_BOT_TIMEOUT_MS` entre 60.000 y 600.000 ms.
- Al agotarse el límite, el servidor solicita terminar el proceso, aplica una segunda señal de terminación si hace falta y responde HTTP 504 con diagnóstico; ya no confunde timeout con un error HTTP 400.
- Se limita el volumen de salida del proceso para proteger memoria, conservando el tramo final donde aparece el resumen.
- Se impiden modificaciones de comunidades/preferencias mientras el bot está escribiendo `data.json`, para reducir conflictos de escritura.
- Se corrigió el bot para procesar páginas `partial` que contienen tarjetas/enlaces públicos y avisos con contenido visible. Sigue sin iniciar sesión ni superar restricciones.
- El resumen del bot diferencia páginas con contenido parcial; la interfaz informa que una consulta puede tardar varios minutos.
- Se corrigió el script `test:scraper`, que apuntaba a un archivo de pruebas inexistente.
- Se agregaron pruebas de enlaces, validación de dominio, estados de lectura y consistencia de `data.json`.
- Se integró el archivo de datos más reciente disponible: NCT 127, ENHYPEN, RIIZE e ILLIT están marcados como seguidos; BTS permanece sin seguir.
- Se aclaró en README que esta edición es local: el servidor Node y la escritura de `data.json` no funcionan por sí solos en un despliegue estático de Vercel.

## Verificaciones realizadas

- `node --check` en servidor, aplicación, bot, scraper y scripts/tests.
- `npm test`: 8 pruebas aprobadas, 0 fallidas.
- `npm run test:scraper`: 6 pruebas aprobadas, 0 fallidas.
- `data.json`: JSON válido, IDs/URLs sin duplicados y avisos relacionados con comunidades registradas.
- Prueba local HTTP: `/api/health`, `/api/data`, `/`, `/app.js` y `/style.css` respondieron 200.

## Límites de esta revisión

No se ejecutó una extracción en vivo de Weverse desde esta máquina ni se verificó una sesión de navegador del equipo del usuario. Las pruebas cubren sintaxis, lógica de extracción y servidor local; Weverse puede cambiar su DOM o aplicar restricciones de acceso.

Para desplegar en Vercel como aplicación pública y persistente hace falta una adaptación adicional: API serverless, base de datos/almacenamiento durable y ejecución del bot fuera del ciclo de una petición web (por ejemplo, una tarea programada o servicio de fondo).


## Ajustes de esta revisión (23-11-2026)
- Conserva la base del ZIP Auditoría Corregida, cuyo bot ya había funcionado en la prueba del usuario.
- Cada comunidad cuenta con un color hexadecimal persistente; el selector valida que no se repita entre comunidades. Las tarjetas y avisos muestran ese acento.
- El bot recorre múltiples tarjetas interactivas de Highlights y vuelve a la lista cuando el clic navega a un aviso, en vez de detenerse tras la primera tarjeta. Sigue limitado a páginas públicas y no evade restricciones.
- Lives ahora permite guardar y quitar enlaces oficiales de Weverse/YouTube por artista, con persistencia en data.json. No simula detección automática de estado en directo.
- El tema claro adapta el Hero, el texto, la etiqueta y botones para mantener contraste.
- Validación: sintaxis Node.js y pruebas de integridad/scraper ejecutadas.
