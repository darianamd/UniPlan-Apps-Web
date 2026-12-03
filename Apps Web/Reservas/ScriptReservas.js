const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DAYS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const ROOMS = { 1: { name: 'Sala 1', cap: 4 }, 2: { name: 'Sala 2', cap: 6 } };
const H_START = 8, H_END = 20; // horario disponible

const ICON_ROOM = '<svg class="res__icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="8" width="40" height="28" rx="4"/><rect x="26" y="15" width="12" height="9" rx="1.5"/><path d="M6 42c0-4 3-6 7-6h38c4 0 7 2 7 6v2H6Z"/><path d="M14 44v12M50 44v12M32 44v6"/></svg>';
const ICON_CLOCK = '<svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const ICON_GLASS = '<svg class="icon" viewBox="0 0 24 24"><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/></svg>';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const fmtTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const fmtDur = (min) => { const h = Math.floor(min / 60), m = min % 60; return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' '); };
const fmtLong = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${DAYS[new Date(y, m - 1, d).getDay()]} ${d} de ${MONTHS[m - 1]} de ${y}`; };
const fmtId = (n) => '#' + String(n).padStart(4, '0');

const now = new Date();
const todayIso = toIso(now.getFullYear(), now.getMonth(), now.getDate());

let reservations = [
  { id: 12, room: 1, date: '2026-11-24', start: 600, end: 720, status: 'active' },
  { id: 15, room: 2, date: '2026-11-26', start: 960, end: 1050, status: 'active' },
  { id: 9,  room: 1, date: '2026-11-16', start: 840, end: 900, status: 'cancelled' },
];
let nextId = 16;
let tab = 'active';
let view = { y: now.getFullYear(), m: now.getMonth() };
const sel = { room: 1, date: todayIso, start: 14 * 60, end: 16 * 60 };

function isBusy(room, date, hour) {
  const a = hour * 60, b = a + 60;
  const mine = reservations.some((r) => r.status === 'active' && r.room === room && r.date === date && r.start < b && r.end > a);
  const day = Number(date.slice(-2));
  const others = (room * 31 + day * 7 + hour * 13) % 11 === 0; // simula reservas de otras personas
  return mine || others;
}
const rangeFree = () => { for (let h = sel.start / 60; h < sel.end / 60; h++) if (isBusy(sel.room, sel.date, h)) return false; return true; };


function renderList() {
  const act = reservations.filter((r) => r.status === 'active');
  const can = reservations.filter((r) => r.status === 'cancelled');
  $('countActive').textContent = act.length;
  $('countCancelled').textContent = can.length;
  const items = (tab === 'active' ? act : can).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  $('reservations').innerHTML = items.length ? items.map((r) => `
    <article class="res">
      ${ICON_ROOM}
      <h3 class="res__title">${ROOMS[r.room].name} <small>(${ROOMS[r.room].cap} personas)</small></h3>
      <p class="res__date">${fmtLong(r.date)}</p>
      <div class="res__meta"><span>${fmtId(r.id)}</span><span>${ICON_CLOCK}${fmtTime(r.start)} - ${fmtTime(r.end)}</span><span>${ICON_GLASS}${fmtDur(r.end - r.start)}</span></div>
      <div class="res__side">
        <span class="badge ${r.status === 'active' ? '' : 'badge--off'}">${r.status === 'active' ? 'Activa' : 'Cancelada'}</span>
        ${r.status === 'active' ? `<button class="btn-cancel" data-cancel="${r.id}">Cancelar reserva</button>` : ''}
      </div>
    </article>`).join('') : `<div class="empty">No tienes reservas ${tab === 'active' ? 'activas' : 'canceladas'}.</div>`;
}

document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  tab = b.dataset.tab;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('is-active', t === b));
  renderList();
}));

$('reservations').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cancel]');
  if (!btn) return;
  const r = reservations.find((x) => x.id === Number(btn.dataset.cancel));
  if (r && confirm(`¿Cancelar la reserva ${fmtId(r.id)} de ${ROOMS[r.room].name}?`)) {
    r.status = 'cancelled';
    renderAll();
    toast('Reserva cancelada');
  }
})
function renderRooms() {
  $('roomChips').innerHTML = Object.entries(ROOMS).map(([id, r]) =>
    `<button class="room ${Number(id) === sel.room ? 'is-selected' : ''}" data-room="${id}">${r.name} · ${r.cap} personas</button>`).join('');
}
$('roomChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-room]');
  if (b) { sel.room = Number(b.dataset.room); renderPanel(); }
});

function renderCalendar() {
  $('monthLabel').textContent = `${MONTHS[view.m].toUpperCase()} ${view.y}`;
  $('prevMonth').disabled = view.y === now.getFullYear() && view.m === now.getMonth();
  const offset = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const total = new Date(view.y, view.m + 1, 0).getDate();
  let html = '<span></span>'.repeat(offset);
  for (let d = 1; d <= total; d++) {
    const iso = toIso(view.y, view.m, d);
    const cls = [iso === sel.date && 'is-selected', iso === todayIso && 'is-today',
      reservations.some((r) => r.status === 'active' && r.date === iso) && 'has-res'].filter(Boolean).join(' ');
    html += `<button class="day ${cls}" data-date="${iso}" ${iso < todayIso ? 'disabled' : ''}>${d}</button>`;
  }
  $('calDays').innerHTML = html;
}
$('calDays').addEventListener('click', (e) => {
  const b = e.target.closest('[data-date]');
  if (b && !b.disabled) { sel.date = b.dataset.date; renderPanel(); }
});
$('prevMonth').addEventListener('click', () => { view.m--; if (view.m < 0) { view.m = 11; view.y--; } renderCalendar(); });
$('nextMonth').addEventListener('click', () => { view.m++; if (view.m > 11) { view.m = 0; view.y++; } renderCalendar(); });

function renderTime() {
  const opts = (from, to, val) => { let h = ''; for (let i = from; i <= to; i++) h += `<option value="${i * 60}" ${i * 60 === val ? 'selected' : ''}>${pad(i)}:00</option>`; return h; };
  $('startSel').innerHTML = opts(H_START, H_END - 1, sel.start);
  $('endSel').innerHTML = opts(H_START + 1, H_END, sel.end);
  let html = '';
  for (let h = H_START; h < H_END; h++) {
    const busy = isBusy(sel.room, sel.date, h);
    const on = h * 60 >= sel.start && h * 60 < sel.end;
    html += `<button class="slot ${on ? 'is-selected' : ''}" data-hour="${h}" ${busy ? 'disabled' : ''}>${busy ? 'Ocupado' : pad(h) + ':00'}</button>`;
  }
  $('slots').innerHTML = html;
}
$('slots').addEventListener('click', (e) => {
  const b = e.target.closest('[data-hour]');
  if (b && !b.disabled) { sel.start = Number(b.dataset.hour) * 60; sel.end = sel.start + 60; renderPanel(); }
});
$('startSel').addEventListener('change', (e) => { sel.start = Number(e.target.value); if (sel.end <= sel.start) sel.end = sel.start + 60; renderPanel(); });
$('endSel').addEventListener('change', (e) => { sel.end = Number(e.target.value); if (sel.end <= sel.start) sel.start = sel.end - 60; renderPanel(); });

function renderSummary() {
  const ok = rangeFree();
  const [, m, d] = sel.date.split('-').map(Number);
  const s = $('summary');
  s.classList.toggle('is-bad', !ok);
  s.innerHTML = ok
    ? `<b>${ROOMS[sel.room].name}</b> · ${fmtLong(sel.date).replace(/ de \d{4}$/, '')} · ${fmtTime(sel.start)} - ${fmtTime(sel.end)} (${fmtDur(sel.end - sel.start)})`
    : 'El horario elegido se traslapa con otra reserva';
  $('confirmBtn').disabled = !ok;
}
$('confirmBtn').addEventListener('click', () => {
  if (!rangeFree()) return;
  reservations.push({ id: nextId++, room: sel.room, date: sel.date, start: sel.start, end: sel.end, status: 'active' });
  tab = 'active';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === 'active'));
  renderAll();
  toast('¡Reserva confirmada!');
});

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.id);
  toast.id = setTimeout(() => t.classList.remove('show'), 2200);
}

function renderPanel() {

  renderRooms(); renderCalendar(); renderTime(); renderSummary();
}
function renderAll() { renderList(); renderPanel(); }
renderAll();