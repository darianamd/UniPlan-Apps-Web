'use strict';

/* =========================================================
   CONFIGURACIÓN DE LA API  (ajusta aquí tus rutas reales)
   ========================================================= */
const API_URL = 'http://localhost:3000/api';
const LOGIN_URL = '../Inicio de Sesion/InicioSesion.html';

const EP = {
  salas:          '/salas',                                   // GET  -> lista de salas
  semaforo:       '/admin/semaforo',                          // GET  -> { nivel, porcentaje, modo, sensor_activo }
  misReservas:    '/reservas/mis-reservas',                   // GET  -> reservas del usuario
  crear:          '/reservas',                                // POST -> { sala_id, fecha, hora_inicio, hora_fin }
  cancelar:       (id) => `/reservas/${id}/cancelar`          // PUT
};
const CANCEL_METHOD = 'PUT';
const MAP_REFRESH_MS = 5000;
const LIST_REFRESH_MS = 10000;

class NetworkError extends Error {}
let offline = false;

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = (localStorage.getItem('token') || '').replace(/['"]+/g, '');
  if (token) headers.Authorization = 'Bearer ' + token;

  let res;
  try {
    res = await fetch(API_URL + path, { method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    throw new NetworkError('Sin conexión con el servidor');
  }
  if (res.status === 401) {
    localStorage.clear();
    location.href = LOGIN_URL;
    throw new Error('Sesión expirada');
  }
  let data = null;
  try { data = await res.json(); } catch (e) { /* sin cuerpo */ }
  if (!res.ok) throw new Error((data && (data.mensaje || data.message || data.error)) || `Error ${res.status}`);
  return data;
}

function goOffline() {
  if (offline) return;
  offline = true;
  console.warn('API no disponible.');
  toast('Sin conexión con el servidor');
}

/* =========================================================
   UTILIDADES
   ========================================================= */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const asArray = (d) => Array.isArray(d) ? d : ((d && (d.salas || d.reservas || d.data || d.ocupadas)) || []);
const pad = (n) => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const fmtTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const fmtId = (n) => '#' + String(n).padStart(4, '0');
const toMin = (v) => {
  if (typeof v === 'number') return v;
  const [h, m] = String(v).split(':').map(Number);
  return h * 60 + (m || 0);
};

const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fmtLong = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.id);
  toast.id = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- Normalizadores (aceptan nombres de campos en español o inglés) ---------- */
const normSala = (s) => ({
  id: Number(s.id ?? s.id_sala),
  name: s.nombre ?? s.name ?? `Sala ${s.id ?? s.id_sala}`,
  cap: Number(s.capacidad ?? s.cap ?? 0),
  tipo: s.tipo,
  estado: String(s.estado_actual ?? s.estado ?? 'libre').toLowerCase()
});
const normRes = (r) => ({
  id: Number(r.id ?? r.id_reserva),
  room: Number(r.sala_id ?? r.id_sala ?? r.room),
  date: String(r.fecha ?? r.date).slice(0, 10),
  start: toMin(r.hora_inicio ?? r.start),
  end: toMin(r.hora_fin ?? r.end),
  name: r.nombre_sala,
  status: String(r.estado ?? r.status ?? 'activa').toLowerCase().startsWith('cancel') ? 'cancelled' : 'active'
});
const LEVEL_MAP = { verde: 'verde', baja: 'verde', green: 'verde', amarillo: 'amarillo', media: 'amarillo', yellow: 'amarillo', rojo: 'rojo', alta: 'rojo', red: 'rojo' };
const LEVEL_TEXT = { verde: 'baja', amarillo: 'media', rojo: 'alta' };

/* =========================================================
   HEADER: pestañas (sin recargar) y menú de usuario
   ========================================================= */
const navTabs = document.querySelectorAll('.nav-tab');
let mapTimer = null;

function showView(name, { refresh = true } = {}) {
  if (name !== 'mapa' && name !== 'reservas') name = 'mapa';
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
  navTabs.forEach((t) => {
    const on = t.dataset.view === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on);
  });
  document.body.dataset.view = name;
  window.scrollTo(0, 0);

  clearInterval(mapTimer);
  if (name === 'mapa') {
    if (refresh) loadMapa();
    mapTimer = setInterval(loadMapa, MAP_REFRESH_MS);   // el semáforo se actualiza solo
  } else {
    if (refresh) loadReservas().then(renderAll);
    mapTimer = setInterval(() => loadReservas().then(renderList), LIST_REFRESH_MS);
  }
}
const onHash = (opts) => showView(location.hash.replace('#', ''), opts);

navTabs.forEach((t) => t.addEventListener('click', () => {
  if (location.hash === '#' + t.dataset.view) showView(t.dataset.view);
  else location.hash = t.dataset.view;
}));
window.addEventListener('hashchange', () => onHash());
document.querySelector('.brand').addEventListener('click', (e) => { e.preventDefault(); location.hash = 'mapa'; });

const ub = $('userBtn'), um = $('userMenu');
ub.addEventListener('click', (e) => {
  e.stopPropagation();
  const open = um.classList.toggle('open');
  ub.setAttribute('aria-expanded', open);
});
document.addEventListener('click', () => { um.classList.remove('open'); ub.setAttribute('aria-expanded', 'false'); });
$('logoutLink').addEventListener('click', (e) => {
  e.preventDefault();
  localStorage.clear();
  location.href = LOGIN_URL;
});

/* =========================================================
   VISTA MAPA
   ========================================================= */
let ROOMS = {};          // { id: { name, cap } } -> salas privadas, compartidas con Mis reservas

const monitor = '<svg viewBox="0 0 48 48" fill="none" stroke="#1F2147" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="8" width="36" height="25" rx="3"/><path d="M18 41h12M24 33v8"/></svg>';
function fillBox(id, n, cls, html, label) {
  const box = $(id);
  for (let i = 1; i <= n; i++) {
    const d = document.createElement('div');
    d.className = cls;
    d.tabIndex = 0;
    d.setAttribute('aria-label', `${label} ${i}`);
    if (html) d.innerHTML = html;
    box.appendChild(d);
  }
}
fillBox('tables', 20, 'table', '', 'Mesa');
fillBox('shelves', 10, 'shelf', '', 'Estante');
fillBox('chairs', 4, 'chair', monitor, 'Silla para computadora');

const ICON_SALA = (accent) => `<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="#2B2E4A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="8" width="36" height="20" rx="4"/><path d="M6 28h36M12 28v12M36 28v12M16 34h16"/><path d="M14 16h8M14 21h5" stroke="${accent}"/></svg>`;

function renderSemaforo(sem) {
  const nivel = sem ? LEVEL_MAP[String(sem.nivel).toLowerCase()] : null;
  const dot = document.querySelector('.pill .dot');
  $('view-mapa').dataset.level = nivel || 'verde';
  dot.style.background = nivel ? '' : '#94A3B8';
  if (!nivel) {
    $('pillText').textContent = sem ? 'Sin datos del sensor' : 'Ocupación no disponible';
    return;
  }
  const pct = sem.porcentaje;
  $('pillText').textContent = `Ocupación ${LEVEL_TEXT[nivel]}${pct != null ? ' · ' + Math.round(pct) + '%' : ''}`;
}

function renderCards(salas) {
  $('cards').innerHTML = salas.map((s) => {
    // Forzamos a que siempre se vea como "Libre" y con su botón
    return `
      <article class="card free">
        ${ICON_SALA('#13A98B')}
        <div><h2>${esc(s.name)}</h2><small>${s.cap} personas</small></div>
        <span class="chip free"><i></i><span>Libre</span></span>
        <button class="card-btn" data-reservar="${s.id}">Reservar</button>
      </article>`;
  }).join('');
}


async function loadSemaforo() {
  try {
    renderSemaforo(await api(EP.semaforo));
    offline = false;
  } catch (e) {
    console.error(e);
    if (e instanceof NetworkError) goOffline();
    renderSemaforo(null);               // nunca se muestran datos inventados
  }
}

async function loadSalas() {
  let salas;
  try {
    salas = asArray(await api(EP.salas)).map(normSala);
  } catch (e) {
    console.error(e);                   // se conservan las tarjetas que ya están en pantalla
    return;
  }
  const privadas = salas.filter((s) => !s.tipo || s.tipo === 'sala_privada');
  ROOMS = Object.fromEntries(privadas.map((s) => [s.id, { name: s.name, cap: s.cap }]));
  ensureSelRoom();
  renderCards(privadas);
  if (!$('view-reservas').hidden) renderRooms();
}

const loadMapa = () => Promise.all([loadSemaforo(), loadSalas()]);

/* =========================================================
   VISTA MIS RESERVAS (misma lógica que el administrador)
   ========================================================= */
const H_START = 8, H_END = 20;

const now = new Date();
const todayIso = toIso(now.getFullYear(), now.getMonth(), now.getDate());
let reservations = [];
let tab = 'active';
let view = { y: now.getFullYear(), m: now.getMonth() };
const sel = { room: 1, date: todayIso, start: 14 * 60, end: 16 * 60 };

const roomOf = (id) => ROOMS[id] || { name: `Sala ${id}`, cap: '-' };
function ensureSelRoom() {
  if (!ROOMS[sel.room]) { const first = Object.keys(ROOMS)[0]; if (first) sel.room = Number(first); }
}

async function loadReservas() {
  try {
    reservations = asArray(await api(EP.misReservas)).map(normRes);
  } catch (e) {
    console.error(e);
    toast(e.message);
  }
}

/* ---------- Listado ---------- */
function renderList() {
  const act = reservations.filter((r) => r.status === 'active');
  const can = reservations.filter((r) => r.status === 'cancelled');
  $('countActive').textContent = act.length;
  $('countCancelled').textContent = can.length;

  const items = (tab === 'active' ? act : can).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  if (!items.length) {
    $('reservations').innerHTML = `<p style="padding: 20px; color: #64748b;">No hay reservas ${tab === 'active' ? 'activas' : 'canceladas'}.</p>`;
    return;
  }

  $('reservations').innerHTML = items.map((r) => {
    const activa = r.status === 'active';
    return `
      <div class="reserva-card">
        <div class="reserva-icon">🖥️</div>
        <div class="reserva-info">
          <div class="reserva-title-row">
            <h4>${esc(r.name || roomOf(r.room).name)}</h4>
            <span class="status ${activa ? 'activa' : 'cancelada-tag'}">● ${activa ? 'Activa' : 'Cancelada'}</span>
          </div>
          <p class="fecha">${fmtLong(r.date)}</p>
          <div class="detalles-row">
            <span class="id">${fmtId(r.id)}</span>
            <span>⏱ ${fmtTime(r.start)} - ${fmtTime(r.end)}</span>
          </div>
        </div>
        ${activa ? `<button class="btn-cancelar-reserva" data-cancel="${r.id}">Cancelar reserva</button>` : ''}
      </div>`;
  }).join('');
}

function setTab(name) {
  tab = name;
  document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  renderList();
}
document.querySelectorAll('.filter-btn').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

/* ---------- Cancelar reserva ---------- */
$('reservations').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-cancel]');
  if (!btn || !confirm('¿Estás seguro de que deseas cancelar esta reserva?')) return;
  try {
    await api(EP.cancelar(btn.dataset.cancel), { method: CANCEL_METHOD });
  } catch (err) {
    toast('Error al cancelar: ' + err.message);
    return;
  }
  await loadReservas();
  renderList();
  toast('Reserva cancelada exitosamente');
});

