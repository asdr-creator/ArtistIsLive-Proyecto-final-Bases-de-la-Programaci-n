
'use strict';

/* Lógica del cliente: estado, comunicación con la API, renderizado y eventos. */
// Estado compartido de la interfaz; los datos persistentes se cargan desde la API.
const appState = { data: null, botRunning: false, livesSyncRunning: false, toastTimer: null };
// Centraliza la búsqueda de elementos del DOM por selector.
/**
 * Devuelve el primer elemento del documento que coincide con un selector CSS.
 */
function selectElement(selector) {
  return document.querySelector(selector);
}

// Escapa caracteres especiales antes de insertar valores en plantillas HTML.
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);

/**
 * Centraliza las solicitudes HTTP a la API local y convierte las respuestas fallidas en errores legibles.
 */
async function api(path, options = {}) {
  const response = await fetch(path, {
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload.error || `Error HTTP ${response.status}`);
    error.payload = payload;
    throw error;
  }

  return payload;
}

/**
 * Muestra un mensaje temporal en la interfaz y reinicia el temporizador del aviso anterior.
 */
function showToast(message) {
  const toast = selectElement('#toast');
  toast.textContent = message;
  toast.classList.add('show');

  clearTimeout(appState.toastTimer);

  appState.toastTimer = setTimeout(
    () => toast.classList.remove('show'),
    3200
  );
}

/**
 * Convierte una fecha válida en un formato legible en español.
 */
function formatDate(value) {
  if (!value) return 'Fecha de publicación no disponible';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Fecha no disponible';
  }

  return new Intl.DateTimeFormat('es', {
    dateStyle: 'medium',
  }).format(date);
}

/**
 * Muestra la fecha normalizada cuando existe.
 * Si no se conoce el año o la zona horaria, muestra
 * el texto original que Weverse publicó.
 */
function formatNoticeDate(notice) {
  if (notice?.publishedAt) {
    return formatDate(notice.publishedAt);
  }

  if (notice?.publishedAtText) {
    return `${notice.publishedAtText} · Weverse`;
  }

  return 'Fecha de publicación no disponible';
}

// Devuelve únicamente las comunidades que la persona sigue.
function followedCommunities() {
  return (appState.data?.communities || [])
    .filter((community) => community.isFollowing);
}

/**
 * Actualiza los contadores de comunidades seguidas y avisos almacenados.
 */
function renderStats() {
  if (selectElement('#statArtists')) {
    selectElement('#statArtists').textContent = String(
      followedCommunities().length
    );
  }

  if (selectElement('#statNotices')) {
    selectElement('#statNotices').textContent = String(
      appState.data.notices.length
    );
  }

  selectElement('#artistCount').textContent =
    `${appState.data.communities.length} comunidades`;

  selectElement('#noticeCount').textContent =
    `${appState.data.notices.length} avisos`;
}

/**
 * Dibuja las tarjetas de artistas, permite cambiar su color y conecta los botones de seguimiento.
 */
function renderCommunities() {
  const list = selectElement('#communityList');
  const communities = appState.data.communities;

  if (!communities.length) {
    list.innerHTML =
      '<div class="empty-state">Todavía no hay comunidades. Añade una con el formulario inferior.</div>';
    return;
  }

  list.innerHTML = communities.map((community) => `
    <article class="community-card" style="--artist-color:${esc(community.color || '#ed5c99')}">
      <div class="community-avatar" aria-hidden="true" style="background:var(--artist-color)">
        ${esc(
          community.name
            .split(/\s+/)
            .map((part) => part[0])
            .join('')
            .slice(0, 3)
            .toUpperCase()
        )}
      </div>

      <div class="community-info">
        <strong>${esc(community.name)}</strong>
        <span>${esc(community.slug)} · Weverse</span>
        <label class="artist-color-control" title="Color identificador">Color <input type="color" value="${esc(community.color || '#ed5c99')}" data-community-color="${esc(community.id)}" aria-label="Color de ${esc(community.name)}" ${community.isFollowing ? '' : 'disabled'}></label>
      </div>

      <button
        class="follow-button ${community.isFollowing ? 'is-following' : ''}"
        type="button"
        data-follow="${esc(community.id)}"
        aria-pressed="${Boolean(community.isFollowing)}"
      >
        ${community.isFollowing ? '✓ Siguiendo' : '+ Seguir'}
      </button>
    </article>
  `).join('');

  list.querySelectorAll('[data-community-color]').forEach((input) => {
    input.addEventListener('change', () => saveCommunityColor(input.dataset.communityColor, input.value));
  });

  list.querySelectorAll('[data-follow]').forEach((button) => {
    button.addEventListener('click', () =>
      toggleFollow(button.dataset.follow)
    );
  });
}

