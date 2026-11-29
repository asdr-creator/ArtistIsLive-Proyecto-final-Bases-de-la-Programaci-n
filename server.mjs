/* Servidor local: API JSON, persistencia de datos y entrega de los archivos de la interfaz. */
import http from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

// Rutas absolutas del proyecto para que el inicio funcione desde cualquier carpeta de trabajo.
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(ROOT, 'data.json');
const REQUESTED_PORT = Number(process.env.PORT || 3000);
const PORT_START = Number.isInteger(REQUESTED_PORT) && REQUESTED_PORT >= 1 && REQUESTED_PORT <= 65535
  ? REQUESTED_PORT
  : 3000;
// Tipos MIME utilizados al servir HTML, CSS, JavaScript, JSON e imágenes.
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
let botBusy = false;
let livesBusy = false;
// Tiempo máximo configurable para una consulta del bot; el servidor detiene el proceso al alcanzarlo.
const BOT_TIMEOUT_MS = Math.min(
  900_000,
  Math.max(60_000, Number(process.env.ARTISTISLIVE_BOT_TIMEOUT_MS) || 600_000),
);
const MAX_BOT_OUTPUT_BYTES = 1_500_000;

/**
 * Lee data.json, lo convierte en objeto JavaScript y comprueba su estructura mínima.
 */
async function readData() {
  const raw = await readFile(DATA_FILE, 'utf8');
  const data = JSON.parse(raw);
  if (!Array.isArray(data.communities) || !Array.isArray(data.notices)) throw new Error('data.json no tiene las listas communities y notices.');
  return data;
}
/**
 * Actualiza la fecha de modificación y guarda data.json mediante un archivo temporal para evitar escrituras incompletas.
 */
async function writeData(data) {
  data.meta = data.meta || {};
  data.meta.lastUpdated = new Date().toISOString();
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  const temp = `${DATA_FILE}.tmp`;
  await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await rename(temp, DATA_FILE);
}
/**
 * Envía una respuesta JSON con cabeceras de no-cache y el código HTTP indicado.
 */
function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}
/**
 * Lee el cuerpo de una petición y lo interpreta como JSON, limitando su tamaño.
 */
async function bodyJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 30_000) throw new Error('El cuerpo de la solicitud es demasiado grande.');
  }
  return raw ? JSON.parse(raw) : {};
}
const COMMUNITY_COLORS = ['#e95c98','#63d4ca','#a99af8','#efc36c','#ff777e','#72a7f8','#91c96b','#f19a63','#d88be0','#5fc1ad','#d8a4ff','#ff9eae'];
/**
 * Asigna a la comunidad un color que todavía no esté utilizado.
 */
function assignCommunityColor(data) {
  const used = new Set(data.communities.map((item) => String(item.color || '').toLowerCase()));
  const available = COMMUNITY_COLORS.find((color) => !used.has(color));
  if (available) return available;
  let color; do { color = `#${Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0')}`; } while (used.has(color));
  return color;
}
/**
 * Comprueba que el color recibido tenga el formato hexadecimal de seis dígitos.
 */
function validateColor(value) {
  const color = String(value || '').toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(color)) throw new Error('El color debe ser hexadecimal, por ejemplo #ed5c99.');
  return color;
}
/**
 * Valida nombre, identificador y URL oficial antes de crear una comunidad.
 */
function validateCommunity(input, data) {
  const name = String(input.name || '').trim();
  const slug = String(input.slug || '').trim().toLowerCase();
  const communityUrl = String(input.communityUrl || '').trim();
  if (name.length < 2 || name.length > 40) throw new Error('El nombre debe tener entre 2 y 40 caracteres.');
  if (!/^[a-z0-9_-]{2,40}$/.test(slug)) throw new Error('El identificador de comunidad no es válido.');
  if (data.communities.some((item) => item.slug === slug)) throw new Error('Esa comunidad ya está registrada.');
  const expectedUrl = `https://weverse.io/${slug}`;
  if (communityUrl !== expectedUrl) throw new Error('El enlace no coincide con el dominio oficial de Weverse y el identificador indicado.');
  return { id: slug, name, slug, communityUrl: expectedUrl, noticeUrl: `${expectedUrl}/notice`, isFollowing: true, color: assignCommunityColor(data), createdAt: new Date().toISOString(), recordType: 'user-added-community' };
}
/**
 * Inicia el proceso Node.js del recolector, acumula su salida y aplica un límite de tiempo controlado.
 */