/* ---------- Panel Nueva reserva: sala ---------- */
// Salas de respaldo: se usan si ROOMS aún está vacío (API sin respuesta, error en /semaforo, tipo distinto, etc.)
const DEFAULT_ROOMS = { 1: { name: 'Sala 1', cap: 4 }, 2: { name: 'Sala 2', cap: 6 } };

function renderRooms() {
  // 0. Si el mapa no pudo llenar ROOMS, usamos las salas de respaldo para que siempre se vean las tarjetas
  if (!Object.keys(ROOMS).length) ROOMS = { ...DEFAULT_ROOMS };
  ensureSelRoom();

  // 1. Revisamos si venimos de haber hecho clic en el mapa
  const salaGuardada = localStorage.getItem('sala_a_reservar');
  if (salaGuardada) {
    sel.room = Number(salaGuardada);
    localStorage.removeItem('sala_a_reservar'); // Limpiamos para que no se quede pegada
  }

  // 2. Dibujamos los botones con el diseño de "sala-option" (como el del admin)
  const container = document.getElementById('roomChips');
  if (!container) return;
  
  container.innerHTML = Object.entries(ROOMS).map(([id, r]) => {
    const on = Number(id) === sel.room;
    return `
      <div class="sala-option ${on ? 'selected' : ''}" data-room="${id}">
        ${esc(r.name)} · ${r.cap} personas
        ${on ? '<div class="check-icon">✓</div>' : ''}
      </div>
    `;
  }).join('');
}

