// Recepción (primera vez, seguimiento, he venido antes), aviso de sala de espera, menú con "Más",
// recorrido de introducción, fondo de la app, preguntas frecuentes y actualización de datos.
import { $, esc, hoy, addDays, diffDays, fmtFecha, uid, patita, icon } from './util.js';
import { st, ui, hooks, SCREENS, canAccess, visibles, esVet, isAdmin, pac, userBy, avatarPac, img, openModal, closeModal, toast, minutosDesde, turnosHoy, cobrosPendientes, internadosActivos, interfazActual } from './core.js';
import { VACUNAS_BASE } from './seed.js';
import { SETTINGS_BASE } from './store.js';

// ───────── Recepción ─────────
export function modalRecepcion(vista = '') {
  ui.recep = vista; ui.filtros.recep = '';
  openModal(() => {
    if (!ui.recep) {
      const segN = listaSeguimiento().length;
      return `<h2>¿Quién llega hoy?</h2><p class="muted">Elige cómo viene el paciente.</p>
      <div class="recep-opts">
        <button class="recep-opt lift" data-action="recepNuevo">${patita('#C2410C', '#FFFFFF', 54)}<strong>Primera vez</strong><small>Paciente nuevo: registras a la mascota y a su dueño.</small></button>
        <button class="recep-opt lift" data-action="recepVista" data-v="seguimiento">${patita('#0F766E', '#FFFFFF', 54)}<strong>Seguimiento</strong><small>Continúa un tratamiento o viene a revisión.${segN ? ` <b>${segN} pendiente${segN === 1 ? '' : 's'}</b>` : ''}</small></button>
        <button class="recep-opt lift" data-action="recepVista" data-v="antes">${patita('#7C3AED', '#FFFFFF', 54)}<strong>He venido antes</strong><small>Ya tiene expediente: búscalo por mascota, dueño o teléfono.</small></button>
      </div>`;
    }
    const titulo = ui.recep === 'seguimiento' ? 'Seguimiento' : 'He venido antes';
    return `<button class="link" data-action="recepVista" data-v="">← Volver</button><h2>${titulo}</h2>
      <label class="search">${icon.search}<input type="search" data-filter="recep" placeholder="${ui.recep === 'seguimiento' ? 'Filtra por mascota o dueño' : 'Mascota, dueño o teléfono'}" aria-label="Buscar paciente"></label>
      <div id="part-recep">${partRecep()}</div>`;
  }, 'wide');
}
export function listaSeguimiento() {
  const out = new Map();
  st().all('pacientes').forEach((p) => { if (p.seguimiento && p.seguimiento.fecha) out.set(p.id, { p, fecha: p.seguimiento.fecha, motivo: p.seguimiento.motivo || 'Revisión' }); });
  st().all('citas').filter((c) => c.tipo === 'Seguimiento' && c.estado === 'Pendiente').forEach((c) => { const p = pac(c.pacienteId); if (p && !out.has(p.id)) out.set(p.id, { p, fecha: c.fecha, motivo: c.motivo }); });
  st().all('internados').filter((i) => i.alta && diffDays(hoy(), i.alta) <= 15).forEach((i) => { const p = pac(i.pacienteId); if (p && !out.has(p.id)) out.set(p.id, { p, fecha: i.alta, motivo: 'Revisión después del alta · ' + i.motivo }); });
  return [...out.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}
export function partRecep() {
  const q = (ui.filtros.recep || '').trim().toLowerCase();
  const enSala = new Set(st().all('turnos').filter((t) => t.estado !== 'terminado').map((t) => t.pacienteId));
  const fila = (p, extra, motivo, tipo) => `<div class="turno"><span>${avatarPac(p)}</span><div class="grow"><strong>${esc(p.mascota)}</strong><small>${esc(p.especie)}${p.raza ? ' · ' + esc(p.raza) : ''} · ${esc(p.dueno)}${p.telefono ? ' · ' + esc(p.telefono) : ''}</small>${extra}</div>
    ${enSala.has(p.id) ? '<span class="badge warm">Ya está en sala</span>' : canAccess('consulta') ? `<button class="btn sm warm" data-action="aConsulta" data-pac="${p.id}" data-tipo="${tipo}" data-motivo="${esc(motivo)}">A consulta</button>` : ''}
    <button class="btn sm ghost" data-action="verPaciente" data-id="${p.id}">Expediente</button></div>`;
  if (ui.recep === 'seguimiento') {
    const ls = listaSeguimiento().filter((x) => !q || `${x.p.mascota} ${x.p.dueno}`.toLowerCase().includes(q));
    if (!ls.length) return `<div class="empty">${patita('#CFE3DC', '#F2F8F5', 40)}<p>No hay pacientes en seguimiento${q ? ' con ese nombre' : ''}. El veterinario los marca al terminar la consulta.</p></div>`;
    return `<div class="stack sm">${ls.map((x) => { const d = diffDays(x.fecha, hoy()); return fila(x.p, `<small class="${d < 0 ? 'danger-t' : 'warm-t'}"><b>${esc(x.motivo)} · ${d === 0 ? 'hoy' : d < 0 ? `se pasó ${-d} día(s)` : 'el ' + fmtFecha(x.fecha)}</b></small>`, 'Seguimiento: ' + x.motivo, 'Seguimiento'); }).join('')}</div>`;
  }
  if (q.length < 2) return '<p class="hint">Escribe al menos 2 letras o números para buscar.</p>';
  const ps = st().all('pacientes').filter((p) => `${p.mascota} ${p.dueno} ${p.telefono} ${p.raza}`.toLowerCase().includes(q)).slice(0, 20);
  if (!ps.length) return `<div class="empty">${patita('#CFE3DC', '#F2F8F5', 40)}<p>No encontramos esa huella.</p><button class="btn warm" data-action="recepNuevo">Registrar como primera vez</button></div>`;
  return `<div class="stack sm">${ps.map((p) => { const h = st().all('historial').filter((x) => x.pacienteId === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]; return fila(p, h ? `<small class="muted">Última visita: ${fmtFecha(h.fecha)} · ${esc(h.tipo)}</small>` : '', 'Consulta', 'Consulta'); }).join('')}</div>`;
}

// ───────── Aviso al centro cuando llega un paciente a la sala ─────────
const vistosKey = () => 'patitavet:vistos:' + (ui.user ? ui.user.id : '');
const leerVistos = () => { try { return new Set(JSON.parse(localStorage.getItem(vistosKey()) || '[]')); } catch (e) { return new Set(); } };
const guardarVistos = (s) => { try { localStorage.setItem(vistosKey(), JSON.stringify([...s].slice(-300))); } catch (e) { /* */ } };
export function marcarVisto(ids) { const s = leerVistos(); ids.forEach((i) => s.add(i)); guardarVistos(s); }
function pendientesAviso() {
  if (!ui.user || !esVet()) return [];
  const vistos = leerVistos();
  return st().all('turnos').filter((t) => t.estado === 'espera' && (!t.vetId || t.vetId === ui.user.id) && t.creadoPor !== ui.user.id && !vistos.has(t.id));
}
function sonido() {
  try { const A = window.AudioContext || window.webkitAudioContext; const c = new A(); [0, 0.18].forEach((t, i) => { const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = i ? 880 : 660; g.gain.setValueAtTime(0.0001, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.2, c.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.25); o.connect(g); g.connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.3); }); } catch (e) { /* sin sonido */ }
}
let avisoIds = [];
export function revisarSala() {
  if (ui.tour) return;
  const p = pendientesAviso();
  const nuevos = p.filter((t) => !avisoIds.includes(t.id));
  // quita del aviso los que ya no están en espera (los atendió otro o los quitaron)
  avisoIds = avisoIds.filter((id) => { const t = st().get('turnos', id); return t && t.estado === 'espera'; });
  if (nuevos.length) { avisoIds.push(...nuevos.map((t) => t.id)); sonido(); }
  pintarAviso();
}
function pintarAviso() {
  const root = $('#alert-root');
  if (!root) return;
  if (!avisoIds.length) { root.innerHTML = ''; document.body.classList.remove('avisando'); return; }
  const n = avisoIds.length; const cols = Math.ceil(Math.sqrt(n)); const rows = Math.ceil(n / cols);
  const celdas = avisoIds.map((id) => {
    const t = st().get('turnos', id); const p = t && pac(t.pacienteId); if (!p) return '';
    const creo = userBy(t.creadoPor);
    return `<div class="aviso-celda zoom" role="group" aria-label="Paciente en sala: ${esc(p.mascota)}">
      <div class="aviso-top">${avatarPac(p, 'xl teal')}<div><span class="badge warm">${esc(t.tipo || 'Consulta')}</span><h2>${esc(p.mascota)}</h2><p class="muted">${esc(p.especie)}${p.raza ? ' · ' + esc(p.raza) : ''}${p.edad ? ' · ' + esc(p.edad) : ''}${p.peso ? ' · ' + esc(p.peso) + ' kg' : ''}</p></div></div>
      <div class="aviso-motivo"><small class="lbl">Motivo</small><p>${esc(t.motivo || 'Consulta')}</p></div>
      <div class="aviso-datos"><span><b>Dueño:</b> ${esc(p.dueno)}${p.telefono ? ' · ' + esc(p.telefono) : ''}</span>${p.alergias ? `<span class="danger-t"><b>Alergias:</b> ${esc(p.alergias)}</span>` : ''}<span class="muted">Llegó hace ${minutosDesde(t.llegada)} min · registró ${esc(creo ? creo.nombre : 'recepción')}</span></div>
      <div class="row wrap end"><button class="btn ghost sm" data-action="avisoDespues" data-id="${t.id}">Después</button><button class="btn warm" data-action="avisoAtender" data-id="${t.id}">Atender ahora</button></div></div>`;
  }).join('');
  root.innerHTML = `<div class="backdrop fade"></div><div class="aviso" role="alertdialog" aria-modal="true" aria-label="${n} paciente${n === 1 ? '' : 's'} en sala de espera">
    <div class="aviso-h"><strong>${patita('#FFFFFF', '#C2410C', 26)} ${n === 1 ? '¡Llegó un paciente a la sala!' : `¡${n} pacientes en la sala!`}</strong><button class="btn sm ghost" data-action="avisoTodos">Entendido</button></div>
    <div class="aviso-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr))">${celdas}</div></div>`;
  document.body.classList.add('avisando');
}
export const avisoActions = {
  avisoDespues: (d) => { marcarVisto([d.id]); avisoIds = avisoIds.filter((x) => x !== d.id); pintarAviso(); },
  avisoTodos: () => { marcarVisto(avisoIds); avisoIds = []; pintarAviso(); },
  avisoAtender: async (d) => { marcarVisto(avisoIds); avisoIds = []; pintarAviso(); ui.screen = 'consulta'; hooks.render(); const { actions } = await import('./actions.js'); actions.atender({ id: d.id }); }
};