function runBot() {
  return new Promise((resolve, reject) => {
    const script = path.join(ROOT, 'bot', 'weverse-notice-bot.mjs');
    if (!existsSync(script)) {
      reject(new Error('No se encontró bot/weverse-notice-bot.mjs.'));
      return;
    }

    const child = spawn(process.execPath, [script], {
      cwd: ROOT,
      windowsHide: true,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let output = '';
    let outputBytes = 0;
    let finished = false;
    let timedOut = false;
    let timeoutHandle;
    let forceKillHandle;

    const appendOutput = (chunk) => {
      const text = chunk.toString();
      output += text;
      outputBytes += Buffer.byteLength(text);
      if (outputBytes > MAX_BOT_OUTPUT_BYTES) {
        // Keep the tail, where the final diagnostic and JSON summary appear.
        output = output.slice(-MAX_BOT_OUTPUT_BYTES);
        outputBytes = Buffer.byteLength(output);
      }
    };

    const clearTimers = () => {
      clearTimeout(timeoutHandle);
      clearTimeout(forceKillHandle);
    };

    timeoutHandle = setTimeout(() => {
      if (finished) return;
      timedOut = true;
      appendOutput(`\\n[Servidor] El bot alcanzó el límite configurado de ${Math.round(BOT_TIMEOUT_MS / 1000)} segundos; se solicitó detenerlo.\\n`);
      child.kill('SIGTERM');
      forceKillHandle = setTimeout(() => {
        if (!finished) child.kill('SIGKILL');
      }, 4000);
    }, BOT_TIMEOUT_MS);

    child.stdout.on('data', appendOutput);
    child.stderr.on('data', appendOutput);

    child.on('error', (error) => {
      if (finished) return;
      finished = true;
      clearTimers();
      reject(error);
    });

    child.on('close', (code, signal) => {
      if (finished) return;
      finished = true;
      clearTimers();

      let summary = null;
      const marker = output.lastIndexOf('RESUMEN_JSON:');
      if (marker >= 0) {
        try {
          summary = JSON.parse(
            output.slice(marker + 'RESUMEN_JSON:'.length).trim(),
          );
        } catch {
          // Conserva la salida diagnóstica si el resumen quedó truncado.
        }
      }

      resolve({
        code: timedOut ? 124 : (code ?? 1),
        output: output.trim(),
        summary,
        timedOut,
        signal: signal || null,
        timeoutSeconds: Math.round(BOT_TIMEOUT_MS / 1000),
      });
    });
  });
}

/**
 * Evita modificar el archivo de datos mientras el recolector está escribiendo en él.
 */
function rejectMutationDuringBot(res) {
  if (!botBusy && !livesBusy) return false;
  send(res, 409, {
    error: 'Un recolector está consultando y actualizando data.json. Espera a que termine antes de modificar comunidades o preferencias.',
  });
  return true;
}

// Enrutador principal: valida cada método y ruta y delega en la operación correspondiente.
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  try {
    // Salud del servidor y lectura de la base local.
    if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok: true, app: 'ArtistIsLive AI' });
    if (req.method === 'GET' && url.pathname === '/api/data') return send(res, 200, await readData());

    // Crea una comunidad existente en el catálogo verificado.
    if (req.method === 'POST' && url.pathname === '/api/communities/from-catalog') {
      if (rejectMutationDuringBot(res)) return;
      const input = await bodyJson(req);
      const data = await readData();
      const slug = String(input.slug || '').trim().toLowerCase();
      const catalog = Array.isArray(data.communityCatalog) ? data.communityCatalog : [];
      const entry = catalog.find((item) => item.slug === slug);
      if (!entry) return send(res, 404, { error: 'No encontramos esa comunidad en el directorio verificado.' });
      if (data.communities.some((item) => item.slug === slug)) return send(res, 409, { error: 'Esa comunidad ya está agregada a Mis artistas.' });
      const community = {
        id: entry.id, name: entry.name, slug: entry.slug,
        communityUrl: entry.communityUrl, noticeUrl: entry.noticeUrl,
        isFollowing: true, createdAt: new Date().toISOString(),
        recordType: 'catalog-community', catalogVerifiedAt: entry.verifiedAt,
        catalogSourceUrl: entry.sourceUrl, color: assignCommunityColor(data),
      };
      data.communities.push(community);
      await writeData(data);
      return send(res, 201, data);
    }

    // Registra una comunidad introducida por el usuario.
    if (req.method === 'POST' && url.pathname === '/api/communities') {
      if (rejectMutationDuringBot(res)) return;
      const input = await bodyJson(req);
      const data = await readData();
      const community = validateCommunity(input, data);
      data.communities.push(community);
      await writeData(data);
      return send(res, 201, data);
    }
    // Actualiza seguimiento o color de una comunidad existente.
    const communityMatch = url.pathname.match(/^\/api\/communities\/([a-z0-9_-]{2,40})$/i);
    if (req.method === 'PATCH' && communityMatch) {
      if (rejectMutationDuringBot(res)) return;
      const data = await readData();
      const community = data.communities.find((item) => item.id === communityMatch[1]);
      if (!community) return send(res, 404, { error: 'No se encontró esa comunidad.' });
      const input = await bodyJson(req);
      if (input.toggleFollow === true) community.isFollowing = !community.isFollowing;
      if (input.color !== undefined) {
        const color = validateColor(input.color);
        if (data.communities.some((item) => item.id !== community.id && String(item.color || '').toLowerCase() === color)) return send(res, 409, { error: 'Ese color ya está asignado a otra comunidad. Elige uno diferente.' });
        community.color = color;
      }
      await writeData(data);
      return send(res, 200, data);
    }
    // Guarda un enlace oficial Live asociado a una comunidad seguida.
    if (req.method === 'POST' && url.pathname === '/api/lives') {
      if (rejectMutationDuringBot(res)) return;
      const input = await bodyJson(req); const data = await readData();
      const community = data.communities.find((item) => item.id === String(input.communityId || '') && item.isFollowing);
      if (!community) return send(res, 400, { error: 'Selecciona una comunidad que estés siguiendo.' });
      const title = String(input.title || '').trim().slice(0, 140);
      if (title.length < 3) return send(res, 400, { error: 'El título debe tener al menos 3 caracteres.' });
      let liveUrl; try { liveUrl = new URL(String(input.url || '')); } catch { return send(res, 400, { error: 'Introduce un enlace válido de la transmisión.' }); }
      const allowedHosts = ['weverse.io','www.weverse.io','youtube.com','www.youtube.com','youtu.be','www.youtube.com','vlive.tv','www.vlive.tv'];
      if (liveUrl.protocol !== 'https:' || !allowedHosts.includes(liveUrl.hostname.toLowerCase())) return send(res, 400, { error: 'Usa un enlace HTTPS oficial de Weverse o YouTube.' });
      data.lives = Array.isArray(data.lives) ? data.lives : [];
      if (data.lives.some((item) => item.url === liveUrl.href)) return send(res, 409, { error: 'Ese enlace ya está registrado en Lives.' });
      data.lives.unshift({ id: `live-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, communityId: community.id, communityName: community.name, communityColor: community.color, title, url: liveUrl.href, addedAt: new Date().toISOString(), source: 'user-added-link' });
      await writeData(data); return send(res, 201, data);
    }
    // Elimina un enlace Live identificado por su ID.
    const liveMatch = url.pathname.match(/^\/api\/lives\/([a-z0-9_-]{5,80})$/i);
    if (req.method === 'DELETE' && liveMatch) {
      if (rejectMutationDuringBot(res)) return;
      const data = await readData(); data.lives = Array.isArray(data.lives) ? data.lives : [];
      data.lives = data.lives.filter((item) => item.id !== liveMatch[1]);
      await writeData(data); return send(res, 200, data);
    }
    // Valida y persiste las preferencias del Notification Center.
    if (req.method === 'PATCH' && url.pathname === '/api/preferences') {
      if (rejectMutationDuringBot(res)) return;
      const input = await bodyJson(req);
      const data = await readData();
      const validFrequencies = new Set(['daily', '12h', 'realtime']);
      const validChannels = new Set(['push', 'email', 'mobile']);
      const rawAlerts = input.alerts && typeof input.alerts === 'object' ? input.alerts : {};
      const alerts = {
        lives: Boolean(rawAlerts.lives),
        official: Boolean(rawAlerts.official),
        members: Boolean(rawAlerts.members),
        merch: Boolean(rawAlerts.merch),
        fan: Boolean(rawAlerts.fan),
      };
      const frequency = validFrequencies.has(input.frequency) ? input.frequency : 'daily';
      const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(input.time || '')) ? String(input.time) : '20:00';
      const selectedChannels = Array.isArray(input.selectedChannels)
        ? [...new Set(input.selectedChannels.filter((value) => validChannels.has(value)))]
        : ['push'];
      data.preferences = {
        frequency,
        time,
        selectedChannels,
        alerts,
        officialNotices: alerts.official,
        lives: alerts.lives,
        dailyDigest: frequency === 'daily',
      };
      await writeData(data);
      return send(res, 200, data);
    }
    // Consulta los índices públicos LIVE de las comunidades seguidas.
    if (req.method === 'POST' && url.pathname === '/api/lives/sync') {
      if (botBusy || livesBusy) return send(res, 409, { error: 'Otro recolector está ejecutándose. Espera a que termine.' });
      livesBusy = true;
      try {
        const script = path.join(ROOT, 'bot', 'weverse-live-bot.mjs');
        if (!existsSync(script)) return send(res, 500, { error: 'No se encontró bot/weverse-live-bot.mjs.' });
        const result = await new Promise((resolve, reject) => {
          const child = spawn(process.execPath, [script], { cwd: ROOT, windowsHide: true, env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'] });
          let output = ''; let timedOut = false;
          const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, 240_000);
          child.stdout.on('data', (chunk) => { output += chunk.toString(); if (output.length > 500_000) output = output.slice(-500_000); });
          child.stderr.on('data', (chunk) => { output += chunk.toString(); if (output.length > 500_000) output = output.slice(-500_000); });
          child.on('error', (error) => { clearTimeout(timer); reject(error); });
          child.on('close', (code) => {
            clearTimeout(timer);
            const marker = output.lastIndexOf('RESUMEN_LIVES_JSON:');
            let summary = null;
            if (marker >= 0) { try { summary = JSON.parse(output.slice(marker + 'RESUMEN_LIVES_JSON:'.length).trim()); } catch {} }
            resolve({ code: timedOut ? 124 : (code ?? 1), output: output.trim(), summary, timedOut });
          });
        });
        if (result.code !== 0 || !result.summary) {
          return send(res, result.timedOut ? 504 : 500, { error: result.timedOut ? 'La consulta LIVE superó el límite de cuatro minutos.' : 'No se pudo completar la consulta LIVE.', output: result.output });
        }
        return send(res, 200, { summary: result.summary, output: result.output, data: await readData() });
      } finally { livesBusy = false; }
    }

    // Ejecuta el bot de avisos sin permitir dos recolectores simultáneos.
    if (req.method === 'POST' && url.pathname === '/api/bot/run') {
      if (botBusy || livesBusy) return send(res, 409, { error: 'Otro recolector ya está ejecutándose. Espera a que termine.' });
      botBusy = true;
      try {
        const result = await runBot();
        const status = result.timedOut ? 504 : (result.code === 0 ? 200 : 502);
        return send(res, status, {
          ok: result.code === 0,
          output: result.output,
          summary: result.summary,
          timedOut: result.timedOut,
          timeoutSeconds: result.timeoutSeconds,
          error: result.timedOut
            ? `El bot agotó ${result.timeoutSeconds} segundos. Se detuvo de forma controlada; revisa el diagnóstico.`
            : (result.code === 0 ? undefined : 'El bot terminó con un error. Revisa el diagnóstico.'),
        });
      } finally { botBusy = false; }
    }

    // Sirve únicamente los recursos locales incluidos en la lista permitida.
    if (req.method === 'GET') {
      const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const allowed = new Set(['/index.html', '/style.css', '/app.js', '/data.json', '/assets/live-stage.png']);
      if (!allowed.has(pathname)) return send(res, 404, { error: 'Recurso no encontrado.' });
      const file = path.join(ROOT, pathname.replace(/^\//, ''));
      const content = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': pathname.endsWith('.html') ? 'no-cache' : 'public, max-age=300' });
      return res.end(content);
    }
    return send(res, 405, { error: 'Método no permitido.' });
  } catch (error) {
    const status = error instanceof SyntaxError ? 400 : 500;
    console.error('Error de API:', error);
    return send(res, status, { error: error.message || 'Error interno del servidor.' });
  }
});

/**
 * Inicia el servidor local y prueba puertos consecutivos si el solicitado ya está ocupado.
 */
function listen(port) {
  server.once('error', (error) => {
    if (error.code === 'EADDRINUSE' && port < PORT_START + 10) return listen(port + 1);
    console.error('No se pudo iniciar el servidor:', error.message);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log('================================================');
    console.log('         ArtistIsLive AI - Inicio local');
    console.log('================================================');
    console.log(`Servidor listo: http://localhost:${port}`);
    console.log('HTML: index.html | CSS: style.css | JS: app.js | Datos: data.json');
    console.log('Mantén esta ventana abierta mientras uses la aplicación.');
  });
}
listen(PORT_START);