// 3. Lógica para cuando el usuario hace clic en una sala manualmente
$('roomChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-room]');
  if (b) { 
    sel.room = Number(b.dataset.room); 
    renderRooms(); 
    renderSummary(); 
  }
});
/* ---------- Calendario ---------- */
function renderCalendar() {
  $('monthLabel').textContent = `${MONTHS[view.m].toUpperCase()} ${view.y}`;
  const offset = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const total = new Date(view.y, view.m + 1, 0).getDate();
  let html = '<span></span>'.repeat(offset);
  for (let d = 1; d <= total; d++) {
    const iso = toIso(view.y, view.m, d);
    const cls = ['num', iso < todayIso && 'disabled', iso === sel.date && 'selected'].filter(Boolean).join(' ');
    html += `<span class="${cls}" data-date="${iso}">${d}</span>`;
  }
  $('calDays').innerHTML = html;
}
$('calDays').addEventListener('click', (e) => {
  const d = e.target.closest('[data-date]');
  if (d && !d.classList.contains('disabled')) { sel.date = d.dataset.date; renderCalendar(); renderSummary(); }
});
$('prevMonth').addEventListener('click', () => { view.m--; if (view.m < 0) { view.m = 11; view.y--; } renderCalendar(); });
$('nextMonth').addEventListener('click', () => { view.m++; if (view.m > 11) { view.m = 0; view.y++; } renderCalendar(); });

