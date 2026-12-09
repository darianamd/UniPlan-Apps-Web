(function () {
  'use strict';

  /* =========================================================
     API (todas las peticiones llevan el token JWT)
     ========================================================= */
  const API_URL = 'http://localhost:3000/api';
  const LOGIN_URL = '../Inicio de Sesion/InicioSesion.html';
  const REFRESH_MS = 5000;

  async function api(path, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = (localStorage.getItem('token') || '').replace(/['"]+/g, '');
    if (token) headers.Authorization = 'Bearer ' + token;

    let res;
    try {
      res = await fetch(API_URL + path, { method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
    } catch (e) {
      throw new Error('Sin conexión con el servidor');
    }
    if (res.status === 401) {
      localStorage.clear();
      location.href = LOGIN_URL;
      throw new Error('Sesión expirada');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* sin cuerpo */ }
    if (!res.ok) throw new Error((data && (data.error || data.message || data.mensaje)) || 'Error ' + res.status);
    return data;
  }

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.id);
    toast.id = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* =========================================================
     MAPA (cuadritos)
     ========================================================= */
  const monitor = '<svg viewBox="0 0 48 48" fill="none" stroke="#251D50" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="8" width="36" height="25" rx="3"/><path d="M18 41h12M24 33v8"/></svg>';

  function fill(id, n, cls, html, label) {
    const box = $(id);
    for (let i = 1; i <= n; i++) {
      const d = document.createElement('div');
      d.className = cls;
      d.tabIndex = 0;
      d.setAttribute('aria-label', label + ' ' + i);
      if (html) d.innerHTML = html;
      box.appendChild(d);
    }
  }
  fill('tables', 20, 'table', '', 'Mesa');
  fill('shelves', 10, 'shelf', '', 'Estante');
  fill('chairs', 4, 'chair', monitor, 'Silla para computadora');

  /* =========================================================
     SEMÁFORO (el estado real vive en la base de datos)
     ========================================================= */
  const TEXTOS = { verde: 'Ocupación baja', amarillo: 'Ocupación media', rojo: 'Ocupación alta' };
  const botonesEstado = document.querySelectorAll('.estado');
  const switchAuto = $('modoAuto');
  let semaforo = null;
  let version = 0;      // descarta respuestas viejas que lleguen después de un cambio

  function renderSemaforo() {
    const nivel = semaforo && TEXTOS[semaforo.nivel] ? semaforo.nivel : null;
    const auto = !semaforo || semaforo.modo === 'automatico';
    let texto = semaforo ? 'Sin datos del sensor' : 'Ocupación no disponible';
    if (nivel) {
      const extra = !auto ? 'manual' : (semaforo.porcentaje != null ? semaforo.porcentaje + '%' : '');
      texto = TEXTOS[nivel] + (extra ? ' · ' + extra : '');
    }

    $('pill').className = 'pill ' + (nivel && nivel !== 'verde' ? nivel : '');
    document.querySelector('#pill .dot').style.background = nivel ? '' : '#94A3B8';
    $('pill-texto').textContent = texto;
    $('room').setAttribute('data-estado', nivel || 'verde');
    botonesEstado.forEach((b) => {
      const on = b.dataset.estado === nivel;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
    });
    switchAuto.checked = auto;
    $('modoTxt').textContent = auto ? 'Automático' : 'Manual';
  }

  async function cargarSemaforo() {
    const v = ++version;
    let data = null;
    try { data = await api('/admin/semaforo'); } catch (e) { console.error(e); }
    if (v !== version) return;
    semaforo = data;
    renderSemaforo();
  }

  async function cambiarSemaforo(path, body) {
    version++;
    try {
      await api(path, { method: 'PUT', body });
    } catch (e) {
      toast('Error en el semáforo: ' + e.message);
    }
    await Promise.all([cargarSemaforo(), cargarEstadisticas()]);
  }

  botonesEstado.forEach((b) => b.addEventListener('click', () =>
    cambiarSemaforo('/admin/semaforo/manual', { estado: b.dataset.estado })));

  switchAuto.addEventListener('change', () => {
    if (switchAuto.checked) cambiarSemaforo('/admin/semaforo/automatico');
    else cambiarSemaforo('/admin/semaforo/manual', { estado: (semaforo && semaforo.nivel) || 'verde' });
  });

  /* =========================================================
     INDICADORES
     ========================================================= */
  async function cargarEstadisticas() {
    try {
      const d = await api('/admin/estadisticas');
      $('kpi-ocupacion').textContent = d.ocupacion_actual != null ? d.ocupacion_actual + '%' : '—';
      $('kpi-reservas').textContent = d.reservas_activas;
      $('kpi-salas').textContent = d.salas_libres + ' de ' + d.total_salas;
      $('kpi-modo').textContent = d.modo_semaforo === 'automatico' ? 'Automático' : 'Manual';
      $('kpi-modo').style.color = d.modo_semaforo === 'automatico' ? '#00A27F' : '#d97706';
    } catch (e) {
      console.error('Error al cargar estadísticas:', e);
    }
  }

  /* =========================================================
     MIS RESERVAS (las del administrador conectado)
     ========================================================= */
  let misReservas = [];
  let filtro = 'activa';
  const contenedor = document.querySelector('.reservas-container');

  async function cargarMisReservas() {
    try {
      misReservas = await api('/reservas/mis-reservas');
    } catch (e) {
      console.error('Error cargando reservas:', e);
      return;
    }
    renderMisReservas();
  }

  function renderMisReservas() {
    $('count-activas').textContent = misReservas.filter((r) => r.estado === 'activa').length;
    $('count-canceladas').textContent = misReservas.filter((r) => r.estado === 'cancelada').length;
    $('btn-activas').classList.toggle('active', filtro === 'activa');
    $('btn-canceladas').classList.toggle('active', filtro === 'cancelada');

    const lista = misReservas
      .filter((r) => r.estado === filtro)
      .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.hora_inicio.localeCompare(b.hora_inicio));

    if (!lista.length) {
      contenedor.innerHTML = `<p style="padding: 20px; color: #64748b;">No hay reservas ${filtro === 'activa' ? 'activas' : 'canceladas'}.</p>`;
      return;
    }

    contenedor.innerHTML = lista.map((r) => {
      const [y, m, d] = String(r.fecha).slice(0, 10).split('-').map(Number);
      const fecha = new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const activa = r.estado === 'activa';
      return `
        <div class="reserva-card" data-status="${esc(r.estado)}">
          <div class="reserva-icon">🖥️</div>
          <div class="reserva-info">
            <div class="reserva-title-row">
              <h4>${esc(r.nombre_sala || 'Sala ' + r.sala_id)}</h4>
              <span class="status ${activa ? 'activa' : 'cancelada-tag'}">● ${activa ? 'Activa' : 'Cancelada'}</span>
            </div>
            <p class="fecha">${fecha}</p>
            <div class="detalles-row">
              <span class="id">#${String(r.id).padStart(4, '0')}</span>
              <span>⏱ ${r.hora_inicio.slice(0, 5)} - ${r.hora_fin.slice(0, 5)}</span>
            </div>
          </div>
          ${activa ? `<button class="btn-cancelar-reserva" data-id="${r.id}">Cancelar reserva</button>` : ''}
        </div>`;
    }).join('');
  }

  $('btn-activas').addEventListener('click', () => { filtro = 'activa'; renderMisReservas(); });
  $('btn-canceladas').addEventListener('click', () => { filtro = 'cancelada'; renderMisReservas(); });

  // Se llama después de reservar, cancelar o borrar
  const recargarTodo = () => Promise.all([cargarMisReservas(), cargarHistorial(), cargarEstadisticas()]);

  contenedor.addEventListener('click', async (e) => {
    const btn = e.target.closest('.btn-cancelar-reserva');
    if (!btn || !confirm('¿Estás seguro de que deseas cancelar esta reserva?')) return;
    btn.disabled = true;
    try {
      await api(`/reservas/${btn.dataset.id}/cancelar`, { method: 'PUT' });
      toast('Reserva cancelada exitosamente');
    } catch (error) {
      toast('Error al cancelar: ' + error.message);
    }
    await recargarTodo();
  });

  /* =========================================================
     HISTORIAL GLOBAL
     ========================================================= */
  async function cargarHistorial() {
    let reservas;
    try {
      reservas = await api('/admin/reservas');
    } catch (e) {
      console.error('Error cargando historial:', e);
      return;
    }
    const tbody = document.querySelector('.historial-tabla tbody');
    $('btnBorrarHistorial').disabled = !reservas.length;

    if (!reservas.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">No hay reservas en el historial.</td></tr>';
      return;
    }

    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    tbody.innerHTML = reservas.map((r) => {
      const [year, month, day] = String(r.fecha).slice(0, 10).split('-');
      const activa = r.estado === 'activa';
      return `
        <tr>
          <td>#${String(r.id).padStart(4, '0')}</td>
          <td>${esc(r.nombre_usuario)}</td>
          <td>${esc(r.nombre_sala)}</td>
          <td>${day} ${meses[month - 1]} ${year}</td>
          <td>${r.hora_inicio.slice(0, 5)} - ${r.hora_fin.slice(0, 5)}</td>
          <td><span class="status ${activa ? 'activa' : 'cancelada-tag'}">${activa ? 'Activa' : 'Cancelada'}</span></td>
        </tr>`;
    }).join('');
  }

  $('btnBorrarHistorial').addEventListener('click', async () => {
    if (!confirm('Se borrarán TODAS las reservas (activas y canceladas) de todos los usuarios. Esta acción no se puede deshacer. ¿Continuar?')) return;
    try {
      await api('/admin/reservas', { method: 'DELETE' });
      toast('Historial borrado');
    } catch (error) {
      toast('Error al borrar: ' + error.message);
    }
    await recargarTodo();
  });

  /* =========================================================
     PESTAÑAS Y MENÚ DE USUARIO
     ========================================================= */
  const tabs = ['mapa', 'reservas', 'historial'];
  function mostrarVista(nombre) {
    tabs.forEach((t) => {
      $('tab-' + t).classList.toggle('active', t === nombre);
      $('vista-' + t).hidden = t !== nombre;
    });
    if (nombre === 'mapa') { cargarSemaforo(); cargarEstadisticas(); }
    if (nombre === 'reservas') cargarMisReservas();
    if (nombre === 'historial') cargarHistorial();
  }
  tabs.forEach((t) => $('tab-' + t).addEventListener('click', (e) => { e.preventDefault(); mostrarVista(t); }));

  const ub = $('userBtn'), um = $('userMenu');
  ub.addEventListener('click', (e) => {
    e.stopPropagation();
    ub.setAttribute('aria-expanded', um.classList.toggle('open'));
  });
  document.addEventListener('click', () => {
    um.classList.remove('open');
    ub.setAttribute('aria-expanded', 'false');
  });

  /* =========================================================
     NUEVA RESERVA: sala, fecha y horario
     ========================================================= */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const hoy = new Date();
  const isoDe = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const hoyIso = isoDe(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  let fechaSel = hoyIso;
  let mes = hoy.getMonth(), anio = hoy.getFullYear();
  let salaId = 1;

  const salaOptions = document.querySelectorAll('.sala-option');
  const selectInicio = $('hora-inicio');
  const selectFin = $('hora-fin');
  const gridHoras = $('horas');
  const btnConfirmar = $('btn-confirmar');

  function seleccionarSala(id) {
    salaId = id;
    salaOptions.forEach((o, i) => {
      const on = i + 1 === id;
      o.classList.toggle('selected', on);
      o.querySelector('.check-icon')?.remove();
      if (on) o.insertAdjacentHTML('beforeend', '<div class="check-icon">✓</div>');
    });
    actualizarResumen();
  }
  salaOptions.forEach((o, i) => o.addEventListener('click', () => seleccionarSala(i + 1)));

  function renderCalendario() {
    document.querySelector('.calendar-header strong').textContent = MESES[mes].toUpperCase() + ' ' + anio;
    const offset = (new Date(anio, mes, 1).getDay() + 6) % 7;
    const total = new Date(anio, mes + 1, 0).getDate();
    let html = '<span></span>'.repeat(offset);
    for (let d = 1; d <= total; d++) {
      const iso = isoDe(anio, mes, d);
      const cls = ['num', iso < hoyIso && 'disabled', iso === fechaSel && 'selected'].filter(Boolean).join(' ');
      html += `<span class="${cls}" data-date="${iso}">${d}</span>`;
    }
    $('calendario').innerHTML = html;
  }
  $('calendario').addEventListener('click', (e) => {
    const d = e.target.closest('[data-date]');
    if (!d || d.classList.contains('disabled')) return;
    fechaSel = d.dataset.date;
    renderCalendario();
    actualizarResumen();
  });
  const flechas = document.querySelectorAll('.nav-arrow');
  flechas[0].addEventListener('click', () => { if (--mes < 0) { mes = 11; anio--; } renderCalendario(); });
  flechas[1].addEventListener('click', () => { if (++mes > 11) { mes = 0; anio++; } renderCalendario(); });

  const hh = (h) => pad(h) + ':00';
  selectInicio.innerHTML = selectFin.innerHTML = gridHoras.innerHTML = '';
  for (let h = 8; h <= 20; h++) {
    selectInicio.add(new Option(hh(h), hh(h)));
    selectFin.add(new Option(hh(h), hh(h)));
    if (h < 20) gridHoras.insertAdjacentHTML('beforeend', `<button class="time-btn" data-time="${hh(h)}">${hh(h)}</button>`);
  }
  selectInicio.value = '14:00';
  selectFin.value = '16:00';

  function actualizarBotonesHora() {
    gridHoras.querySelectorAll('.time-btn').forEach((t) => {
      t.classList.toggle('selected', t.dataset.time >= selectInicio.value && t.dataset.time <= selectFin.value);
    });
  }
  function cambioHora() { actualizarBotonesHora(); actualizarResumen(); }
  gridHoras.addEventListener('click', (e) => {
    const t = e.target.closest('[data-time]');
    if (!t) return;
    selectInicio.value = t.dataset.time;
    selectFin.value = hh(parseInt(t.dataset.time, 10) + 1);
    cambioHora();
  });
  selectInicio.addEventListener('change', cambioHora);
  selectFin.addEventListener('change', cambioHora);

  function actualizarResumen() {
    const duracion = parseInt(selectFin.value, 10) - parseInt(selectInicio.value, 10);
    const [y, m, d] = fechaSel.split('-').map(Number);
    btnConfirmar.disabled = duracion <= 0;
    $('resumen-reserva').textContent = duracion > 0
      ? `Sala ${salaId} · ${d} de ${MESES[m - 1]} de ${y} · ${selectInicio.value} - ${selectFin.value} (${duracion} h)`
      : 'La hora de fin debe ser posterior a la hora de inicio';
  }

  btnConfirmar.addEventListener('click', async () => {
    btnConfirmar.disabled = true;   // evita reservas duplicadas por doble clic
    try {
      await api('/reservas', { method: 'POST', body: {
        sala_id: salaId, fecha: fechaSel,
        hora_inicio: selectInicio.value + ':00', hora_fin: selectFin.value + ':00'
      } });
      filtro = 'activa';
      await recargarTodo();
      toast('¡Reserva confirmada con éxito!');
    } catch (error) {
      toast('Error: ' + error.message);
    }
    actualizarResumen();
  });

  /* =========================================================
     MODAL DE RESERVA (desde el mapa)
     ========================================================= */
  const modal = $('modalReservaAdmi');
  let salaModal = 1;

  document.querySelector('.cards').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-reservar]');
    if (!btn) return;
    salaModal = Number(btn.dataset.reservar);
    const card = btn.closest('.card');
    $('modalSalaNombreAdmi').textContent = card.querySelector('h2').textContent;
    $('modalSalaCapAdmi').textContent = card.querySelector('small').textContent;
    modal.hidden = false;
  });
  $('btnCerrarModalAdmi').addEventListener('click', () => { modal.hidden = true; });
  $('btnConfirmarSalaAdmi').addEventListener('click', () => {
    modal.hidden = true;
    seleccionarSala(salaModal);
    mostrarVista('reservas');
  });

  /* =========================================================
     ARRANQUE Y ACTUALIZACIÓN AUTOMÁTICA
     ========================================================= */
  renderCalendario();
  actualizarBotonesHora();
  actualizarResumen();
  cargarSemaforo();
  cargarEstadisticas();
  cargarMisReservas();
  cargarHistorial();

  setInterval(() => {
    cargarSemaforo();
    cargarEstadisticas();
  }, REFRESH_MS);
})();