/**
 * Guarda en el servidor el color identificador elegido para una comunidad.
 */
async function saveCommunityColor(id, color) {
  try {
    appState.data = await api(`/api/communities/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ color }) });
    renderAll(); showToast('Color del artista guardado.');
  } catch (error) { showToast(error.message); renderCommunities(); }
}

/**
 * Muestra los enlaces LIVE encontrados en índices públicos y los enlaces manuales guardados.
 */
function renderLives() {
  const select = selectElement('#liveCommunity'); const old = select.value;
  const followed = followedCommunities();
  select.innerHTML = '<option value="">Selecciona artista</option>' + followed.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if (followed.some((c) => c.id === old)) select.value = old;
  const lives = (appState.data.lives || []).filter((live) => followed.some((c) => c.id === live.communityId));
  selectElement('#liveList').innerHTML = lives.length ? lives.map((live) => `<article class="live-card" style="--artist-color:${esc(live.communityColor || appState.data.communities.find((c) => c.id === live.communityId)?.color || '#ed5c99')}"><div class="live-card-top"><span class="artist-color-dot"></span><strong>${esc(live.communityName || live.communityId)}</strong><button type="button" class="live-remove" data-remove-live="${esc(live.id)}" aria-label="Eliminar enlace">×</button></div><h3>${esc(live.title)}</h3><p>${live.source === 'weverse-public-live-index' ? 'Encontrado en el índice público de Weverse' : 'Enlace agregado manualmente'} · ${esc(formatDate(live.addedAt || live.publishedAt))}</p><a href="${esc(live.url)}" target="_blank" rel="noopener noreferrer">Abrir fuente oficial ↗</a></article>`).join('') : '<div class="live-empty"><div class="live-orbit"><span>LIVE</span></div><strong>No hay Lives públicos cargados.</strong><p>Pulsa “Buscar Lives recientes de mis artistas” para consultar las comunidades que sigues.</p></div>';
  selectElement('#liveList').querySelectorAll('[data-remove-live]').forEach((button) => button.addEventListener('click', () => removeLive(button.dataset.removeLive)));
}

/**
 * Ejecuta el recolector independiente de índices LIVE públicos de Weverse.
 */
async function syncLives() {
  const button = selectElement('#syncLivesButton');
  const message = selectElement('#livesSyncMessage');
  const output = selectElement('#livesSyncOutput');

  // Evita lanzar dos procesos si se pulsa la pestaña y el botón casi al mismo tiempo.
  if (appState.livesSyncRunning) {
    message.textContent = 'La consulta LIVE ya está en curso. Espera a que termine.';
    return;
  }

  // La consulta necesita server.mjs y Playwright; un sitio estático remoto no puede ejecutar este bot.
  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(String(location.hostname || '').toLowerCase());
  if (!isLocalHost) {
    message.textContent = 'La búsqueda automática necesita el servidor local. Abre el proyecto extraído con INICIAR.bat y entra por la dirección http://localhost que aparece en la terminal.';
    message.classList.add('error');
    output.textContent = 'La versión publicada como sitio estático no ejecuta server.mjs ni el navegador Playwright. Usa la versión local para consultar Weverse.';
    document.querySelector('#lives')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (!appState.data) {
    message.textContent = 'Todavía no se han cargado los datos. Comprueba que abriste ArtistIsLive AI mediante INICIAR.bat.';
    message.classList.add('error');
    return;
  }

  const followed = followedCommunities();
  if (!followed.length) {
    message.textContent = 'No tienes artistas seguidos. Sigue al menos una comunidad en «Mis artistas» antes de buscar Lives.';
    message.classList.add('error');
    return;
  }

  appState.livesSyncRunning = true;
  button.disabled = true;
  button.textContent = 'Consultando comunidades…';
  message.textContent = `Iniciando búsqueda pública para ${followed.length} comunidades: ${followed.map((community) => community.name).join(', ')}.`;
  message.classList.remove('error');
  output.textContent = 'Conectando con el servidor local y preparando Playwright…';

  try {
    const result = await api('/api/lives/sync', { method: 'POST', body: '{}' });
    appState.data = result.data || await api('/api/data');
    output.textContent = result.output || JSON.stringify(result.summary || {}, null, 2);
    const summary = result.summary || {};
    const diagnostics = Array.isArray(summary.diagnostics) ? summary.diagnostics : [];
    const blocked = diagnostics.filter((item) => ['restricted', 'http-error', 'error'].includes(item.status)).length;
    message.textContent = `Consulta finalizada: ${summary.linksFound || 0} enlaces públicos encontrados en ${summary.communities || followed.length} comunidades; ${summary.added || 0} nuevos y ${summary.updated || 0} actualizados.${blocked ? ` ${blocked} comunidades presentaron restricciones o errores; abre el diagnóstico para ver el detalle.` : ''} La lista puede incluir VOD; no confirma que una emisión esté ocurriendo ahora.`;
    renderAll();
  } catch (error) {
    const status = error.payload?.error || error.message;
    message.textContent = `No se pudo completar la búsqueda LIVE: ${status}`;
    message.classList.add('error');
    output.textContent = error.payload?.output || `${error.stack || error.message}

Comprueba que el proyecto está abierto mediante INICIAR.bat, que Playwright está instalado y que Edge, Chrome o Chromium está disponible.`;
  } finally {
    appState.livesSyncRunning = false;
    button.disabled = false;
    button.textContent = '↻ Buscar Lives recientes de mis artistas';
  }
}

/**
 * Valida el formulario manual opcional y guarda el enlace en la API local.
 */
async function addLive(event) {
  event.preventDefault(); const message = selectElement('#liveMessage'); message.textContent = ''; message.classList.remove('error');
  try { appState.data = await api('/api/lives', { method: 'POST', body: JSON.stringify({ communityId: selectElement('#liveCommunity').value, title: selectElement('#liveTitle').value.trim(), url: selectElement('#liveUrl').value.trim() }) });
    selectElement('#liveTitle').value = ''; selectElement('#liveUrl').value = ''; renderAll(); message.textContent = 'Enlace guardado en Lives.'; showToast('Live agregado.');
  } catch (error) { message.textContent = error.message; message.classList.add('error'); }
}
/**
 * Elimina de la colección local el enlace Live seleccionado.
 */
async function removeLive(id) {
  try { appState.data = await api(`/api/lives/${encodeURIComponent(id)}`, { method: 'DELETE' }); renderAll(); showToast('Enlace eliminado de Lives.'); } catch (error) { showToast(error.message); }
}

/**
 * Normaliza texto para hacer búsquedas sin distinguir tildes ni mayúsculas.
 */
function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Filtra el directorio de comunidades y muestra las opciones que coinciden con la búsqueda.
 */
function renderDiscovery() {
  const host = selectElement('#discoverResults');

  if (!host || !appState.data) return;

  const catalog = Array.isArray(appState.data.communityCatalog)
    ? appState.data.communityCatalog
    : [];

  selectElement('#catalogCount').textContent =
    `${catalog.length} comunidades en el directorio`;

  const query = normalizeSearch(selectElement('#communitySearch').value);

  const followed = new Map(
    appState.data.communities.map((community) => [
      community.slug,
      community,
    ])
  );

  const matches = catalog.filter((community) => {
    if (!query) return true;

    const searchable = normalizeSearch([
      community.name,
      community.slug,
      ...(community.aliases || []),
    ].join(' '));

    return searchable.includes(query);
  }).slice(0, 30);

  if (!matches.length) {
    host.innerHTML =
      '<div class="empty-state">No encontramos coincidencias en el directorio inicial. Prueba con otra escritura o utiliza el formulario de enlace oficial de abajo.</div>';
    return;
  }

  host.innerHTML = matches.map((community) => {
    const saved = followed.get(community.slug);

    return `
      <article class="discovery-card">
        <div class="community-avatar" aria-hidden="true">
          ${esc(
            community.name
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 3)
              .toUpperCase()
          )}
        </div>

        <div class="community-info">
          <strong>${esc(community.name)}</strong>
          <span>@${esc(community.slug)} · Página pública confirmada</span>
        </div>

        <a
          class="discovery-link"
          href="${esc(community.communityUrl)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          Ver ↗
        </a>

        <button
          class="follow-button ${saved ? 'is-following' : ''}"
          type="button"
          data-add-catalog="${esc(community.slug)}"
          ${saved ? 'disabled' : ''}
        >
          ${saved ? '✓ Agregada' : '+ Añadir'}
        </button>
      </article>
    `;
  }).join('');

  host.querySelectorAll('[data-add-catalog]').forEach((button) => {
    button.addEventListener('click', () =>
      addCatalogCommunity(button.dataset.addCatalog, button)
    );
  });
}

/**
 * Agrega a Mis artistas una comunidad seleccionada del directorio inicial.
 */
async function addCatalogCommunity(slug, button) {
  if (button) {
    button.disabled = true;
    button.textContent = 'Añadiendo…';
  }

  const message = selectElement('#discoveryMessage');

  message.textContent = '';
  message.classList.remove('error');

  try {
    appState.data = await api('/api/communities/from-catalog', {
      method: 'POST',
      body: JSON.stringify({ slug }),
    });

    renderAll();

    message.textContent =
      'Comunidad agregada y guardada en data.json. El bot la incluirá en su próxima consulta mientras la sigas.';

    showToast('Comunidad añadida a Mis artistas.');

  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');

    if (button) {
      button.disabled = false;
      button.textContent = '+ Añadir';
    }
  }
}

/**
 * Limpia la cabecera repetida del contenido de Weverse.
 * Conserva el texto original del comunicado.
 */
function getNoticeBodyContent(notice) {
  const raw = String(notice?.content || '')
    .replace(/\r/g, '')
    .trim();

  if (!raw) return '';

  const lines = raw.split('\n');

  while (lines.length && !lines[0].trim()) {
    lines.shift();
  }

  // Eliminar el título repetido.
  if (
    lines.length &&
    normalizeSearch(lines[0]) ===
      normalizeSearch(notice?.title || '')
  ) {
    lines.shift();
  }

  while (lines.length && !lines[0].trim()) {
    lines.shift();
  }

  // Eliminar el botón Share.
  if (lines.length && /^share$/i.test(lines[0].trim())) {
    lines.shift();
  }

  while (lines.length && !lines[0].trim()) {
    lines.shift();
  }

  // Eliminar la fecha de la cabecera si ya aparece arriba.
  const datePattern =
    /^(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{1,2}:\d{2}(?:\s*[AP]M)?$/i;

  if (lines.length && datePattern.test(lines[0].trim())) {
    lines.shift();
  }

  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Genera resúmenes automáticos en español a partir de palabras clave.
 * No utiliza una API externa ni inventa datos que no estén presentes.
 */
function generateNoticeSummary(notice) {
  const title = String(notice.title || '')
    .replace(/^\[NOTICE\]\s*/i, '')
    .trim();

  const content = getNoticeBodyContent(notice);
  const text = `${title}\n${content}`;
  const normalized = normalizeSearch(text);

  if (!content) {
    return `Comunicado oficial de ${notice.communityName || 'la comunidad'}. Consulta la publicación original para conocer los detalles.`;
  }

  const eventName = title
    .replace(
      /\s*(?:ticket reservation\s*(?:&|and)\s*admission instruction|admission instruction|ticket information)\s*$/i,
      ''
    )
    .trim();

  // Avisos sobre conciertos y entradas.
  if (
    /ticket|reservation|admission|concert|tour|presale|entrada|boleto|concierto|gira/.test(normalized)
  ) {
    const details = [];

    if (/show date|concert date|event date/.test(normalized)) {
      details.push('fechas y horarios');
    }

    if (/\bvenue\b/.test(normalized)) {
      details.push('recinto del evento');
    }

    if (/ticket price|ticket fee/.test(normalized)) {
      details.push('precios de las entradas');
    }

    if (/age rating|age restriction/.test(normalized)) {
      details.push('clasificación por edad');
    }

    if (/ticket limit|purchase limit/.test(normalized)) {
      details.push('límites de compra');
    }

    let summary =
      `El aviso reúne las instrucciones para reservar entradas y acceder a ${eventName || 'el evento'}.`;

    if (details.length) {
      summary += ` Incluye ${details.join(', ')}.`;
    }

    return summary;
  }

  // Avisos sobre productos oficiales.
  if (
    /merchandise|official merch|merch sale|product sale|goods|mercancia|productos oficiales/.test(normalized)
  ) {
    const details = [];

    if (/sales period|sale period|on sale|pre.?order/.test(normalized)) {
      details.push('periodo de venta o preventa');
    }

    if (/shipping|delivery|shipment/.test(normalized)) {
      details.push('información de envío');
    }

    return `El comunicado contiene información sobre productos oficiales de ${notice.communityName || 'la comunidad'}.${details.length ? ` Incluye ${details.join(' y ')}.` : ''}`;
  }

  // Avisos relacionados con transmisiones.
  if (
    /live broadcast|live streaming|livestream|weverse live|transmission/.test(normalized)
  ) {
    return `El aviso contiene información relacionada con una transmisión en directo de ${notice.communityName || 'la comunidad'}. Consulta el comunicado completo para conocer los detalles.`;
  }

  // Avisos relacionados con eventos y actividades.
  if (
    /event|schedule|timetable|festival|exhibition|evento|actividad/.test(normalized)
  ) {
    return `El comunicado anuncia información sobre una actividad o evento de ${notice.communityName || 'la comunidad'}. Revisa el contenido completo para consultar las fechas, horarios y condiciones anunciadas.`;
  }

  // Resumen general para avisos sin categoría identificada.
  return `Comunicado oficial de ${notice.communityName || 'la comunidad'}: ${eventName || 'contiene información e indicaciones importantes'}. Consulta el texto completo para conocer todos los detalles.`;
}

/**
 * Construye las tarjetas de Highlights y Clean Feed.
 * Incluye fecha, resumen, vista previa y contenido desplegable.
 */
function noticeCard(notice, compact = false) {
  const isReference =
    notice.recordType === 'verified-reference';

  const isPartial = notice.contentStatus === 'partial';

  const label = isReference
    ? 'REFERENCIA VERIFICADA'
    : 'IMPORTADO POR BOT';

  const bodyContent = getNoticeBodyContent(notice);

  // Utilizar el resumen guardado si existe.
  // Si está vacío, generar uno automáticamente.
  const summary = String(notice.summary || '').trim()
    || generateNoticeSummary(notice);

  const previewSource = summary;
  const previewLimit = compact ? 260 : 420;

  const preview = previewSource
    ? (
        previewSource.length > previewLimit
          ? `${previewSource.slice(0, previewLimit).trimEnd()}…`
          : previewSource
      )
    : 'Metadatos públicos del aviso. Abre la publicación original para consultar todos los detalles.';

  const showFullContent = Boolean(
    bodyContent && bodyContent !== summary
  );

  const contentLabel = bodyContent
    ? `Leer contenido público (${bodyContent.length.toLocaleString('es')} caracteres)`
    : '';

  return `
    <article class="${compact ? 'feed-item' : 'notice-card'}" style="--artist-color:${esc(appState.data.communities.find((c) => c.id === notice.communityId)?.color || '#ed5c99')}">

      <div class="notice-meta">
        <span class="tag ${isReference ? 'reference' : ''}">
          ${label}
        </span>

        ${isPartial ? '<span class="tag partial">CONTENIDO PARCIAL</span>' : ''}

        <strong class="notice-community">
          <span class="artist-color-dot"></span>${esc(
            notice.communityName ||
            notice.communityId ||
            'Comunidad'
          )}
        </strong>

        <span>· ${esc(formatNoticeDate(notice))}</span>
      </div>

      <h3>${esc(notice.title)}</h3>

      <p>${esc(preview)}</p>

      ${showFullContent ? `
        <details class="notice-content" style="margin-top: 0.75rem;">

          <summary style="cursor: pointer; font-weight: 600;">
            ${esc(contentLabel)}
          </summary>

          <div
            class="notice-content-text"
            style="
              white-space: pre-wrap;
              overflow-wrap: anywhere;
              max-height: 420px;
              overflow-y: auto;
              margin-top: 0.65rem;
              padding: 0.85rem;
              border-radius: 0.65rem;
              background: rgba(127,127,127,0.10);
            "
          >${esc(bodyContent)}</div>

        </details>
      ` : ''}

      <div class="notice-actions">

        <small>
          ${
            isReference
              ? 'Registro real de referencia; no lo importó el bot.'
              : (
                  isPartial
                    ? 'Weverse restringe parte del aviso. Se muestra únicamente el contenido visible públicamente.'
                    : (
                        notice.content
                          ? 'Contenido visible recopilado desde la página pública.'
                          : 'Metadatos recopilados desde la página pública.'
                      )
                )
          }
        </small>

        <a
          href="${esc(notice.url)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          Ver original ↗
        </a>

      </div>
    </article>
  `;
}

/**
 * Filtra los avisos para conservar solo los de las comunidades que sigue la persona.
 */
function visibleNotices() {
  const followed = new Set(
    followedCommunities().map((community) => community.id)
  );

  return appState.data.notices.filter((notice) =>
    followed.has(notice.communityId)
  );
}

/**
 * Actualiza el módulo Highlights y vuelve a dibujar Clean Feed.
 */
function renderNotices() {
  const notices = visibleNotices();

  selectElement('#noticeList').innerHTML = notices.length
    ? notices.map((notice) => noticeCard(notice)).join('')
    : '<div class="empty-state">No hay avisos guardados para las comunidades que sigues. Ejecuta el bot para consultar avisos públicos.</div>';

  renderCleanFeed();
}

/**
 * Aplica los filtros de comunidad y texto y presenta el feed resultante.
 */
function renderCleanFeed() {
  const followed = followedCommunities();
  const select = selectElement('#feedCommunity');

  const oldSelection = select.value || 'all';

  select.innerHTML =
    '<option value="all">Todas</option>' +
    followed.map((item) => `
      <option value="${esc(item.id)}">
        ${esc(item.name)}
      </option>
    `).join('');

  select.value = [...select.options].some(
    (option) => option.value === oldSelection
  )
    ? oldSelection
    : 'all';

  const query = normalizeSearch(selectElement('#feedSearch').value);
  const communityId = select.value;

  const notices = visibleNotices().filter((notice) => {
    const matchesCommunity =
      communityId === 'all' ||
      notice.communityId === communityId;

    // Buscar también dentro del contenido del aviso
    // y de la fecha original de Weverse.
    const searchable = normalizeSearch([
      notice.title,
      notice.summary,
      notice.content,
      notice.publishedAtText,
      notice.communityName,
    ].join(' '));

    const matchesText =
      !query || searchable.includes(query);

    return matchesCommunity && matchesText;
  });

  selectElement('#cleanFeedList').innerHTML = notices.length
    ? notices.map((notice) => noticeCard(notice, true)).join('')
    : '<div class="empty-state">No hay resultados con esos filtros.</div>';
}

/**
 * Restaura en los controles de la interfaz las preferencias guardadas.
 */
function renderPreferences() {
  const prefs = appState.data.preferences || {};

  const frequency = [
    'daily',
    '12h',
    'realtime',
  ].includes(prefs.frequency)
    ? prefs.frequency
    : 'daily';

  const time =
    /^([01]\d|2[0-3]):[0-5]\d$/.test(prefs.time || '')
      ? prefs.time
      : '20:00';

  document
    .querySelectorAll('input[name="frequency"]')
    .forEach((input) => {
      input.checked = input.value === frequency;
    });

  selectElement('#digestTime').value = time;

  const channels = Array.isArray(prefs.selectedChannels)
    ? prefs.selectedChannels
    : ['push'];

  document
    .querySelectorAll('input[name="channel"]')
    .forEach((input) => {
      input.checked = channels.includes(input.value);
    });

  const alerts = prefs.alerts || {
    lives: true,
    official: true,
    members: true,
    merch: false,
    fan: false,
  };

  document.querySelectorAll('[data-alert]').forEach((input) => {
    input.checked = Boolean(alerts[input.dataset.alert]);
  });

  updateNotificationEstimate();
}

/**
 * Calcula una estimación visual según la frecuencia y las categorías de alerta seleccionadas.
 */
function updateNotificationEstimate() {
  const frequency =
    document.querySelector('input[name="frequency"]:checked')?.value ||
    'daily';

  const activeCount = [
    ...document.querySelectorAll('[data-alert]:checked'),
  ].length;

  const estimate =
    frequency === 'daily'
      ? 1
      : frequency === '12h'
        ? 2
        : Math.max(1, activeCount * 2);

  selectElement('#notificationEstimate').textContent =
    `Recibirás aprox. ${estimate} notificación${estimate === 1 ? '' : 'es'} al día`;
}

/**
 * Coordina el refresco de todos los módulos que dependen de los datos cargados.
 */
function renderAll() {
  renderStats();
  renderCommunities();
  renderDiscovery();
  renderNotices();
  renderPreferences();
  renderLives();

  selectElement('#connectionText').textContent = 'data.json conectado';
  selectElement('.state-light').classList.add('connected');
}

/**
 * Obtiene los datos del servidor local y prepara la interfaz o muestra un mensaje de error.
 */
async function loadData() {
  try {
    appState.data = await api('/api/data');
    renderAll();

  } catch (error) {
    selectElement('#connectionText').textContent =
      'No se pudo leer data.json';

    selectElement('#noticeList').innerHTML = `
      <div class="empty-state">
        ${esc(error.message)}.
        Ejecuta INICIAR.bat para abrir la aplicación mediante el servidor local.
      </div>
    `;

    selectElement('.state-light').classList.remove('connected');
  }
}

/**
 * Cambia el estado de seguimiento de una comunidad sin eliminar su registro.
 */
async function toggleFollow(id) {
  try {
    appState.data = await api(
      `/api/communities/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ toggleFollow: true }),
      }
    );

    renderAll();

    showToast(
      'Preferencia de seguimiento guardada en data.json.'
    );

  } catch (error) {
    showToast(error.message);
  }
}