/* ---------- Horario ---------- */
// Se crean una sola vez: selects de 08:00 a 20:00 y botones de 08:00 a 19:00
for (let h = H_START; h <= H_END; h++) {
  $('startSel').add(new Option(fmtTime(h * 60), h * 60));
  $('endSel').add(new Option(fmtTime(h * 60), h * 60));
  if (h < H_END) {
    $('slots').insertAdjacentHTML('beforeend', `<button class="time-btn" data-time="${h * 60}">${fmtTime(h * 60)}</button>`);
  }
}

function renderTime() {
  $('startSel').value = sel.start;
  $('endSel').value = sel.end;
  $('slots').querySelectorAll('.time-btn').forEach((b) => {
    const t = Number(b.dataset.time);
    b.classList.toggle('selected', t >= sel.start && t <= sel.end);
  });
}
$('slots').addEventListener('click', (e) => {
  const b = e.target.closest('[data-time]');
  if (!b) return;
  sel.start = Number(b.dataset.time);
  sel.end = sel.start + 60;
  renderTime(); renderSummary();
});
$('startSel').addEventListener('change', (e) => { sel.start = Number(e.target.value); renderTime(); renderSummary(); });
$('endSel').addEventListener('change', (e) => { sel.end = Number(e.target.value); renderTime(); renderSummary(); });