// ───────── Menú: los más usados a la vista y el resto en "Más" ─────────
const FAV_ROL = { admin: ['inicio', 'consulta', 'venta', 'pacientes', 'ventas'], vet: ['inicio', 'consulta', 'pacientes', 'agenda', 'receta'], cajero: ['inicio', 'consulta', 'venta', 'pacientes', 'agenda'] };
const favKey = () => 'patitavet:fijos:' + (ui.user ? ui.user.id : '');
export function fijos() {
  let f = null; try { f = JSON.parse(localStorage.getItem(favKey()) || 'null'); } catch (e) { f = null; }
  const vis = visibles().map((s) => s.id);
  return (Array.isArray(f) ? f : FAV_ROL[ui.user.rol] || FAV_ROL.cajero).filter((id) => vis.includes(id));
}
export function navPrincipal() {
  const f = fijos(); const vis = visibles();
  const princ = vis.filter((s) => f.includes(s.id) || s.id === ui.screen);
  const resto = vis.filter((s) => !princ.includes(s));
  return { princ, resto };
}
export function modalMas() {
  openModal(() => {
    const f = fijos();
    return `<h2>Todos los apartados</h2><p class="muted">Toca para abrir. Con la tachuela eliges cuáles quedan siempre a la vista en el menú.</p>
      <div class="mas-grid">${visibles().map((s) => { const on = f.includes(s.id); return `<div class="mas-item ${ui.screen === s.id ? 'act' : ''}"><button class="mas-go lift" data-action="go" data-id="${s.id}">${patita('#0F766E', '#FFFFFF', 44)}<strong>${s.label}</strong></button><button class="pin ${on ? 'on' : ''}" data-action="fijar" data-id="${s.id}" aria-pressed="${on}" aria-label="${on ? 'Quitar del menú' : 'Fijar en el menú'}: ${s.label}" title="${on ? 'Quitar del menú' : 'Fijar en el menú'}"><svg width="16" height="16" viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/></svg></button></div>`; }).join('')}</div>
      <button class="link sm" data-action="fijosDefecto">Volver a los de siempre</button>`;
  }, 'wide');
}
export const masActions = {
  mas: () => modalMas(),
  fijar: (d) => { let f = fijos(); f = f.includes(d.id) ? f.filter((x) => x !== d.id) : [...f, d.id]; if (!f.length) f = ['inicio']; try { localStorage.setItem(favKey(), JSON.stringify(f)); } catch (e) { /* */ } hooks.render(); modalMas(); },
  fijosDefecto: () => { try { localStorage.removeItem(favKey()); } catch (e) { /* */ } hooks.render(); modalMas(); }
};