/**
 * Valida un enlace de Weverse y obtiene el identificador de la comunidad.
 */
function parseCommunityUrl(value) {
  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error('Escribe un enlace válido de Weverse.');
  }

  if (
    url.protocol !== 'https:' ||
    !['weverse.io', 'www.weverse.io'].includes(
      url.hostname.toLowerCase()
    )
  ) {
    throw new Error(
      'Por seguridad, solo se aceptan enlaces HTTPS del dominio oficial weverse.io.'
    );
  }

  const parts = url.pathname.split('/').filter(Boolean);

  if (
    !parts.length ||
    !/^[a-z0-9_-]{2,40}$/i.test(parts[0])
  ) {
    throw new Error(
      'El enlace debe apuntar a una comunidad, por ejemplo weverse.io/nct127.'
    );
  }

  return {
    slug: parts[0].toLowerCase(),
    communityUrl: `https://weverse.io/${parts[0].toLowerCase()}`,
  };
}

/**
 * Valida y registra una comunidad nueva a partir del nombre y su URL oficial.
 */
async function addCommunity(event) {
  event.preventDefault();

  const name = selectElement('#artistName').value.trim();
  const url = selectElement('#artistUrl').value.trim();
  const message = selectElement('#communityFormMessage');

  message.textContent = '';
  message.classList.remove('error');

  try {
    if (name.length < 2 || name.length > 40) {
      throw new Error(
        'El nombre debe tener entre 2 y 40 caracteres.'
      );
    }

    const parsed = parseCommunityUrl(url);

    if (
      appState.data.communities.some(
        (item) => item.slug === parsed.slug
      )
    ) {
      throw new Error(
        'Esa comunidad ya está registrada; no se permiten duplicados.'
      );
    }

    appState.data = await api('/api/communities', {
      method: 'POST',
      body: JSON.stringify({ name, ...parsed }),
    });

    selectElement('#communityForm').reset();

    renderAll();

    message.textContent =
      'Comunidad añadida y guardada en data.json.';

    showToast('Nueva comunidad registrada.');

  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
  }
}

