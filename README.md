# ArtistIsLive AI

**Organizador de avisos oficiales públicos de Weverse para reducir la sobrecarga de notificaciones del fandom.**

ArtistIsLive AI reúne y organiza avisos de comunidades seguidas, permite revisar Highlights y Clean Feed, guardar enlaces de Lives, administrar comunidades y configurar preferencias de notificación. El recolector consulta páginas públicas y conserva los datos en el archivo local `data.json`.

> **Alcance y transparencia:** el bot no inicia sesión, no usa cookies de autenticación ni intenta superar CAPTCHA, verificaciones o restricciones de membresía. Si Weverse restringe una página, la consulta se registra como restringida y no se fuerza el acceso. Las opciones de notificación almacenan preferencias; no representan por sí mismas un servicio desplegado de envío push o correo.

## Tecnologías y librerías

- HTML5: estructura y elementos de interfaz (`index.html`).
- CSS3: estilos, diseño adaptable y temas (`style.css`).
- JavaScript moderno (ES modules): interacción del cliente (`app.js`) y servidor local (`server.mjs`).
- JSON: persistencia local de comunidades, avisos, Lives y preferencias (`data.json`).
- Node.js: servidor HTTP local y ejecución del recolector.
- Playwright: navegador automatizado para leer contenido público renderizado.
- Node.js Test Runner (`node:test`): pruebas automatizadas en `tests/`.

El proyecto requiere **Node.js 20.9 o superior**. El `package.json` fija Playwright 1.57.0.

## Estructura del repositorio

```text
ArtistIsLive-Entrega-Vercel-Completa/
├── index.html                   # Maquetación de la aplicación
├── style.css                    # Estilos, responsive y temas
├── app.js                       # Estado, eventos, validación y renderizado
├── data.json                    # Datos locales persistentes
├── server.mjs                   # API local, archivos estáticos y ejecución del bot
├── INICIAR.bat                  # Inicio asistido en Windows
├── package.json                 # Scripts y dependencia Playwright
├── package-lock.json             # Versiones reproducibles de npm
├── bot/
│   ├── weverse-notice-bot.mjs   # Flujo de consulta pública de avisos
│   └── scraper-core.mjs         # Funciones puras de extracción/validación
├── tests/                        # Pruebas de datos y extracción
├── assets/                        # Recursos visuales
└── diagnosticar-aviso.mjs         # Herramienta de diagnóstico puntual
```

### Responsabilidad de los archivos principales

- `index.html`: define las secciones y controles de la interfaz.
- `style.css`: establece la identidad visual, los componentes y la adaptación a distintos tamaños.
- `app.js`: carga datos desde la API local, presenta comunidades y avisos, gestiona filtros y eventos.
- `data.json`: mantiene `communities`, `notices`, `lives`, preferencias y catálogo.
- `server.mjs`: lee y escribe el JSON de forma segura, sirve la interfaz y coordina la ejecución del bot.
- `bot/weverse-notice-bot.mjs`: consulta comunidades seguidas y procesa resultados públicos.
- `bot/scraper-core.mjs`: normaliza URLs, extrae metadatos y valida contenido.
- `tests/`: verifica integridad del JSON, URLs, colores y funciones del recolector.

## Instalación y configuración local (Windows)

1. Descarga y **extrae todo el ZIP** a una carpeta normal, por ejemplo `C:\Users\TU_USUARIO\Desktop\ArtistIsLive`.
2. No ejecutes `INICIAR.bat` desde la vista interna de WinRAR ni desde `AppData\Local\Temp`.
3. Comprueba Node.js:
   ```cmd
   node -v
   npm -v
   ```
   Debe ser Node.js 20.9 o superior.
4. Abre la carpeta extraída y ejecuta `INICIAR.bat`. La primera instalación requiere conexión a Internet para instalar dependencias.
5. Si Playwright necesita un navegador, ejecuta desde esa carpeta:
   ```cmd
   npm run bot:install-browser
   ```
6. Abre la dirección local que indique la terminal, normalmente `http://localhost:3000`. Mantén la terminal abierta mientras utilizas la aplicación.

### Comandos npm

| Comando | Función |
|---|---|
| `npm start` | Inicia el servidor local |
| `npm run bot:weverse` | Ejecuta manualmente el recolector |
| `npm run bot:install-browser` | Instala Chromium de Playwright |
| `npm test` | Ejecuta todas las pruebas |
| `npm run test:scraper` | Ejecuta pruebas del núcleo de extracción |

## Guía rápida de uso