// ───────── Recorrido de introducción ─────────
function pasosTour() {
  const u = ui.user; const vet = esVet(); const caja = canAccess('venta');
  return [
    { t: `¡Hola, ${u.nombre.split(' ')[0] === 'Dra.' || u.nombre.split(' ')[0] === 'Dr.' ? u.nombre : u.nombre.split(' ')[0]}!`, d: 'Bienvenido a PatitaVet. Te enseñamos lo básico en menos de un minuto. Puedes saltarlo y verlo cuando quieras en Ajustes › Ayuda.' },
    { s: '.nav-list', t: 'El menú de patitas', d: 'Cada patita abre un apartado. Los que más usas quedan a la vista; los demás están en “Más”.' },
    { s: '.side-top .icon-btn', t: 'Encoger el menú', d: 'Con este botón el menú se hace pequeño (solo patitas) o se abre otra vez.' },
    { s: '.btn-hero', t: 'Recibir paciente', d: 'Elige Primera vez, Seguimiento o He venido antes. Desde ahí lo mandas a la sala de espera del veterinario.' },
    { s: '.nav-item[data-id=consulta]', t: vet ? 'Tu sala de espera' : 'Sala de espera', d: vet ? 'Cuando recepción te manda un paciente, aparece un aviso al centro con sus datos. Toca “Atender” y la consulta se abre con todo listo.' : 'Aquí ves quién espera y quién está en consulta.' },
    ...(caja ? [{ s: '.nav-item[data-id=venta]', t: 'Cobrar', d: 'Lo que el veterinario manda a caja aparece como “Por cobrar”. Cobra en efectivo (con cambio), terminal bancaria o transferencia, y envía el ticket por WhatsApp.' }] : []),
    { s: '.nav-more', t: 'Más apartados', d: 'Aquí están todos. Con la tachuela fijas los que uses seguido.' },
    { s: '.profile-btn', t: 'Tu perfil', d: 'Cambia tu PIN o de usuario cuando termines tu turno.' },
    { t: '¡Listo, a trabajar!', d: 'Encuentras las preguntas frecuentes y este recorrido en Ajustes › Ayuda. ¡Colitas felices!' }
  ];
}
export function iniciarTour() {
  closeModal();
  ui.tour = { i: 0, pasos: pasosTour() };
  pintarTour();
  window.addEventListener('resize', pintarTour);
}
function pintarTour() {
  const root = $('#tour-root'); if (!root || !ui.tour) return;
  const { i, pasos } = ui.tour; const p = pasos[i];
  let el = p.s ? document.querySelector(p.s) : null;
  if (el && !el.getClientRects().length) el = null;
  if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = el ? el.getBoundingClientRect() : null; const pad = 8;
  const hueco = r ? `<div class="tour-hueco" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div>` : '<div class="tour-velo"></div>';
  let pos = 'left:50%;top:50%;transform:translate(-50%,-50%)';
  if (r) {
    const w = Math.min(340, window.innerWidth - 24);
    const abajo = r.bottom + 200 < window.innerHeight;
    const left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2 + (r.width > window.innerWidth * 0.5 ? 0 : 0)));
    const lado = r.right + w + 24 < window.innerWidth && r.height > 200;
    pos = lado ? `left:${r.right + 16}px;top:${Math.max(12, Math.min(window.innerHeight - 230, r.top))}px;width:${w}px` : abajo ? `left:${left}px;top:${r.bottom + 14}px;width:${w}px` : `left:${left}px;top:${Math.max(12, r.top - 214)}px;width:${w}px`;
  }
  root.innerHTML = `${hueco}<div class="tour-card zoom" role="dialog" aria-modal="true" aria-label="Recorrido: ${esc(p.t)}" style="${pos}">
    <div class="row">${patita('#0F766E', '#FFFFFF', 34)}<strong class="grow">${esc(p.t)}</strong><small class="muted">${i + 1}/${pasos.length}</small></div>
    <p>${esc(p.d)}</p>
    <div class="row end"><button class="link sm" data-action="tourFin">Saltar</button>${i ? '<button class="btn sm ghost" data-action="tourMover" data-d="-1">Anterior</button>' : ''}<button class="btn sm" data-action="tourMover" data-d="1">${i === pasos.length - 1 ? 'Terminar' : 'Siguiente'}</button></div></div>`;
  root.querySelector('.tour-card [data-d="1"]')?.focus();
}
async function terminarTour() {
  ui.tour = null; $('#tour-root').innerHTML = ''; window.removeEventListener('resize', pintarTour);
  const u = st().get('users', ui.user.id); if (u && !u.tourDone) { u.tourDone = true; await st().put('users', u); ui.user = u; }
  revisarSala();
}
export const tourActions = {
  tour: () => iniciarTour(),
  tourMover: (d) => { if (!ui.tour) return; const n = ui.tour.i + Number(d.d); if (n >= ui.tour.pasos.length) return terminarTour(); ui.tour.i = Math.max(0, n); pintarTour(); },
  tourFin: () => terminarTour()
};
export function tourPendiente() { return ui.user && st().settings.tour !== false && !ui.user.tourDone && !ui.user.cambiarPin; }