/**
 * Solicita al servidor la ejecución del recolector y presenta el diagnóstico devuelto.
 */
async function runBot() {
  if (appState.botRunning) return;

  appState.botRunning = true;

  const button = selectElement('#runBotButton');
  const badge = selectElement('#botBadge');
  const box = selectElement('#botMessage');

  button.disabled = true;
  button.textContent = '◌ Consultando páginas públicas…';

  badge.textContent = 'CONSULTANDO';
  badge.className = 'status-badge status-running';

  box.hidden = false;
  box.className = 'bot-message';

  box.textContent =
    'El bot está revisando las páginas públicas de tus comunidades. Puede tardar varios minutos si Weverse limita la carga.';

  selectElement('#botOutput').textContent = 'Consulta en curso…';

  try {
    const result = await api('/api/bot/run', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    selectElement('#botOutput').textContent =
      result.output ||
      JSON.stringify(result.summary || result, null, 2);

    appState.data = await api('/api/data');

    renderAll();

    const summary = result.summary || {};

    const added = Number(summary.imported || 0);
    const updated = Number(summary.updated || 0);
    const pagesWithLinks = Number(summary.pagesWithLinks || 0);
    const browserUnavailable = Number(summary.browserUnavailable || 0);
    const restrictedPages = Number(summary.restrictedPages || 0);
    const partialPages = Number(summary.partialPages || 0);
    const pagesChecked = Number(summary.pagesChecked || 0);

    if (added + updated > 0) {
      box.className = 'bot-message success';

      box.textContent =
        `Consulta terminada: ${added} aviso(s) nuevo(s) y ${updated} actualizado(s).${partialPages ? ` Se conservaron datos visibles de ${partialPages} página(s) parcial(es).` : ''} Los datos se guardaron en data.json.`;

      badge.textContent = 'DATOS ACTUALIZADOS';
      badge.className = 'status-badge status-success';

    } else if (browserUnavailable > 0) {
      box.className = 'bot-message error';

      box.textContent =
        `No se guardaron avisos: el navegador no estuvo disponible en ${browserUnavailable} intento(s). Revisa el diagnóstico técnico; la consulta no pudo completar el renderizado.`;

      badge.textContent = 'NAVEGADOR NO DISPONIBLE';
      badge.className = 'status-badge status-error';

    } else if (restrictedPages > 0) {
      box.className = 'bot-message error';

      box.textContent =
        'Weverse respondió con una restricción o verificación en alguna página. El bot se detuvo sin intentar superarla.';

      badge.textContent = 'ACCESO RESTRINGIDO';
      badge.className = 'status-badge status-error';

    } else if (pagesChecked > 0 && pagesWithLinks === 0) {
      box.className = 'bot-message';

      box.textContent =
        'La consulta terminó, pero no se localizaron enlaces válidos de avisos en las páginas revisadas. Esto no demuestra que no existan avisos; consulta el diagnóstico por página.';

      badge.textContent = 'SIN ENLACES DETECTADOS';
      badge.className = 'status-badge status-idle';

    } else {
      box.className = 'bot-message';

      box.textContent =
        'La consulta terminó sin registros nuevos. Comprueba si los avisos encontrados ya estaban guardados en data.json.';

      badge.textContent = 'SIN AVISOS NUEVOS';
      badge.className = 'status-badge status-idle';
    }

  } catch (error) {
    box.hidden = false;
    box.className = 'bot-message error';
    box.textContent = error.message;

    badge.textContent = 'REVISAR';
    badge.className = 'status-badge status-error';

    selectElement('#botOutput').textContent =
      error.payload?.output || error.message;

  } finally {
    appState.botRunning = false;
    button.disabled = false;

    button.innerHTML =
      '<span aria-hidden="true">◉</span> Buscar avisos ahora';
  }
}

/**
 * Recoge los controles de Notification Center y guarda las preferencias en la API.
 */
async function savePreferences(event) {
  event?.preventDefault();

  const alerts = {};

  document.querySelectorAll('[data-alert]').forEach((input) => {
    alerts[input.dataset.alert] = input.checked;
  });

  const preferences = {
    frequency:
      document.querySelector('input[name="frequency"]:checked')?.value ||
      'daily',

    time: selectElement('#digestTime').value,

    selectedChannels: [
      ...document.querySelectorAll('input[name="channel"]:checked'),
    ].map((input) => input.value),

    alerts,

    officialNotices: Boolean(alerts.official),
    lives: Boolean(alerts.lives),

    dailyDigest:
      document.querySelector('input[name="frequency"]:checked')?.value === 'daily',
  };

  try {
    appState.data = await api('/api/preferences', {
      method: 'PATCH',
      body: JSON.stringify(preferences),
    });

    selectElement('#preferencesMessage').textContent =
      'Preferencias guardadas en data.json.';

    selectElement('#preferencesMessage').classList.remove('error');

    showToast('Preferencias actualizadas.');

  } catch (error) {
    selectElement('#preferencesMessage').textContent = error.message;
    selectElement('#preferencesMessage').classList.add('error');
  }
}

/**
 * Inicializa el tema visual a partir de la preferencia almacenada en el navegador.
 */
function initTheme() {
  const saved = localStorage.getItem('artistislive-theme');

  if (saved === 'light') {
    document.body.classList.add('light');
  }

  selectElement('#themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('light');

    localStorage.setItem(
      'artistislive-theme',
      document.body.classList.contains('light')
        ? 'light'
        : 'dark'
    );
  });
}