1. **Mis artistas:** revisa las comunidades y sigue o deja de seguir las que desees.
2. **Color identificador:** asigna un color personalizado a cada comunidad seguida; la aplicación valida la unicidad del color.
3. **Highlights:** consulta los avisos oficiales guardados y el diagnóstico del bot.
4. **Buscar avisos ahora:** solicita una nueva consulta pública. El resultado distingue nuevos registros, actualizaciones y restricciones.
5. **Lives:** al pulsar «Lives» en la navegación superior se abre la sección y se inicia la consulta pública de las comunidades seguidas. También puedes repetirla desde «Buscar Lives recientes de mis artistas». El estado en directo solo se confirma si la fuente pública lo indica.
6. **Clean Feed:** filtra avisos por comunidad o texto y revisa su enlace original.
7. **Notification Center:** configura preferencias de frecuencia, hora y canales disponibles en la interfaz.

## Datos y privacidad

- `data.json` contiene datos locales del proyecto. Haz una copia de seguridad antes de reemplazar archivos o instalar una actualización.
- Los avisos deben conservar su URL original y comunidad asociada.
- No compartas el archivo si contiene información personal que hayas añadido.
- El bot se limita a contenido público accesible y muestra restricciones en lugar de intentar eludirlas.

## Limitaciones conocidas

- Weverse puede cambiar su estructura, mostrar páginas parciales o restringir avisos; por ello no se garantiza una extracción completa de todos los avisos.
- Los índices públicos pueden no mostrar todos los Lives o distinguir un Live activo de un VOD.
- La versión local guarda datos en JSON. Para producción en una plataforma serverless se necesita almacenamiento persistente y una tarea programada/servicio de fondo para ejecutar el bot.
- La selección de canales de notificación guarda preferencias; el envío real requiere integrar y desplegar un proveedor de notificaciones.

## Calidad

Las pruebas automatizadas cubren integridad de datos, comunidades y colores únicos, almacenamiento de Lives, URLs seguras de avisos y extracción de títulos. Ejecuta `npm test` para repetirlas en tu equipo.


## Comentarios en el código fuente
Los archivos ejecutables y de presentación (`index.html`, `style.css`, `app.js`, `server.mjs`, los módulos del bot, el diagnóstico, el iniciador de Windows y las pruebas) incluyen comentarios en español que identifican su responsabilidad y explican las partes importantes. Se conservaron los nombres de propiedades y las rutas compartidas para no alterar la integración.

**Nota sobre JSON:** `data.json`, `package.json` y `package-lock.json` se mantienen como JSON válido. El estándar JSON no admite comentarios (`//` ni `/* ... */`); añadirlos impediría que Node.js pudiera leer esos archivos. Su estructura y propósito se explican en este README.

### Tiempo de ejecución del bot

La consulta iniciada desde la interfaz dispone de un límite predeterminado de 10 minutos. Puede ajustarse mediante la variable de entorno `ARTISTISLIVE_BOT_TIMEOUT_MS` (mínimo 60 segundos y máximo 15 minutos). Este límite evita que una ejecución quede abierta indefinidamente; no garantiza que Weverse responda ni elimina sus restricciones de acceso.

## Módulo Lives: consulta automática de índices públicos

El módulo Lives dispone de una búsqueda independiente mediante `bot/weverse-live-bot.mjs`. El botón **Buscar Lives recientes de mis artistas** consulta `https://weverse.io/{slug}/live` para cada comunidad seguida, identifica enlaces públicos con la ruta `/{slug}/live/{id}`, elimina duplicados y guarda los resultados en `data.json`. La función requiere Playwright y un navegador disponible (Edge, Chrome o Chromium).

La búsqueda puede devolver transmisiones anteriores convertidas en VOD, porque el índice LIVE de Weverse también presenta emisiones pasadas. Por eso ArtistIsLive AI no marca un resultado como “en directo ahora” sin una señal pública verificable. El formulario manual se conserva como alternativa desplegable. El recolector solo consulta páginas públicas; no inicia sesión ni intenta superar verificaciones o restricciones.

Prueba local: `npm run bot:lives`. La interfaz ejecuta la misma consulta mediante `POST /api/lives/sync`. Esta acción funciona en la versión local abierta mediante `INICIAR.bat` (`http://localhost:3000`); la copia estática de Vercel no puede ejecutar `server.mjs` ni Playwright y por eso muestra una advertencia en lugar de fingir que busca. El extractor revisa enlaces visibles, atributos de navegación y rutas presentes en el HTML de hidratación de Weverse.