// ───────── Fondo de la app ─────────
let fondoUrl = { id: '', url: '' };
export async function aplicarFondo(f = st().settings.fondo || {}) {
  let capa = $('#fondo');
  if (!capa) { capa = document.createElement('div'); capa.id = 'fondo'; capa.setAttribute('aria-hidden', 'true'); capa.innerHTML = '<div class="fondo-img"></div><div class="fondo-velo"></div>'; document.body.prepend(capa); }
  if (!f.img) { document.body.classList.remove('con-fondo'); return; }
  if (fondoUrl.id !== f.img) { fondoUrl = { id: f.img, url: (await st().imagen(f.img).catch(() => null)) || '' }; }
  if (!fondoUrl.url) { document.body.classList.remove('con-fondo'); return; }
  estiloFondo(capa.querySelector('.fondo-img'), capa.querySelector('.fondo-velo'), f, fondoUrl.url);
  document.body.classList.add('con-fondo');
  const prev = $('#fondo-prev'); if (prev) estiloFondo(prev.querySelector('.fondo-img'), prev.querySelector('.fondo-velo'), f, fondoUrl.url);
}
export function estiloFondo(imgEl, velo, f, url) {
  if (!imgEl) return;
  const z = (Number(f.zoom) || 100) / 100;
  imgEl.style.backgroundImage = `url("${url}")`;
  imgEl.style.backgroundRepeat = f.ajuste === 'mosaico' ? 'repeat' : 'no-repeat';
  imgEl.style.backgroundSize = f.ajuste === 'mosaico' ? `${Math.round(240 * z)}px` : f.ajuste === 'contain' ? 'contain' : 'cover';
  imgEl.style.backgroundPosition = `${f.x}% ${f.y}%`;
  imgEl.style.transform = f.ajuste === 'mosaico' ? 'none' : `scale(${z})`;
  imgEl.style.transformOrigin = `${f.x}% ${f.y}%`;
  imgEl.style.filter = Number(f.blur) ? `blur(${f.blur}px)` : 'none';
  if (velo) velo.style.opacity = String((Number(f.velo) || 0) / 100);
}
export const fondoUrlActual = () => fondoUrl.url;