/**
 * Conecta los eventos de la interfaz, carga los datos iniciales y prepara los módulos.
 */
function init() {
  initTheme();

  selectElement('#communityForm').addEventListener('submit', addCommunity);
  selectElement('#liveForm').addEventListener('submit', addLive);
  selectElement('#syncLivesButton').addEventListener('click', syncLives);
  // La pestaña superior Lives también inicia la búsqueda, además de abrir la sección.
  const livesNavLink = selectElement('.main-nav a[href="#lives"]');
  livesNavLink?.addEventListener('click', (event) => {
    event.preventDefault();
    selectElement('#lives')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (location.hash !== '#lives') history.replaceState(null, '', '#lives');
    // Se deja un pequeño margen para que la persona vea la sección antes del mensaje de estado.
    syncLives();
  });

  selectElement('#discoverForm').addEventListener('submit', (event) => {
    event.preventDefault();
  });

  selectElement('#communitySearch').addEventListener(
    'input',
    renderDiscovery
  );

  selectElement('#discoverClear').addEventListener('click', () => {
    selectElement('#communitySearch').value = '';
    renderDiscovery();
    selectElement('#communitySearch').focus();
  });

  selectElement('#runBotButton').addEventListener('click', runBot);

  selectElement('#preferencesForm').addEventListener(
    'submit',
    savePreferences
  );

  selectElement('#preferencesForm').addEventListener(
    'change',
    updateNotificationEstimate
  );

  selectElement('#feedSearch').addEventListener(
    'input',
    renderCleanFeed
  );

  selectElement('#feedCommunity').addEventListener(
    'change',
    renderCleanFeed
  );

  loadData();
}

// Espera a que el HTML exista antes de enlazar eventos y solicitar los datos.
document.addEventListener('DOMContentLoaded', init);