/* ---------- Resumen y confirmación ---------- */
function renderSummary() {
  const horas = (sel.end - sel.start) / 60;
  const [y, m, d] = sel.date.split('-').map(Number);
  $('confirmBtn').disabled = horas <= 0;
  $('summary').textContent = horas > 0
    ? `${roomOf(sel.room).name} · ${d} de ${MONTHS[m - 1]} de ${y} · ${fmtTime(sel.start)} - ${fmtTime(sel.end)} (${horas} h)`
    : 'La hora de fin debe ser posterior a la hora de inicio';
}

$('confirmBtn').addEventListener('click', async () => {
  const btn = $('confirmBtn');
  btn.disabled = true;                          // evita reservas duplicadas por doble clic
  try {
    await api(EP.crear, { method: 'POST', body: {
      sala_id: sel.room, fecha: sel.date,
      hora_inicio: fmtTime(sel.start) + ':00', hora_fin: fmtTime(sel.end) + ':00'
    } });
  } catch (err) {
    toast('Error: ' + err.message);             // p. ej. traslape detectado por el servidor
    renderSummary();
    return;
  }
  await loadReservas();
  setTab('active');
  renderSummary();
  toast('¡Reserva confirmada con éxito!');
});

function renderPanel() {
  // Revisar si venimos del modal
  const salaGuardada = localStorage.getItem('sala_a_reservar');
  if (salaGuardada) {
    sel.room = Number(salaGuardada);
    localStorage.removeItem('sala_a_reservar');
  }
  renderRooms(); renderCalendar(); renderTime(); renderSummary();
}
function renderAll() { renderList(); renderPanel(); }

/* =========================================================
   ARRANQUE
   ========================================================= */
onHash({ refresh: false });
Promise.all([loadMapa(), loadReservas()]).then(renderAll);

/* =========================================================
   LÓGICA DEL MODAL DE RESERVA
   ========================================================= */
const modalReserva = document.getElementById('modalReserva');
const modalSalaNombre = document.getElementById('modalSalaNombre');
const modalSalaCap = document.getElementById('modalSalaCap');
let salaSeleccionada = 1; // Guardará el ID de la sala que elegiste

// Escuchar clics en los botones "Reservar" (que están dentro de #cards)
document.getElementById('cards').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-reservar]');
  if (!btn) return;
  
  // Obtenemos el ID de la sala
  salaSeleccionada = Number(btn.dataset.reservar);
  
  // Buscamos los datos de la sala (usando ROOMS o una simulación si no está cargado)
  const salaInfo = ROOMS[salaSeleccionada] || { name: `Sala ${salaSeleccionada}`, cap: salaSeleccionada === 1 ? 4 : 6 };
  
  // Llenamos el modal con los datos
  modalSalaNombre.textContent = salaInfo.name;
  modalSalaCap.textContent = `${salaInfo.cap} personas`;
  
  // Mostramos el modal
  modalReserva.hidden = false;
});

// Cerrar el modal
document.getElementById('btnCerrarModal').addEventListener('click', () => {
  modalReserva.hidden = true;
});

// Confirmar y viajar a "Mis reservas"
document.getElementById('btnConfirmarSala').addEventListener('click', () => {
  modalReserva.hidden = true;
  // Guardamos el ID de la sala en una variable global (que leerá la vista de reservas)
  localStorage.setItem('sala_a_reservar', salaSeleccionada);
  // Cambiamos la vista a "reservas" sin recargar la página
  location.hash = 'reservas';
});