// ───────── Preguntas frecuentes ─────────
export const FAQ = [
  ['¿Cómo registro a un paciente que viene por primera vez?', 'Toca “Recibir paciente” › Primera vez. Llena los datos de la mascota y del dueño (WhatsApp de 10 dígitos) y deja marcado “Pasa a consulta ahora” para que el veterinario lo vea en su sala de espera.'],
  ['¿Y si ya había venido antes?', '“Recibir paciente” › He venido antes. Busca por nombre de la mascota, del dueño o por su teléfono y toca “A consulta”.'],
  ['¿Qué es Seguimiento?', 'Son los pacientes que el veterinario marcó para revisión al terminar una consulta, los que tienen cita de seguimiento y los dados de alta del hospital en los últimos 15 días.'],
  ['¿Cómo sabe el veterinario que llegó alguien?', 'Le aparece un aviso al centro de la pantalla con los datos del paciente. Si llegan varios, la pantalla se divide: dos a la mitad, cuatro en cuartos, y así.'],
  ['¿Cómo cobro vacunas o cosas extra en la consulta?', 'En la consulta usa “Vacunación” para elegir la vacuna (con su precio y la fecha de la siguiente aplicación) o “+ Agregar” para cualquier servicio o producto. Todo llega a caja como “Por cobrar”.'],
  ['¿Quién agenda la siguiente vacuna?', 'Cualquiera: el veterinario al terminar la consulta (casilla “Agendar cita”) o caja con el botón “Agendar próxima vacuna” al cobrar o en Vacunas.'],
  ['¿Cómo cobro con terminal bancaria?', 'En Cobrar elige “Terminal bancaria”, débito o crédito, y anota los últimos 4 dígitos y la autorización. La comisión de la terminal se configura en Ajustes y se descuenta en la contabilidad.'],
  ['¿Cómo envío el ticket por WhatsApp?', 'Al terminar el cobro aparece el botón de WhatsApp. Si es venta de mostrador, escribe el número de 10 dígitos.'],
  ['¿Por qué no veo Ventas o Administración?', 'Son solo del dueño o de quien él autorice en Administración › Usuarios y permisos.'],
  ['Olvidé mi PIN, ¿qué hago?', 'El dueño entra a Administración › Usuarios, toca Editar en tu usuario y te pone un PIN nuevo. Tras 5 intentos fallidos el perfil se bloquea 1 minuto.'],
  ['¿Cómo imprimo o guardo en PDF?', 'En la vista previa toca Imprimir y en la ventana de impresión elige tu impresora o “Guardar como PDF”. También puedes descargarlo en Word.'],
  ['¿Cómo cambio colores, letra o el fondo?', 'Ajustes › Apariencia. El fondo se ajusta con los controles de zoom, posición, desenfoque y velo para que el texto se siga leyendo.'],
  ['¿Dónde se guardan mis datos?', 'En modo demo, en este navegador: descarga respaldos seguido en Ajustes › Respaldo. Con Supabase quedan en la nube y se ven en todos los equipos.']
];

// ───────── Actualización de datos de versiones anteriores ─────────
export async function migrar() {
  const s = st().settings;
  if ((s.migr || 0) >= 12) return;
  for (const t of st().all('estetica')) { const e = t.etapa >= 3 ? 1 : 0; if (t.etapa !== e) { t.etapa = e; await st().put('estetica', t); } }
  if (!st().all('servicios').some((x) => x.rubro === 'Vacunas')) for (const [id, nombre, precio] of VACUNAS_BASE) await st().put('servicios', { id, nombre, precio, rubro: 'Vacunas', activo: true });
  const viejo = st().get('servicios', 's-vacuna'); if (viejo && viejo.activo !== false) { viejo.activo = false; await st().put('servicios', viejo); }
  await st().setSettings({ migr: 12, terminales: s.terminales && s.terminales.length ? s.terminales : SETTINGS_BASE.terminales });
}

export { SCREENS, internadosActivos, cobrosPendientes, turnosHoy, interfazActual, img, isAdmin, uid, addDays };
