// PatitaVet · app principal
import { $, esc, money, uid, hoy, ahoraHora, addDays, diffDays, fmtFecha, fmtMes, fmtFechaLarga, sha256, pinHash, initials, waLink, download, csvCell, patita, icon } from './util.js';
import { crearStore, SETTINGS_BASE } from './store.js';
import { CONFIG } from './config.js';

let store;
const ui = {
  user: null, screen: 'inicio', menuOpen: true, modal: null,
  cart: [], ventaCliente: '', pago: 'Efectivo', ventaTab: 'vender', cat: 'Todo',
  filtros: { prod: '', pac: '' }, agendaFecha: hoy(), adminTab: 'conta', mes: hoy().slice(0, 7),
  loginId: null, pin: ''
};

// ───────── Ediciones, roles y permisos ─────────
export const EDICIONES = {
  basica: { nombre: 'Básica', desc: 'Pacientes, agenda, venta, recetas, vacunas, promociones y contabilidad.' },
  estetica: { nombre: 'Estética y baño', desc: 'Todo lo de Básica más tablero de baños y estética.' },
  hospital: { nombre: 'Hospital', desc: 'Todo lo de Básica más hospitalización, jaulas y hojas de tratamiento.' },
  plus: { nombre: 'Plus', desc: 'Todas las funciones.' }
};
const ROLES = { admin: 'Dueño', vet: 'Veterinario(a)', cajero: 'Caja y recepción' };
const SCREENS = [
  { id: 'inicio', label: 'Inicio', titulo: 'Tu madriguera', roles: ['vet', 'cajero'] },
  { id: 'venta', label: 'Venta', titulo: 'Punto de venta', roles: ['cajero'] },
  { id: 'pacientes', label: 'Pacientes', titulo: 'Tu manada', roles: ['vet', 'cajero'] },
  { id: 'agenda', label: 'Agenda', titulo: 'Agenda', roles: ['vet', 'cajero'] },
  { id: 'receta', label: 'Receta', titulo: 'Recetas', roles: ['vet'] },
  { id: 'vacunas', label: 'Vacunas', titulo: 'Vacunas y recordatorios', roles: ['vet', 'cajero'] },
  { id: 'estetica', label: 'Estética', titulo: 'Estética y baño', roles: ['vet', 'cajero'], ed: ['estetica', 'plus'] },
  { id: 'hospital', label: 'Hospital', titulo: 'Hospitalización', roles: ['vet'], ed: ['hospital', 'plus'] },
  { id: 'promos', label: 'Promociones', titulo: 'Promociones y fidelidad', roles: ['cajero'] },
  { id: 'admin', label: 'Administración', titulo: 'Administración', roles: [] }
];
const ed = () => store.settings.edicion || 'plus';
const hasEst = () => ['estetica', 'plus'].includes(ed());
const hasHosp = () => ['hospital', 'plus'].includes(ed());
const esDueno = (u = ui.user) => !!u && u.rol === 'admin';
const isAdmin = (u = ui.user) => !!u && (u.rol === 'admin' || !!u.adminAccess);
const esVet = (u = ui.user) => !!u && (u.rol === 'vet' || u.rol === 'admin');
function canAccess(id, u = ui.user) {
  const s = SCREENS.find((x) => x.id === id);
  if (!s || !u) return false;
  if (s.ed && !s.ed.includes(ed())) return false;
  if (id === 'admin') return isAdmin(u);
  return u.rol === 'admin' || s.roles.includes(u.rol);
}
const visibles = () => SCREENS.filter((s) => canAccess(s.id));

// ───────── Ayudantes de datos ─────────
const pac = (id) => store.get('pacientes', id);
const pacTxt = (p) => (p ? `${p.mascota} · ${p.dueno}` : 'Sin cliente');
const userBy = (id) => store.get('users', id);
const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const byHora = (a, b) => (a.hora || '').localeCompare(b.hora || '');
const lineTotal = (l) => l.precio * l.q * (1 - (l.desc || 0) / 100);
const precioFinal = (p) => p.precio * (1 - (p.desc || 0) / 100);
const serviciosVisibles = () => store.all('servicios').filter((s) => s.activo !== false && (s.rubro !== 'Estética' || hasEst()) && (s.rubro !== 'Hospital' || hasHosp()));
const CATS = ['Alimento', 'Higiene', 'Accesorios', 'Juguetes', 'Farmacia'];

function vacunasPendientes() {
  const ult = {};
  store.all('vacunas').forEach((v) => {
    const k = v.pacienteId + '|' + v.vacuna.toLowerCase();
    if (!ult[k] || (v.fecha || '') > (ult[k].fecha || '')) ult[k] = v;
  });
  const r = store.settings.recordatorios || {};
  return Object.values(ult).filter((v) => v.proxima && pac(v.pacienteId)).map((v) => ({ ...v, dias: diffDays(v.proxima, hoy()) }))
    .filter((v) => (v.dias < 0 && r.tarde && v.dias >= -60) || (v.dias === 0 && r.dia) || (v.dias === 1 && (r.a1 || r.a7)) || (v.dias > 1 && v.dias <= 7 && r.a7))
    .sort((a, b) => a.dias - b.dias);
}
const estadoVac = (d) => (d < 0 ? `Vencida hace ${-d} día${d === -1 ? '' : 's'}` : d === 0 ? 'Vence hoy' : d === 1 ? 'Vence mañana' : `En ${d} días`);
const internadosActivos = () => store.all('internados').filter((i) => !i.alta);

// ───────── Plantillas comunes ─────────
const avatar = (txt, cls = '') => `<span class="avatar ${cls}">${esc(txt)}</span>`;
const chip = (label, action, data, on) => `<button class="chip ${on ? 'on' : ''}" data-action="${action}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${on}">${esc(label)}</button>`;
const empty = (txt) => `<div class="empty">${patita('#CFE3DC', '#F2F8F5', 40)}<p>${esc(txt)}</p></div>`;
const toggleBtn = (on, action, data, a = 'Activo', b = 'Apagado') => `<button class="toggle ${on ? 'on' : ''}" data-action="${action}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${on}">${on ? a : b}</button>`;
const pacOptions = (sel) => `<option value="">Elige un paciente…</option>` + store.all('pacientes').slice().sort((a, b) => a.mascota.localeCompare(b.mascota)).map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(pacTxt(p))}</option>`).join('');
const field = (label, input, extra = '') => `<label class="field ${extra}"><span>${label}</span>${input}</label>`;

// ───────── Arranque ─────────
async function main() {
  try {
    store = await crearStore();
  } catch (e) {
    document.getElementById('app').innerHTML = `<div class="fatal">No se pudo iniciar: ${esc(e.message)}</div>`;
    return;
  }
  try { ui.menuOpen = localStorage.getItem('patitavet:menu') !== '0'; } catch (e) { /* sin almacenamiento */ }
  if (window.matchMedia('(max-width: 760px)').matches) ui.menuOpen = false;
  try { const c = JSON.parse(sessionStorage.getItem('patitavet:carrito') || 'null'); if (c && Array.isArray(c.cart)) { ui.cart = c.cart; ui.ventaCliente = c.cliente || ''; } } catch (e) { /* */ }
  const sid = sessionStorage.getItem('patitavet:sesion');
  const u = sid && store.get('users', sid);
  if (u && u.activo !== false) ui.user = u;
  bindEvents();
  window.addEventListener('patitavet:remote', () => { if (ui.user) { const u = store.get('users', ui.user.id); if (u) ui.user = u; refresh(); } });
  window.addEventListener('patitavet:offline', () => toast('Sin internet: se guardó en este equipo y se enviará al reconectar.'));
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// ───────── Render principal ─────────
function render() {
  const app = $('#app');
  document.body.classList.remove('dimmed');
  if (!ui.user) { app.innerHTML = renderLogin(); return; }
  if (!canAccess(ui.screen)) ui.screen = 'inicio';
  const s = SCREENS.find((x) => x.id === ui.screen);
  app.innerHTML = `
  <div class="shell ${ui.menuOpen ? '' : 'collapsed'}">
    <nav class="sidebar" aria-label="Menú principal">
      <div class="side-top">
        <div class="brand">${patita('#FFFFFF', '#0F766E', 38)}<div><strong>${esc(CONFIG.APP_NOMBRE)}</strong><small>${esc(EDICIONES[ed()].nombre)}</small></div></div>
        <button class="icon-btn" data-action="toggleMenu" aria-label="${ui.menuOpen ? 'Ocultar menú' : 'Mostrar menú'}" aria-expanded="${ui.menuOpen}">${icon.menu}</button>
      </div>
      <div class="nav-list">
        ${visibles().map((x) => { const a = x.id === ui.screen; return `<button class="nav-item ${a ? 'active' : ''}" data-action="go" data-id="${x.id}" aria-label="${x.label}" ${a ? 'aria-current="page"' : ''} title="${x.label}">${patita(a ? '#0F766E' : '#FFFFFF', a ? '#FFFFFF' : '#0F766E', 32)}<span class="label">${x.label}</span></button>`; }).join('')}
      </div>
      <button class="profile-btn" data-action="perfil" aria-label="Mi perfil">${avatar(initials(ui.user.nombre))}<span class="label"><strong>${esc(ui.user.nombre)}</strong><small>${esc(ROLES[ui.user.rol])}${isAdmin() && !esDueno() ? ' · Admin' : ''}</small></span></button>
    </nav>
    <div class="side-scrim" data-action="toggleMenu"></div>
    <main class="main" id="main">
      <div class="page">
        <header class="top">
          <div><h1>${s.titulo}</h1><p class="muted">${esc(store.settings.clinica)} · ${esc(ui.user.nombre)} · ${fmtFechaLarga(hoy())}</p></div>
          ${isAdmin() ? '<span class="badge warm">Acceso administrativo</span>' : ''}
        </header>
        <section id="screen" class="zoom">${SCREEN_RENDER[ui.screen]()}</section>
      </div>
    </main>
  </div>`;
}
function refresh() {
  const el = $('#screen');
  if (!el) return render();
  const main = $('#main'); const y = main ? main.scrollTop : 0;
  el.classList.remove('zoom');
  el.innerHTML = SCREEN_RENDER[ui.screen]();
  if (main) main.scrollTop = y;
  if (ui.modal) refreshModal();
}
function refreshPart(key) {
  const el = document.getElementById('part-' + key);
  if (el && PARTS[key]) el.innerHTML = PARTS[key]();
}

// ───────── Modal y avisos ─────────
function openModal(fn, cls = '') {
  ui.modal = { fn, cls };
  const root = $('#modal-root');
  root.innerHTML = `<div class="backdrop fade" data-action="closeModal"></div><div class="modal-wrap"><div class="modal zoom ${cls}" role="dialog" aria-modal="true"><button class="modal-x" data-action="closeModal" aria-label="Cerrar">${icon.close}</button><div id="modal-body">${fn()}</div></div></div>`;
  document.body.classList.add('dimmed');
  const f = root.querySelector('input:not([type=hidden]):not([type=checkbox]), select, textarea');
  if (f && !f.closest('[data-nofocus]')) setTimeout(() => f.focus(), 60);
}
function refreshModal() { const b = $('#modal-body'); if (b && ui.modal) b.innerHTML = ui.modal.fn(); }
function closeModal() {
  if (ui.modal && ui.modal.locked) return;
  ui.modal = null; $('#modal-root').innerHTML = ''; document.body.classList.remove('dimmed');
}
let toastT;
function toast(msg, tipo = '') {
  const r = $('#toast-root');
  r.innerHTML = `<div class="toast zoom ${tipo}" role="status">${patita('#FDBA74', '#1F2A2E', 24)}<span>${esc(msg)}</span></div>`;
  clearTimeout(toastT); toastT = setTimeout(() => { r.innerHTML = ''; }, 3200);
}
function confirmar(texto, onOk, okTxt = 'Sí, continuar') {
  openModal(() => `<h2>¿Seguro?</h2><p>${esc(texto)}</p><div class="row end"><button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn danger" data-action="confirmOk">${esc(okTxt)}</button></div>`);
  ui.confirmFn = onOk;
}
function imprimir(html) {
  const area = $('#print-area');
  area.innerHTML = html;
  setTimeout(() => { window.print(); }, 50);
}

// ───────── Login ─────────
function renderLogin() {
  const users = store.all('users').filter((u) => u.activo !== false);
  const sel = ui.loginId && store.get('users', ui.loginId);
  const dots = Array.from({ length: 6 }, (_, i) => `<span class="dot ${i < ui.pin.length ? 'on' : ''}"></span>`).join('');
  return `<div class="login">
    <div class="login-card zoom">
      <div class="login-head">${patita('#0F766E', '#FFFFFF', 64)}<div><h1>${esc(CONFIG.APP_NOMBRE)}</h1><p class="muted">${esc(store.settings.clinica)}</p></div></div>
      ${!sel ? `<h2>¿Quién está atendiendo hoy?</h2>
        <div class="user-grid">${users.map((u) => `<button class="user-tile lift" data-action="loginPick" data-id="${u.id}">${avatar(initials(u.nombre), 'lg')}<strong>${esc(u.nombre)}</strong><small>${esc(ROLES[u.rol])}</small></button>`).join('')}</div>
        ${store.settings.demo ? '<p class="hint">Demo · PIN: Dueño 1234 · Dra. Ana 1111 · Carla 2222</p>' : ''}`
      : `<button class="link" data-action="loginBack">← Cambiar de usuario</button>
        <div class="pin-who">${avatar(initials(sel.nombre), 'lg')}<div><strong>${esc(sel.nombre)}</strong><small>${esc(ROLES[sel.rol])}</small></div></div>
        <p class="muted">Escribe tu PIN para entrar</p>
        <div class="dots" aria-live="polite" aria-label="${ui.pin.length} dígitos">${dots}</div>
        <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-action="pinKey" data-k="${n}">${n}</button>`).join('')}<button data-action="pinKey" data-k="del" aria-label="Borrar">⌫</button><button data-action="pinKey" data-k="0">0</button><button class="ok" data-action="pinKey" data-k="ok">Entrar</button></div>`}
    </div></div>`;
}
async function intentarLogin() {
  const u = store.get('users', ui.loginId);
  if (!u) return;
  const lock = leerBloqueo(u.id);
  if (lock.hasta > Date.now()) { ui.pin = ''; render(); return toast(`Demasiados intentos. Espera ${Math.ceil((lock.hasta - Date.now()) / 1000)} segundos.`, 'err'); }
  if (!(await pinCorrecto(u, ui.pin))) {
    lock.n = (lock.n || 0) + 1;
    if (lock.n >= 5) { lock.hasta = Date.now() + 60000; lock.n = 0; }
    guardarBloqueo(u.id, lock);
    ui.pin = ''; render(); toast(lock.hasta > Date.now() ? 'Demasiados intentos. Espera 1 minuto.' : 'PIN incorrecto. Olfatea de nuevo.', 'err'); $('.dots')?.classList.add('shake'); return;
  }
  guardarBloqueo(u.id, { n: 0, hasta: 0 });
  ui.user = u; ui.pin = ''; ui.loginId = null; ui.screen = 'inicio';
  sessionStorage.setItem('patitavet:sesion', u.id);
  render();
  if (u.cambiarPin) modalCambiarPin(true);
}
// PIN: hash con sal por usuario; los PIN guardados con el formato anterior se actualizan al entrar.
async function pinCorrecto(u, pin) {
  if (u.pinHash === await pinHash(u.id, pin)) return true;
  if (u.pinHash === await sha256(pin)) { u.pinHash = await pinHash(u.id, pin); await store.put('users', u); return true; }
  return false;
}
function leerBloqueo(id) { try { return JSON.parse(localStorage.getItem('patitavet:bloqueo:' + id) || '{}'); } catch (e) { return {}; } }
function guardarBloqueo(id, v) { try { localStorage.setItem('patitavet:bloqueo:' + id, JSON.stringify(v)); } catch (e) { /* */ } }
function guardarCarrito() { try { sessionStorage.setItem('patitavet:carrito', JSON.stringify({ cart: ui.cart, cliente: ui.ventaCliente })); } catch (e) { /* */ } }
function logout() { ui.user = null; ui.cart = []; ui.ventaCliente = ''; guardarCarrito(); sessionStorage.removeItem('patitavet:sesion'); closeModal(); render(); }

// ───────── Pantallas ─────────
const SCREEN_RENDER = {
  inicio() {
    const h = new Date().getHours();
    const saludo = h < 12 ? '¡Guau, buenos días' : h < 19 ? '¡Miau, buenas tardes' : '¡Buenas noches';
    const citas = store.all('citas').filter((c) => c.fecha === hoy() && c.estado !== 'Cancelada').sort(byHora);
    const quick = [['venta', 'Vender', '#C2410C', 'go'], ['agenda', 'Nueva cita', '#0F766E', 'nuevaCita'], ['pacientes', 'Nuevo paciente', '#7C3AED', 'nuevoPaciente'], ['receta', 'Receta', '#BE185D', 'go'], ['estetica', 'Estética', '#0369A1', 'go'], ['hospital', 'Internados', '#B45309', 'go'], ['promos', 'Promociones', '#9D174D', 'go'], ['admin', 'Contabilidad', '#115E59', 'go']]
      .filter((q) => canAccess(q[0])).slice(0, 6);
    const vac = canAccess('vacunas') ? vacunasPendientes().slice(0, 4) : [];
    const bajo = canAccess('venta') ? store.all('productos').filter((p) => p.activo !== false && p.stock <= p.minimo) : [];
    const est = canAccess('estetica') ? store.all('estetica').filter((e) => !e.entregado) : [];
    const ints = canAccess('hospital') ? internadosActivos() : [];
    return `<div class="stack">
      <div class="card hero"><h2>${saludo}, ${esc(ui.user.nombre.split(' ')[0] === 'Dra.' || ui.user.nombre.split(' ')[0] === 'Dr.' ? ui.user.nombre : ui.user.nombre.split(' ')[0])}!</h2><p class="muted">Hoy te esperan ${citas.length} colita${citas.length === 1 ? '' : 's'} en agenda. Vamos paso a pasito.</p></div>
      <div class="quick">${quick.map(([id, l, c, a]) => `<button class="qbtn lift" data-action="${a}" data-id="${id}">${patita(c, '#FFFFFF', 60)}<span>${l}</span></button>`).join('')}</div>
      <div class="grid g300">
        <div class="card"><div class="card-h"><h3>Citas de hoy</h3><button class="link" data-action="go" data-id="agenda">Ver agenda</button></div>
          ${citas.length ? citas.slice(0, 5).map((c) => { const p = pac(c.pacienteId); return `<button class="rowbtn lift" data-action="verPaciente" data-id="${c.pacienteId}">${avatar(p ? p.mascota[0] : '?', 'warm')}<span class="grow"><strong>${esc(p ? p.mascota : 'Paciente')}</strong><small>${esc(c.motivo)}</small></span><span class="hora">${esc(c.hora)}</span></button>`; }).join('') : empty('Sin citas hoy. Buen momento para mandar recordatorios.')}
        </div>
        ${canAccess('vacunas') ? `<div class="card warm-card"><div class="card-h"><h3>Vacunas por vencer</h3><button class="link" data-action="go" data-id="vacunas">Ver todas</button></div>
          ${vac.length ? vac.map((v) => { const p = pac(v.pacienteId); return `<div class="mini"><strong>${esc(p.mascota)} · ${esc(v.vacuna)}</strong><small>${estadoVac(v.dias)} · ${esc(p.dueno)}</small></div>`; }).join('') : empty('Todas las colitas al día.')}</div>` : ''}
        ${bajo.length ? `<div class="card"><div class="card-h"><h3>Se está acabando</h3><button class="link" data-action="goInventario">Inventario</button></div>${bajo.slice(0, 5).map((p) => `<div class="mini"><strong>${esc(p.nombre)}</strong><small class="danger-t">Quedan ${p.stock} (mínimo ${p.minimo})</small></div>`).join('')}</div>` : ''}
        ${canAccess('estetica') ? `<div class="card"><div class="card-h"><h3>Estética hoy</h3><button class="link" data-action="go" data-id="estetica">Ver tablero</button></div><div class="grid g2">${ETAPAS.map((n, i) => `<div class="stat"><b>${est.filter((e) => e.etapa === i).length}</b><small>${n}</small></div>`).join('')}</div></div>` : ''}
        ${canAccess('hospital') ? `<div class="card"><div class="card-h"><h3>Internados</h3><button class="link" data-action="go" data-id="hospital">Ver hospital</button></div>${ints.length ? ints.map((i) => { const p = pac(i.pacienteId); return `<button class="rowbtn lift" data-action="verInternado" data-id="${i.id}"><span class="grow"><strong>${esc(p ? p.mascota : '')} · ${esc(jaulaNombre(i.jaulaId))}</strong><small>${esc(i.motivo)} · próxima: ${esc(proximaDosis(i))}</small></span></button>`; }).join('') : empty('Sin internados. ¡Todos en casita!')}</div>` : ''}
      </div></div>`;
  },

  venta() {
    const tabs = [['vender', 'Vender'], ['inventario', 'Inventario'], ['servicios', 'Servicios y precios']];
    let body = '';
    if (ui.ventaTab === 'vender') {
      const cats = ['Todo', ...CATS, 'Servicios'];
      body = `<div class="pos">
        <div class="pos-main">
          <label class="search">${icon.search}<input type="search" data-filter="prod" value="${esc(ui.filtros.prod)}" placeholder="Busca por nombre: croquetas, collar, shampoo…" aria-label="Buscar artículo por nombre"></label>
          <div class="chips">${cats.map((c) => chip(c, 'setCat', { c }, ui.cat === c)).join('')}</div>
          <div id="part-prod">${PARTS.prod()}</div>
        </div>
        <aside class="pos-cart card" id="part-cart">${PARTS.cart()}</aside>
      </div>`;
    } else if (ui.ventaTab === 'inventario') {
      const ps = store.all('productos').slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
      body = `<div class="card"><div class="card-h"><h3>Inventario</h3>${isAdmin() ? '<button class="btn" data-action="editarProducto">+ Nuevo producto</button>' : ''}</div>
        <div class="table-wrap"><table><thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Desc.</th><th>Existencia</th><th>Receta</th><th></th></tr></thead><tbody>
        ${ps.map((p) => `<tr class="${p.activo === false ? 'off' : ''}"><td><strong>${esc(p.nombre)}</strong></td><td>${esc(p.cat)}</td><td>${money(p.precio)}</td><td>${p.desc ? p.desc + '%' : '—'}</td><td class="${p.stock <= p.minimo ? 'danger-t' : ''}"><b>${p.stock}</b> <small>(mín. ${p.minimo})</small></td><td>${p.grupo ? 'Grupo ' + p.grupo : 'Libre'}</td><td class="actions"><button class="btn sm ghost" data-action="entradaStock" data-id="${p.id}">+ Entrada</button>${isAdmin() ? `<button class="btn sm ghost" data-action="editarProducto" data-id="${p.id}">Editar</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    } else {
      const ss = serviciosVisibles();
      body = `<div class="card"><div class="card-h"><h3>Servicios y precios</h3>${isAdmin() ? '<button class="btn" data-action="editarServicio">+ Nuevo servicio</button>' : ''}</div>
        <div class="table-wrap"><table><thead><tr><th>Servicio</th><th>Rubro</th><th>Precio</th><th></th></tr></thead><tbody>
        ${ss.map((s) => `<tr><td><strong>${esc(s.nombre)}</strong></td><td>${esc(s.rubro)}</td><td>${money(s.precio)}</td><td class="actions">${isAdmin() ? `<button class="btn sm ghost" data-action="editarServicio" data-id="${s.id}">Editar</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
    return `<div class="stack"><div class="chips">${tabs.map(([id, l]) => chip(l, 'ventaTab', { id }, ui.ventaTab === id)).join('')}</div>${body}</div>`;
  },

  pacientes() {
    return `<div class="stack">
      <div class="row wrap">
        <label class="search grow">${icon.search}<input type="search" data-filter="pac" value="${esc(ui.filtros.pac)}" placeholder="Busca mascota, dueño o teléfono" aria-label="Buscar paciente"></label>
        <button class="btn warm" data-action="nuevoPaciente">+ Registrar paciente</button>
      </div>
      <p class="muted">${store.all('pacientes').filter((p) => p.promos).length} de ${store.all('pacientes').length} clientes aceptan recibir promociones.</p>
      <div id="part-pac">${PARTS.pac()}</div></div>`;
  },

  agenda() {
    const f = ui.agendaFecha;
    const citas = store.all('citas').filter((c) => c.fecha === f).sort(byHora);
    const prox = store.all('citas').filter((c) => c.fecha > hoy() && c.fecha <= addDays(hoy(), 7) && c.estado !== 'Cancelada').sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    return `<div class="stack">
      <div class="row wrap">
        <button class="btn ghost" data-action="agendaMover" data-d="-1" aria-label="Día anterior">←</button>
        <button class="btn ghost" data-action="agendaHoy">Hoy</button>
        <button class="btn ghost" data-action="agendaMover" data-d="1" aria-label="Día siguiente">→</button>
        <input type="date" class="input w-auto" value="${f}" data-change="agendaFecha" aria-label="Fecha">
        <strong class="grow cap">${fmtFechaLarga(f)}</strong>
        <button class="btn warm" data-action="nuevaCita">+ Nueva cita</button>
      </div>
      <div class="grid g-agenda">
        <div class="stack">${citas.length ? citas.map(citaRow).join('') : empty('No hay citas este día. ¡Agenda una sin perder la huella!')}</div>
        <div class="card"><h3>Próximos 7 días</h3>${prox.length ? prox.map((c) => { const p = pac(c.pacienteId); return `<div class="mini"><strong>${fmtFecha(c.fecha)} · ${esc(c.hora)}</strong><small>${esc(p ? p.mascota : '')} · ${esc(c.motivo)}</small></div>`; }).join('') : empty('Nada agendado todavía.')}
          <p class="hint">El botón de WhatsApp abre el mensaje de recordatorio listo para enviar.</p></div>
      </div></div>`;
  },

  receta() {
    const rs = store.all('recetas').slice().sort((a, b) => b.folio - a.folio);
    const u = ui.user;
    return `<div class="grid g340">
      <form class="card stack" data-form="receta">
        <h3>Nueva receta · folio ${store.settings.folioReceta}</h3>
        ${!u.cedula && u.rol !== 'admin' ? '<div class="alert">Agrega tu cédula profesional en Administración › Usuarios para que salga en la receta.</div>' : ''}
        ${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(ui.recetaPac || '')}</select>`)}
        ${field('Grupo (NOM-064-ZOO)', `<select class="input" name="grupo"><option value="I">Grupo I · receta cuantificada (original y copia)</option><option value="II" selected>Grupo II · receta simple</option><option value="III">Grupo III · venta libre</option></select>`)}
        <div class="grid g2">${field('Medicamento', '<input class="input" name="medicamento" required>')}${field('Presentación', '<input class="input" name="presentacion" placeholder="Ej. frasco 50 ml">')}</div>
        <div class="grid g2">${field('Cantidad', '<input class="input" name="cantidad" required placeholder="Ej. 1 frasco">')}${field('Duración', '<input class="input" name="duracion" placeholder="Ej. 7 días">')}</div>
        ${field('Indicaciones', '<textarea class="input" name="indicaciones" rows="3" required placeholder="Dosis, vía, horario"></textarea>')}
        <button class="btn" type="submit">${icon.print} Guardar e imprimir</button>
      </form>
      <div class="card stack">
        <div class="card-h"><h3>Recetas emitidas</h3>${rs.length ? '<button class="btn sm ghost" data-action="exportRecetas">' + icon.download + ' Libro (CSV)</button>' : ''}</div>
        ${rs.length ? `<div class="table-wrap"><table><thead><tr><th>Folio</th><th>Fecha</th><th>Paciente</th><th>Medicamento</th><th>Grupo</th><th></th></tr></thead><tbody>${rs.slice(0, 30).map((r) => { const p = pac(r.pacienteId); return `<tr><td>${r.folio}</td><td>${fmtFecha(r.fecha)}</td><td>${esc(p ? p.mascota : '')}</td><td>${esc(r.medicamento)}</td><td>${r.grupo}</td><td><button class="btn sm ghost" data-action="reimprimir" data-id="${r.id}">Imprimir</button></td></tr>`; }).join('')}</tbody></table></div>` : empty('Aún no hay recetas.')}
        <p class="hint">Grupo I: bitácora de controlados con ${rs.filter((r) => r.grupo === 'I').length} receta(s). Guarda las copias firmadas.</p>
      </div></div>`;
  },

  vacunas() {
    const pend = vacunasPendientes();
    const r = store.settings.recordatorios || {};
    const planes = store.settings.planesVacuna || SETTINGS_BASE.planesVacuna;
    return `<div class="stack">
      <div class="grid g300">
        <div class="card stack"><div class="card-h"><h3>Colitas con vacuna pendiente</h3><span class="badge">${pend.length}</span></div>
          ${pend.length ? pend.map((v) => { const p = pac(v.pacienteId); const link = waLink(p.telefono, fill(store.settings.msgVacuna, { dueno: p.dueno, mascota: p.mascota, vacuna: v.vacuna, fecha: fmtFecha(v.proxima), clinica: store.settings.clinica })); return `<div class="vac-row"><div class="grow"><strong>${esc(p.mascota)} · ${esc(v.vacuna)}</strong><small class="${v.dias < 0 ? 'danger-t' : ''}">${estadoVac(v.dias)} · ${esc(p.dueno)}</small></div>${link ? `<a class="btn sm wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Avisar</a>` : '<span class="hint">Sin teléfono</span>'}${esVet() ? `<button class="btn sm ghost" data-action="aplicarVacuna" data-id="${v.id}">Aplicada</button>` : ''}</div>`; }).join('') : empty('Ni un peludito con vacuna pendiente.')}
        </div>
        <div class="card stack"><h3>¿Cuándo avisar?</h3>
          ${[['a7', '7 días antes', 'Aviso con tiempo para apartar cita'], ['a1', '1 día antes', 'Confirmación: responde SÍ'], ['dia', 'El mismo día', 'Te esperamos, colita feliz'], ['tarde', 'Si ya se pasó', 'Seguimiento amable para reagendar']].map(([k, t, s]) => `<div class="row"><div class="grow"><strong>${t}</strong><small class="muted block">${s}</small></div>${toggleBtn(!!r[k], 'toggleRecord', { k })}</div>`).join('')}
          ${isAdmin() ? `<form data-form="msgVacuna" class="stack">${field('Mensaje de WhatsApp', `<textarea class="input" name="msg" rows="3">${esc(store.settings.msgVacuna)}</textarea>`)}<p class="hint">Usa {dueno}, {mascota}, {vacuna}, {fecha} y {clinica}.</p><button class="btn sm" type="submit">Guardar mensaje</button></form>` : ''}
          <p class="hint">Cada aviso abre WhatsApp con el mensaje listo. El envío 100% automático necesita la API de WhatsApp Business.</p>
        </div>
      </div>
      <div class="grid g300">${planes.map((pl) => `<div class="card"><h3>Plan ${esc(pl.titulo)}</h3><p class="muted">${esc(pl.sub)}</p>${pl.dosis.map(([e, v]) => `<div class="dose">${patita('#0F766E', '#FFFFFF', 28)}<div><strong>${esc(v)}</strong><small class="muted block">${esc(e)}</small></div></div>`).join('')}</div>`).join('')}</div>
      <p class="hint">Planes de referencia: el MVZ ajusta vacunas y fechas en cada paciente.</p>
    </div>`;
  },

  estetica() {
    const tickets = store.all('estetica').filter((e) => !e.entregado);
    return `<div class="stack">
      <div class="row wrap"><p class="muted grow">Del lodo al listón: sigue cada baño y avisa al dueño cuando su peludito esté listo.</p><button class="btn warm" data-action="nuevoEstetica">+ Recibir mascota</button></div>
      <div class="kanban">${ETAPAS.map((n, i) => { const its = tickets.filter((t) => t.etapa === i); return `<div class="col"><div class="col-h"><strong>${n}</strong><span class="badge">${its.length}</span></div>${its.length ? its.map((t) => estCard(t)).join('') : '<p class="hint center">Nada por aquí, ni un pelito.</p>'}</div>`; }).join('')}</div>
    </div>`;
  },

  hospital() {
    const ints = internadosActivos();
    return `<div class="grid g320">
      <div class="card stack"><div class="card-h"><h3>Jaulas y camas</h3>${isAdmin() ? '<button class="btn sm ghost" data-action="nuevaJaula">+ Jaula</button>' : ''}</div>
        <div class="grid g3">${store.all('jaulas').map((j) => { const i = ints.find((x) => x.jaulaId === j.id); const p = i && pac(i.pacienteId); return i ? `<button class="jaula busy lift" data-action="verInternado" data-id="${i.id}"><strong>${esc(j.nombre)}</strong><small>${esc(p ? p.mascota : 'Ocupada')}</small></button>` : `<button class="jaula lift" data-action="internar" data-jaula="${j.id}"><strong>${esc(j.nombre)}</strong><small>Libre · internar</small></button>`; }).join('')}</div>
      </div>
      <div class="card stack"><div class="card-h"><h3>Pacientes internados</h3><button class="btn sm warm" data-action="internar">+ Internar</button></div>
        ${ints.length ? ints.map((i) => { const p = pac(i.pacienteId); return `<button class="rowbtn lift" data-action="verInternado" data-id="${i.id}"><span class="grow"><strong>${esc(p ? p.mascota : '')} · ${esc(jaulaNombre(i.jaulaId))}</strong><small>${esc(i.motivo)} · día ${diffDays(hoy(), i.ingreso) + 1}</small><small class="warm-t">Próxima dosis: ${esc(proximaDosis(i))}</small></span></button>`; }).join('') : empty('Sin internados. ¡Todos en casita!')}
        <p class="hint">Toca un paciente para abrir su hoja de hospitalización.</p>
      </div></div>`;
  },

  promos() {
    const progs = store.all('fidelidad');
    const opt = store.all('pacientes').filter((p) => p.promos);
    const msg = fill(store.settings.campana, { clinica: store.settings.clinica });
    return `<div class="stack">
      <div class="grid g320">
        <div class="card stack"><div class="card-h"><h3>Tarjetas de fidelidad</h3>${isAdmin() ? '<button class="btn sm" data-action="editarFidelidad">+ Nueva</button>' : ''}</div>
          ${progs.length ? progs.map((f) => `<div class="row"><div class="grow"><strong>${esc(f.nombre)}</strong><small class="muted block">${f.sellos} patitas en ${esc(f.aplicaA)} → ${esc(f.premio)}</small></div>${isAdmin() ? `<button class="btn sm ghost" data-action="editarFidelidad" data-id="${f.id}">Editar</button>` : ''}${toggleBtn(f.activo, 'toggleFidelidad', { id: f.id }, 'Activa', 'Pausada')}</div>`).join('') : empty('Crea tu primera tarjeta de patitas.')}
          <p class="hint">Las patitas se suman solas al cobrar en Venta cuando eliges al cliente.</p>
        </div>
        <div class="card stack"><h3>Campaña por WhatsApp</h3>
          <form data-form="campana" class="stack">${field('Mensaje', `<textarea class="input" name="msg" rows="3">${esc(store.settings.campana)}</textarea>`)}<div class="row"><button class="btn sm" type="submit">Guardar</button><button class="btn sm ghost" type="button" data-action="copiarCampana">Copiar mensaje</button></div></form>
          <p class="muted">${opt.length} cliente(s) aceptaron promociones. Toca para enviar a cada uno:</p>
          <div class="stack sm">${opt.map((p) => { const l = waLink(p.telefono, msg); return `<div class="row"><span class="grow">${esc(p.dueno)} <small class="muted">(${esc(p.mascota)})</small></span>${l ? `<a class="btn sm wa" href="${l}" target="_blank" rel="noopener">${icon.wa} Enviar</a>` : '<span class="hint">Sin teléfono</span>'}</div>`; }).join('') || empty('Nadie ha aceptado promociones todavía.')}</div>
        </div>
      </div>
      <div class="card stack"><h3>Descuentos manuales por producto</h3><p class="hint">Se aplican solos en Venta. En la canasta también puedes dar descuento a un artículo.</p>
        <div class="table-wrap"><table><thead><tr><th>Producto</th><th>Precio</th><th>Descuento</th><th>Precio final</th></tr></thead><tbody>
        ${store.all('productos').filter((p) => p.activo !== false).map((p) => `<tr><td><strong>${esc(p.nombre)}</strong></td><td>${money(p.precio)}</td><td><div class="chips nowrap">${[0, 5, 10, 15, 20].map((v) => chip(v ? v + '%' : 'Sin', 'setDescProd', { id: p.id, v }, (p.desc || 0) === v)).join('')}<input class="input xs" type="number" min="0" max="90" value="${p.desc || 0}" data-change="descProd" data-id="${p.id}" aria-label="Otro porcentaje para ${esc(p.nombre)}"></div></td><td><b class="teal-t">${money(precioFinal(p))}</b></td></tr>`).join('')}
        </tbody></table></div></div>
    </div>`;
  },

  admin() {
    const tabs = [['conta', 'Contabilidad'], ['usuarios', 'Usuarios y permisos'], ['ajustes', 'Ajustes y respaldo']];
    return `<div class="stack"><div class="chips">${tabs.map(([id, l]) => chip(l, 'adminTab', { id }, ui.adminTab === id)).join('')}</div>${ADMIN_TABS[ui.adminTab]()}</div>`;
  }
};

// Partes que se refrescan al escribir en buscadores o cambiar la canasta
const PARTS = {
  prod() {
    const q = ui.filtros.prod.trim().toLowerCase();
    let items;
    if (ui.cat === 'Servicios') {
      items = serviciosVisibles().filter((s) => !q || s.nombre.toLowerCase().includes(q)).map((s) => `<article class="pcard lift"><div class="pcard-img" style="background:#E6F4F1">${patita('#115E59', '#E6F4F1', 40)}</div><strong>${esc(s.nombre)}</strong><small class="muted">${esc(s.rubro)}</small><div class="pcard-foot"><b class="teal-t">${money(s.precio)}</b><button class="btn sm" data-action="addCart" data-tipo="servicio" data-id="${s.id}">Agregar</button></div></article>`);
    } else {
      const tint = { Alimento: ['#FFEDD5', '#C2410C'], Higiene: ['#CCFBF1', '#0F766E'], Accesorios: ['#EDE9FE', '#7C3AED'], Juguetes: ['#FCE7F3', '#BE185D'], Farmacia: ['#E0F2FE', '#0369A1'] };
      items = store.all('productos').filter((p) => p.activo !== false && (ui.cat === 'Todo' || p.cat === ui.cat) && (!q || p.nombre.toLowerCase().includes(q)))
        .map((p) => { const t = tint[p.cat] || ['#F2F8F5', '#0F766E']; const enCarro = ui.cart.find((l) => l.tipo === 'producto' && l.refId === p.id); return `<article class="pcard lift">
          <button class="pcard-main" data-action="verProducto" data-id="${p.id}" aria-label="Ver ${esc(p.nombre)}"><span class="pcard-img" style="background:${t[0]}">${patita(t[1], t[0], 40)}${p.desc ? `<span class="off">-${p.desc}%</span>` : ''}</span><strong>${esc(p.nombre)}</strong><small class="muted">${esc(p.cat)} · ${p.stock > 0 ? p.stock + ' en existencia' : 'Agotado'}</small>${p.grupo === 'I' || p.grupo === 'II' ? '<small class="danger-t"><b>Requiere receta</b></small>' : ''}</button>
          <div class="pcard-foot"><span>${p.desc ? `<s class="muted">${money(p.precio)}</s><br>` : ''}<b class="teal-t">${money(precioFinal(p))}</b></span><button class="btn sm" data-action="addCart" data-tipo="producto" data-id="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>${enCarro ? 'Agregar (' + enCarro.q + ')' : 'Agregar'}</button></div></article>`; });
    }
    if (!items.length) return empty(q ? `Ni rastro de “${ui.filtros.prod}” en el inventario. Olfatea con otro nombre.` : 'No hay artículos en esta categoría.');
    return `<div class="pgrid">${items.join('')}</div>`;
  },
  cart() {
    const c = ui.cart;
    guardarCarrito();
    const n = c.reduce((a, l) => a + l.q, 0);
    const sub = c.reduce((a, l) => a + l.precio * l.q, 0);
    const tot = c.reduce((a, l) => a + lineTotal(l), 0);
    return `<div class="card-h"><h3>Tu canasta</h3><small class="muted">${n} artículo${n === 1 ? '' : 's'}</small></div>
      ${field('Cliente (para patitas de fidelidad)', `<select class="input" data-change="ventaCliente">${pacOptions(ui.ventaCliente).replace('Elige un paciente…', 'Venta de mostrador')}</select>`)}
      ${c.length ? c.map((l, i) => `<div class="cart-line zoom-sm"><div><strong>${esc(l.nombre)}</strong><small class="muted block">${l.q} × ${money(l.precio)}${l.desc ? ` · <span class="warm-t">−${l.desc}%</span>` : ''} = ${money(lineTotal(l))}</small></div>
        <div class="row"><button class="round" data-action="cartQ" data-i="${i}" data-d="-1" aria-label="Quitar uno">−</button><b class="qty">${l.q}</b><button class="round" data-action="cartQ" data-i="${i}" data-d="1" aria-label="Agregar uno">+</button><button class="btn sm soft-warm" data-action="cartDesc" data-i="${i}">Descuento</button></div></div>`).join('') : '<div class="empty sm">La canasta está vacía como plato a la hora de comer.</div>'}
      ${c.some((l) => l.grupo === 'I' || l.grupo === 'II') ? '<div class="alert">Hay un medicamento que requiere receta: se pedirá el folio al cobrar (NOM-064).</div>' : ''}
      <div class="sum"><span>Subtotal</span><span>${money(sub)}</span></div>
      <div class="sum warm-t"><span>Descuentos</span><span>− ${money(sub - tot)}</span></div>
      <div class="sum total"><span>Total (IVA incluido)</span><b>${money(tot)}</b></div>
      <div class="chips g3c">${['Efectivo', 'Tarjeta', 'Transferencia'].map((p) => chip(p, 'setPago', { p }, ui.pago === p)).join('')}</div>
      <button class="btn warm big" data-action="cobrar" ${c.length ? '' : 'disabled'}>Cobrar ${money(tot)}</button>`;
  },
  pac() {
    const q = ui.filtros.pac.trim().toLowerCase();
    const vp = vacunasPendientes();
    const ps = store.all('pacientes').filter((p) => !q || `${p.mascota} ${p.dueno} ${p.telefono} ${p.raza}`.toLowerCase().includes(q)).sort((a, b) => a.mascota.localeCompare(b.mascota));
    if (!ps.length) return empty(q ? 'No encontramos esa huella. Revisa el nombre o registra al paciente.' : 'Registra a tu primer paciente.');
    return `<div class="grid g280">${ps.map((p) => { const v = vp.find((x) => x.pacienteId === p.id); return `<button class="pac-card lift" data-action="verPaciente" data-id="${p.id}">${avatar(p.mascota[0], 'lg teal')}<span class="grow"><strong class="big">${esc(p.mascota)}</strong><small>${esc(p.especie)}${p.raza ? ' · ' + esc(p.raza) : ''}${p.edad ? ' · ' + esc(p.edad) : ''}</small><small>${esc(p.dueno)}${p.telefono ? ' · ' + esc(p.telefono) : ''}</small><small class="${p.promos ? 'teal-t' : 'muted'}"><b>${p.promos ? 'Recibe promociones' : 'Sin promociones'}</b></small>${v ? `<small class="warm-t"><b>${esc(v.vacuna)}: ${estadoVac(v.dias)}</b></small>` : ''}</span></button>`; }).join('')}</div>`;
  }
};

function citaRow(c) {
  const p = pac(c.pacienteId);
  const link = p && waLink(p.telefono, fill(store.settings.msgCita, { dueno: p.dueno, mascota: p.mascota, fecha: fmtFecha(c.fecha), hora: c.hora, clinica: store.settings.clinica }));
  const tag = { Vacuna: 'pink', Consulta: 'teal', Estética: 'blue', Cirugía: 'warm', Otro: '' }[c.tipo] || '';
  return `<div class="cita card ${c.estado === 'Cancelada' ? 'off' : ''}">
    <button class="cita-main" data-action="verPaciente" data-id="${c.pacienteId}"><span class="hora">${esc(c.hora)}</span><span class="grow"><strong>${esc(p ? pacTxt(p) : 'Paciente eliminado')}</strong><small class="muted block">${esc(c.motivo)}</small></span><span class="tag ${tag}">${esc(c.tipo)}</span><span class="tag ${c.estado === 'Atendida' ? 'teal' : c.estado === 'Cancelada' ? '' : 'warm'}">${esc(c.estado)}</span></button>
    <div class="row wrap">${link && c.estado === 'Pendiente' ? `<a class="btn sm wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Recordar</a>` : ''}${c.estado === 'Pendiente' ? `<button class="btn sm" data-action="citaEstado" data-id="${c.id}" data-e="Atendida">Atendida</button><button class="btn sm ghost" data-action="citaEstado" data-id="${c.id}" data-e="Cancelada">Cancelar</button>` : `<button class="btn sm ghost" data-action="citaEstado" data-id="${c.id}" data-e="Pendiente">Reabrir</button>`}<button class="btn sm ghost" data-action="nuevaCita" data-cita="${c.id}">Editar</button><button class="btn sm ghost danger-t" data-action="borrarCita" data-id="${c.id}">Eliminar</button></div></div>`;
}

const ETAPAS = ['Recibido', 'En baño', 'Secado', 'Listo para recoger'];
function estCard(t) {
  const p = pac(t.pacienteId); const s = store.get('servicios', t.servicioId);
  const link = p && waLink(p.telefono, fill(store.settings.msgListo, { dueno: p.dueno, mascota: p.mascota, clinica: store.settings.clinica }));
  return `<div class="ecard zoom-sm"><strong>${esc(p ? p.mascota : '')}</strong><small>${esc(s ? s.nombre : 'Servicio')} · ${money(t.precio)}</small><small class="muted">${esc(p ? p.dueno : '')}</small>${t.notas ? `<small class="muted">${esc(t.notas)}</small>` : ''}
    ${t.etapa < 3 ? `<button class="btn sm" data-action="avanzarEst" data-id="${t.id}">Pasar a ${ETAPAS[t.etapa + 1]}</button>` : `
      ${link ? `<a class="btn sm wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Avisar al dueño</a>` : ''}
      ${!t.cobrado && canAccess('venta') ? `<button class="btn sm warm" data-action="cobrarEst" data-id="${t.id}">Cobrar</button>` : t.cobrado ? '<small class="teal-t"><b>Cobrado</b></small>' : ''}
      <button class="btn sm ghost" data-action="entregarEst" data-id="${t.id}">Entregado</button>`}
    ${t.etapa > 0 ? `<button class="link sm" data-action="regresarEst" data-id="${t.id}">← Regresar etapa</button>` : ''}</div>`;
}
const jaulaNombre = (id) => (store.get('jaulas', id) || {}).nombre || 'Sin jaula';
function proximaDosis(i) {
  const hechas = new Set(i.aplicaciones.filter((a) => a.fecha === hoy()).map((a) => a.tratId));
  const t = i.tratamientos.slice().sort(byHora).find((x) => !hechas.has(x.id));
  return t ? `${t.hora} · ${t.descripcion}` : 'todo aplicado hoy';
}

// ───────── Administración ─────────
function datosMes(mes) {
  const ventas = store.all('ventas').filter((v) => v.fecha.startsWith(mes));
  const gastos = store.all('gastos').filter((g) => g.fecha.startsWith(mes));
  const rubros = {};
  ventas.forEach((v) => v.items.forEach((l) => { rubros[l.rubro] = (rubros[l.rubro] || 0) + lineTotal(l); }));
  const pagos = {};
  ventas.forEach((v) => { pagos[v.pago] = (pagos[v.pago] || 0) + v.total; });
  const ingresos = ventas.reduce((a, v) => a + v.total, 0);
  const egresos = gastos.reduce((a, g) => a + Number(g.monto), 0);
  const cats = {};
  gastos.forEach((g) => { cats[g.categoria] = (cats[g.categoria] || 0) + Number(g.monto); });
  const movs = [
    ...ventas.map((v) => ({ fecha: v.fecha, hora: v.hora, concepto: `Venta ${v.id.slice(0, 6).toUpperCase()} · ${pacTxt(pac(v.pacienteId))}`, tipo: 'Ingreso', categoria: [...new Set(v.items.map((l) => l.rubro))].join(', '), pago: v.pago, monto: v.total, id: v.id, kind: 'venta' })),
    ...gastos.map((g) => ({ fecha: g.fecha, hora: '', concepto: g.concepto, tipo: 'Egreso', categoria: g.categoria, pago: '', monto: Number(g.monto), id: g.id, kind: 'gasto' }))
  ].sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  return { ventas, gastos, rubros, pagos, ingresos, egresos, cats, movs };
}
const ADMIN_TABS = {
  conta() {
    const d = datosMes(ui.mes);
    const maxR = Math.max(1, ...Object.values(d.rubros));
    return `<div class="stack">
      <div class="row wrap"><input type="month" class="input w-auto" value="${ui.mes}" data-change="mes" aria-label="Mes"><strong class="grow cap">${fmtMes(ui.mes)}</strong>
        <button class="btn ghost" data-action="nuevoGasto">+ Registrar gasto</button><button class="btn" data-action="exportar">${icon.download} Exportar para el contador</button></div>
      <div class="grid g220">
        <div class="card kpi"><small>Ingresos</small><b class="teal-t">${money(d.ingresos)}</b><small class="muted">${d.ventas.length} venta(s)</small></div>
        <div class="card kpi"><small>Egresos</small><b class="danger-t">${money(d.egresos)}</b><small class="muted">${d.gastos.length} gasto(s)</small></div>
        <div class="card kpi dark"><small>Utilidad</small><b>${money(d.ingresos - d.egresos)}</b><small>${d.ingresos ? Math.round((d.ingresos - d.egresos) / d.ingresos * 100) + '% de margen' : 'Sin ingresos aún'}</small></div>
      </div>
      <div class="grid g320">
        <div class="card stack"><h3>Ingresos por rubro</h3>${Object.keys(d.rubros).length ? Object.entries(d.rubros).sort((a, b) => b[1] - a[1]).map(([r, v]) => `<div><div class="row"><strong class="grow">${esc(r)}</strong><b>${money(v)}</b></div><div class="bar"><i style="width:${Math.round(v / maxR * 100)}%"></i></div></div>`).join('') : empty('Sin ventas este mes.')}
          <h3>Por forma de pago</h3>${Object.entries(d.pagos).map(([p, v]) => `<div class="row"><span class="grow">${esc(p)}</span><b>${money(v)}</b></div>`).join('') || '<p class="hint">—</p>'}</div>
        <div class="card stack"><h3>Movimientos</h3>${d.movs.length ? `<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Concepto</th><th>Tipo</th><th class="r">Monto</th><th></th></tr></thead><tbody>${d.movs.map((m) => `<tr><td>${fmtFecha(m.fecha)}</td><td><strong>${esc(m.concepto)}</strong><small class="muted block">${esc(m.categoria)}${m.pago ? ' · ' + esc(m.pago) : ''}</small></td><td class="${m.tipo === 'Egreso' ? 'danger-t' : 'teal-t'}"><b>${m.tipo}</b></td><td class="r ${m.tipo === 'Egreso' ? 'danger-t' : ''}"><b>${m.tipo === 'Egreso' ? '− ' : ''}${money(m.monto)}</b></td><td>${m.kind === 'gasto' ? `<button class="btn sm ghost" data-action="borrarGasto" data-id="${m.id}" aria-label="Borrar gasto">✕</button>` : `<button class="btn sm ghost" data-action="verTicket" data-id="${m.id}">Ticket</button>`}</td></tr>`).join('')}</tbody></table></div>` : empty('Sin movimientos este mes.')}</div>
      </div>
      <p class="hint">La contabilidad básica no sustituye a tu contador: le entrega todo ordenado. Los ingresos se calculan de las ventas cobradas en caja.</p></div>`;
  },
  usuarios() {
    const us = store.all('users');
    return `<div class="stack narrow">
      <p class="muted">Cada quien entra con su perfil y PIN y solo ve sus apartados. ${esDueno() ? 'Tú decides quién más entra a Administración.' : 'Solo el dueño puede dar acceso administrativo.'}</p>
      ${us.map((u) => `<div class="card row wrap ${u.activo === false ? 'off' : ''}">${avatar(initials(u.nombre), 'lg')}<div class="grow"><strong>${esc(u.nombre)}</strong><small class="muted block">${esc(ROLES[u.rol])}${u.cedula ? ' · Cédula ' + esc(u.cedula) : ''}${u.activo === false ? ' · Inactivo' : ''}</small><small class="muted block">Ve: ${SCREENS.filter((s) => canAccess(s.id, u)).map((s) => s.label).join(', ')}</small></div>
        ${u.rol === 'admin' ? '<span class="badge teal">Administrador siempre</span>' : esDueno() ? toggleBtn(!!u.adminAccess, 'toggleAdminAccess', { id: u.id }, 'Con acceso admin', 'Sin acceso admin') : `<span class="badge">${u.adminAccess ? 'Con acceso admin' : 'Sin acceso admin'}</span>`}
        ${(u.rol !== 'admin' || esDueno()) ? `<button class="btn sm ghost" data-action="editarUsuario" data-id="${u.id}">Editar</button>` : ''}</div>`).join('')}
      <button class="btn warm self-start" data-action="editarUsuario">+ Agregar usuario</button></div>`;
  },
  ajustes() {
    const s = store.settings;
    return `<div class="grid g340">
      <form class="card stack" data-form="clinica"><h3>Datos de la clínica</h3>
        ${field('Nombre', `<input class="input" name="clinica" value="${esc(s.clinica)}" required>`)}
        ${field('Teléfono', `<input class="input" name="telefono" value="${esc(s.telefono)}">`)}
        ${field('Dirección', `<input class="input" name="direccion" value="${esc(s.direccion)}">`)}
        ${field('Mensaje de recordatorio de cita', `<textarea class="input" name="msgCita" rows="3">${esc(s.msgCita)}</textarea>`)}
        ${field('Mensaje “ya está listo” (estética)', `<textarea class="input" name="msgListo" rows="2">${esc(s.msgListo)}</textarea>`)}
        <button class="btn" type="submit">Guardar</button></form>
      <div class="stack">
        <div class="card stack"><h3>Versión contratada</h3>
          ${esDueno() && store.modo !== 'supabase' ? `<div class="stack sm">${Object.entries(EDICIONES).map(([k, v]) => `<button class="opt ${ed() === k ? 'on' : ''}" data-action="setEdicion" data-k="${k}"><strong>${v.nombre}</strong><small>${v.desc}</small></button>`).join('')}</div><p class="hint">Modo demo: cambia de versión para probarlas. Con Supabase la versión la fija la licencia.</p>` : `<p><b>${EDICIONES[ed()].nombre}</b>: ${EDICIONES[ed()].desc}</p>${store.modo === 'supabase' ? '<p class="hint">Para cambiar de versión, contacta a ISA Soporte.</p>' : ''}`}
        </div>
        <div class="card stack"><h3>Respaldo de datos</h3>
          <p class="muted">Modo de guardado: <b>${store.modo === 'supabase' ? 'Nube (Supabase)' : 'Este navegador'}</b>.${store.modo !== 'supabase' ? ' Haz un respaldo seguido: si se borran los datos del navegador, se pierde la información.' : ''}</p>
          <div class="row wrap"><button class="btn ghost" data-action="respaldo">${icon.download} Descargar respaldo</button>
          <label class="btn ghost file">Restaurar respaldo<input type="file" accept="application/json,.json" data-change="restaurar" hidden></label></div>
          ${esDueno() && s.demo ? '<button class="btn danger" data-action="borrarDemo">Borrar datos de ejemplo y empezar</button>' : ''}
        </div></div></div>`;
  }
};

// ───────── Modales ─────────
function modalPaciente(id) {
  openModal(() => {
    const p = pac(id); if (!p) return '<p>Paciente no encontrado.</p>';
    const hist = store.all('historial').filter((x) => x.pacienteId === id).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const vacs = store.all('vacunas').filter((x) => x.pacienteId === id).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const progs = store.all('fidelidad').filter((f) => f.activo);
    const link = waLink(p.telefono, `Hola ${p.dueno}, te escribimos de ${store.settings.clinica} sobre ${p.mascota}.`);
    return `<div class="m-head">${avatar(p.mascota[0], 'xl teal')}<div><h2>${esc(p.mascota)}</h2><p class="muted">${esc(p.especie)}${p.raza ? ' · ' + esc(p.raza) : ''}${p.sexo ? ' · ' + esc(p.sexo) : ''}${p.edad ? ' · ' + esc(p.edad) : ''}${p.peso ? ' · ' + esc(p.peso) + ' kg' : ''}</p></div><button class="btn sm ghost" data-action="editarPaciente" data-id="${p.id}">Editar datos</button></div>
      <div class="grid g2">
        <div class="box"><small class="lbl">Dueño</small><strong>${esc(p.dueno)}</strong><small class="block">${p.telefono ? 'WhatsApp ' + esc(p.telefono) : 'Sin teléfono'}</small><small class="block">${esc(p.correo || 'Sin correo')}</small>${link ? `<a class="btn sm wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Escribir</a>` : ''}</div>
        <div class="box"><small class="lbl">Alergias y notas</small><strong>${esc(p.alergias || 'Sin alergias registradas')}</strong><small class="block muted">${esc(p.notas || '')}</small></div>
      </div>
      <div class="box row"><div class="grow"><strong>Enviar promociones por WhatsApp</strong><small class="muted block">Aceptó el aviso de privacidad al registrarse.</small></div>${toggleBtn(!!p.promos, 'togglePromo', { id: p.id }, 'Sí', 'No')}</div>
      ${progs.length ? `<div class="box stack sm"><small class="lbl">Tarjetas de fidelidad</small>${progs.map((f) => { const n = (p.sellos || {})[f.id] || 0; return `<div><div class="row"><strong class="grow">${esc(f.nombre)} · ${Math.min(n, f.sellos)} de ${f.sellos}</strong>${n >= f.sellos ? `<button class="btn sm warm" data-action="canjear" data-id="${p.id}" data-f="${f.id}">Canjear: ${esc(f.premio)}</button>` : ''}</div><div class="sellos">${Array.from({ length: f.sellos }, (_, i) => patita(i < n ? '#0F766E' : '#CFE3DC', '#F2F8F5', 26)).join('')}</div></div>`; }).join('')}</div>` : ''}
      <div class="row wrap">
        ${canAccess('agenda') ? `<button class="btn" data-action="nuevaCita" data-pac="${p.id}">Agendar cita</button>` : ''}
        ${canAccess('venta') ? `<button class="btn warm" data-action="venderA" data-id="${p.id}">Venderle algo</button>` : ''}
        ${canAccess('receta') ? `<button class="btn ghost" data-action="recetaA" data-id="${p.id}">Receta</button>` : ''}
        ${canAccess('estetica') ? `<button class="btn ghost" data-action="nuevoEstetica" data-pac="${p.id}">Estética</button>` : ''}
        ${canAccess('hospital') ? `<button class="btn ghost" data-action="internar" data-pac="${p.id}">Internar</button>` : ''}
      </div>
      <div class="grid g2">
        <div class="stack sm"><h3>Historial</h3>
          ${esVet() ? `<form data-form="nota" data-id="${p.id}" class="stack sm"><div class="row"><select class="input w-auto" name="tipo"><option>Consulta</option><option>Nota</option><option>Cirugía</option><option>Estudio</option></select><input class="input" type="date" name="fecha" value="${hoy()}"></div><textarea class="input" name="nota" rows="2" placeholder="Motivo, hallazgos, tratamiento…" required></textarea><button class="btn sm" type="submit">Agregar al historial</button></form>` : ''}
          ${hist.length ? hist.slice(0, 8).map((x) => `<div class="hist"><small class="lbl">${fmtFecha(x.fecha)} · ${esc(x.tipo)} · ${esc((userBy(x.usuarioId) || {}).nombre || '')}</small><p>${esc(x.nota)}</p></div>`).join('') : '<p class="hint">Sin historial todavía.</p>'}</div>
        <div class="stack sm"><h3>Vacunas</h3>
          ${esVet() ? `<form data-form="vacuna" data-id="${p.id}" class="stack sm"><input class="input" name="vacuna" list="dl-vacunas" placeholder="Vacuna" required><datalist id="dl-vacunas"><option>Antirrábica</option><option>Polivalente</option><option>Parvovirus</option><option>Triple felina</option><option>Leucemia felina</option><option>Bordetella</option><option>Desparasitación</option></datalist><div class="row">${field('Aplicada', `<input class="input" type="date" name="fecha" value="${hoy()}" required>`)}${field('Próxima', `<input class="input" type="date" name="proxima" value="${addDays(hoy(), 365)}">`)}</div><input class="input" name="lote" placeholder="Lote (opcional)"><button class="btn sm" type="submit">Registrar vacuna</button></form>` : ''}
          ${vacs.length ? vacs.map((v) => `<div class="hist"><strong>${esc(v.vacuna)}</strong><small class="block muted">Aplicada ${fmtFecha(v.fecha)}${v.proxima ? ' · próxima ' + fmtFecha(v.proxima) : ''}${v.lote ? ' · lote ' + esc(v.lote) : ''}</small></div>`).join('') : '<p class="hint">Sin vacunas registradas.</p>'}</div>
      </div>
      ${isAdmin() ? `<button class="link danger-t" data-action="borrarPaciente" data-id="${p.id}">Eliminar paciente</button>` : ''}`;
  }, 'wide');
}

function modalPacienteForm(id) {
  const p = id ? pac(id) : { mascota: '', especie: 'Perro', raza: '', sexo: '', edad: '', peso: '', alergias: '', dueno: '', telefono: '', correo: '', promos: true, notas: '' };
  openModal(() => `<h2>${id ? 'Editar paciente' : 'Bienvenido a la manada'}</h2>
    <form data-form="paciente" data-id="${id || ''}" class="stack">
      <h3>Mascota</h3>
      <div class="grid g2">${field('Nombre de la mascota *', `<input class="input" name="mascota" required value="${esc(p.mascota)}">`)}${field('Especie', `<select class="input" name="especie">${['Perro', 'Gato', 'Ave', 'Conejo', 'Roedor', 'Reptil', 'Otro'].map((e) => `<option ${p.especie === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
      ${field('Raza', `<input class="input" name="raza" value="${esc(p.raza)}">`)}${field('Sexo', `<select class="input" name="sexo"><option value="">—</option>${['Macho', 'Hembra'].map((e) => `<option ${p.sexo === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
      ${field('Edad', `<input class="input" name="edad" placeholder="Ej. 3 años" value="${esc(p.edad)}">`)}${field('Peso (kg)', `<input class="input" name="peso" inputmode="decimal" value="${esc(p.peso)}">`)}</div>
      ${field('Alergias', `<input class="input" name="alergias" value="${esc(p.alergias)}">`)}
      <h3>Dueño</h3>
      <div class="grid g2">${field('Nombre del dueño *', `<input class="input" name="dueno" required value="${esc(p.dueno)}">`)}${field('WhatsApp (10 dígitos)', `<input class="input" name="telefono" type="tel" inputmode="tel" value="${esc(p.telefono)}">`)}
      ${field('Correo', `<input class="input" name="correo" type="email" value="${esc(p.correo)}">`)}</div>
      ${field('Notas', `<textarea class="input" name="notas" rows="2">${esc(p.notas)}</textarea>`)}
      <label class="check"><input type="checkbox" name="promos" ${p.promos ? 'checked' : ''}><span>Acepta recibir promociones por WhatsApp. Se le informó el aviso de privacidad de ${esc(store.settings.clinica)}.</span></label>
      <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar paciente</button></div>
    </form>`, 'wide');
}

function modalCita(citaId, pacId) {
  const c = citaId ? store.get('citas', citaId) : { pacienteId: pacId || '', fecha: ui.agendaFecha < hoy() ? hoy() : ui.agendaFecha, hora: '10:00', tipo: 'Consulta', motivo: '' };
  const tipos = ['Consulta', 'Vacuna', 'Cirugía', 'Otro'].concat(hasEst() ? ['Estética'] : []);
  openModal(() => `<h2>${citaId ? 'Editar cita' : 'Nueva cita'}</h2><form data-form="cita" data-id="${citaId || ''}" class="stack">
    ${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(c.pacienteId)}</select>`)}
    <div class="grid g2">${field('Fecha', `<input class="input" type="date" name="fecha" value="${c.fecha}" required>`)}${field('Hora', `<input class="input" type="time" name="hora" value="${c.hora}" required>`)}</div>
    ${field('Tipo', `<select class="input" name="tipo">${tipos.map((t) => `<option ${c.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    ${field('Motivo', `<input class="input" name="motivo" value="${esc(c.motivo)}" required placeholder="Ej. Revisión de oído">`)}
    <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar cita</button></div></form>`);
}

function modalProducto(id) {
  openModal(() => {
    const p = store.get('productos', id);
    return `<div class="prod-hero">${patita('#0F766E', '#E6F4F1', 96)}</div><h2>${esc(p.nombre)}</h2><p class="muted">${esc(p.cat)} · ${p.stock} en existencia${p.grupo ? ' · Grupo ' + p.grupo : ''}</p>
      <div class="row"><b class="price">${money(precioFinal(p))}</b>${p.desc ? `<span class="muted">Precio de lista ${money(p.precio)}</span>` : ''}</div>
      ${isAdmin() || ui.user.rol === 'cajero' ? `<small class="lbl">Descuento manual en este producto</small><div class="chips">${[0, 5, 10, 15, 20].map((v) => chip(v ? v + '%' : 'Sin', 'setDescProd', { id: p.id, v }, (p.desc || 0) === v)).join('')}</div>` : ''}
      <div class="row end">${isAdmin() ? `<button class="btn ghost" data-action="editarProducto" data-id="${p.id}">Editar</button>` : ''}<button class="btn" data-action="addCart" data-tipo="producto" data-id="${p.id}" data-close="1" ${p.stock <= 0 ? 'disabled' : ''}>Agregar a la canasta</button></div>`;
  });
}
function modalProductoForm(id) {
  const p = id ? store.get('productos', id) : { nombre: '', cat: 'Alimento', precio: '', costo: '', stock: 0, minimo: 2, grupo: '', desc: 0, activo: true };
  openModal(() => `<h2>${id ? 'Editar producto' : 'Nuevo producto'}</h2><form data-form="producto" data-id="${id || ''}" class="stack">
    ${field('Nombre', `<input class="input" name="nombre" required value="${esc(p.nombre)}">`)}
    <div class="grid g2">${field('Categoría', `<select class="input" name="cat">${CATS.map((c) => `<option ${p.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}${field('Receta (NOM-064)', `<select class="input" name="grupo"><option value="">Venta libre</option><option value="I" ${p.grupo === 'I' ? 'selected' : ''}>Grupo I · cuantificada</option><option value="II" ${p.grupo === 'II' ? 'selected' : ''}>Grupo II · simple</option></select>`)}
    ${field('Precio de venta', `<input class="input" type="number" step="0.01" min="0" name="precio" required value="${p.precio}">`)}${field('Costo', `<input class="input" type="number" step="0.01" min="0" name="costo" value="${p.costo}">`)}
    ${field('Existencia', `<input class="input" type="number" min="0" name="stock" required value="${p.stock}">`)}${field('Mínimo (alerta)', `<input class="input" type="number" min="0" name="minimo" value="${p.minimo}">`)}
    ${field('Descuento %', `<input class="input" type="number" min="0" max="90" name="desc" value="${p.desc || 0}">`)}</div>
    <label class="check"><input type="checkbox" name="activo" ${p.activo !== false ? 'checked' : ''}><span>Producto activo (se muestra en Venta)</span></label>
    <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`);
}
function modalServicioForm(id) {
  const s = id ? store.get('servicios', id) : { nombre: '', precio: '', rubro: 'Consultas', activo: true };
  const rubros = ['Consultas'].concat(hasEst() ? ['Estética'] : [], hasHosp() ? ['Hospital'] : []);
  openModal(() => `<h2>${id ? 'Editar servicio' : 'Nuevo servicio'}</h2><form data-form="servicio" data-id="${id || ''}" class="stack">
    ${field('Nombre', `<input class="input" name="nombre" required value="${esc(s.nombre)}">`)}
    <div class="grid g2">${field('Precio', `<input class="input" type="number" step="0.01" min="0" name="precio" required value="${s.precio}">`)}${field('Rubro', `<select class="input" name="rubro">${rubros.map((r) => `<option ${s.rubro === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`)}</div>
    <label class="check"><input type="checkbox" name="activo" ${s.activo !== false ? 'checked' : ''}><span>Servicio activo</span></label>
    <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`);
}

function modalInternado(id) {
  openModal(() => {
    const i = store.get('internados', id); if (!i) return '';
    const p = pac(i.pacienteId);
    const hechas = new Map(i.aplicaciones.filter((a) => a.fecha === hoy()).map((a) => [a.tratId, a]));
    const ult = i.signos[i.signos.length - 1];
    const reporte = `Hola ${p ? p.dueno : ''}, reporte de ${p ? p.mascota : ''} (${store.settings.clinica}): ${ult ? [ult.temp && `temperatura ${ult.temp} °C`, ult.fc && `FC ${ult.fc}`, ult.fr && `FR ${ult.fr}`].filter(Boolean).join(', ') + '. ' + (ult.nota || '') : 'sigue en observación.'} Va mejorando paso a pasito.`;
    const link = p && waLink(p.telefono, reporte);
    return `<div class="m-head">${avatar(p ? p.mascota[0] : '?', 'xl warm')}<div><h2>${esc(p ? p.mascota : '')} · ${esc(jaulaNombre(i.jaulaId))}</h2><p class="muted">${esc(p ? p.especie + ' · ' + p.dueno : '')} · ingresó ${fmtFecha(i.ingreso)} (día ${diffDays(hoy(), i.ingreso) + 1})</p></div></div>
      <div class="box"><small class="lbl">Motivo / diagnóstico</small><strong>${esc(i.motivo)}</strong></div>
      <h3>Hoja de tratamiento de hoy</h3>
      ${i.tratamientos.slice().sort(byHora).map((t) => { const a = hechas.get(t.id); return `<div class="row trat"><b class="hora">${esc(t.hora)}</b><span class="grow">${esc(t.descripcion)}${a ? `<small class="muted block">Aplicado ${esc(a.hora)} por ${esc((userBy(a.usuarioId) || {}).nombre || '')}</small>` : ''}</span>${toggleBtn(!!a, 'aplicarTrat', { id: i.id, t: t.id }, 'Aplicado', 'Pendiente')}<button class="btn sm ghost" data-action="borrarTrat" data-id="${i.id}" data-t="${t.id}" aria-label="Quitar tratamiento">✕</button></div>`; }).join('') || '<p class="hint">Sin tratamientos. Agrega el primero.</p>'}
      <form data-form="trat" data-id="${i.id}" class="row wrap"><input class="input w-auto" type="time" name="hora" required value="08:00" aria-label="Hora"><input class="input grow" name="descripcion" placeholder="Medicamento y dosis" required aria-label="Tratamiento"><button class="btn sm" type="submit">Agregar</button></form>
      <h3>Signos vitales</h3>
      ${i.signos.slice(-4).reverse().map((s) => `<div class="hist"><small class="lbl">${fmtFecha(s.fecha)} ${esc(s.hora)}</small><p>${esc([s.temp && `Temp ${s.temp} °C`, s.fc && `FC ${s.fc}`, s.fr && `FR ${s.fr}`, s.nota].filter(Boolean).join(' · '))}</p></div>`).join('') || '<p class="hint">Sin registros.</p>'}
      <form data-form="signos" data-id="${i.id}" class="row wrap"><input class="input xs2" name="temp" placeholder="Temp °C" inputmode="decimal" required aria-label="Temperatura"><input class="input xs2" name="fc" placeholder="FC" inputmode="numeric" aria-label="Frecuencia cardiaca"><input class="input xs2" name="fr" placeholder="FR" inputmode="numeric" aria-label="Frecuencia respiratoria"><input class="input grow" name="nota" placeholder="Nota" aria-label="Nota"><button class="btn sm" type="submit">Registrar</button></form>
      <div class="row wrap end">${link ? `<a class="btn wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Reporte al dueño</a>` : ''}<button class="btn warm" data-action="darAlta" data-id="${i.id}">Dar de alta</button></div>`;
  }, 'wide');
}

function modalCambiarPin(forzado) {
  openModal(() => `<h2>${forzado ? 'Crea tu PIN personal' : 'Cambiar mi PIN'}</h2>${forzado ? '<p class="muted">Por seguridad cambia el PIN de ejemplo antes de empezar.</p>' : ''}
    <form data-form="pin" class="stack">${forzado ? '' : field('PIN actual', '<input class="input" type="password" inputmode="numeric" name="actual" required autocomplete="current-password">')}
    ${field('PIN nuevo (4 a 6 números)', '<input class="input" type="password" inputmode="numeric" name="nuevo" pattern="[0-9]{4,6}" required autocomplete="new-password">')}
    ${field('Confirma el PIN', '<input class="input" type="password" inputmode="numeric" name="conf" pattern="[0-9]{4,6}" required autocomplete="new-password">')}
    <button class="btn" type="submit">Guardar PIN</button></form>`);
  if (forzado) ui.modal.locked = true;
}

function ticketHTML(v, paraImprimir) {
  const p = pac(v.pacienteId); const u = userBy(v.usuarioId);
  const s = store.settings;
  return `<div class="${paraImprimir ? 'ticket-print' : 'ticket'}"><div class="center"><strong>${esc(s.clinica)}</strong><br><small>${esc(s.direccion)}${s.telefono ? ' · Tel. ' + esc(s.telefono) : ''}</small></div>
    <p><small>Ticket ${v.id.slice(0, 8).toUpperCase()} · ${fmtFecha(v.fecha)} ${esc(v.hora)}<br>Atendió: ${esc(u ? u.nombre : '')}${p ? '<br>Cliente: ' + esc(pacTxt(p)) : ''}</small></p>
    <table>${v.items.map((l) => `<tr><td>${l.q} × ${esc(l.nombre)}${l.desc ? ` (−${l.desc}%)` : ''}</td><td class="r">${money(lineTotal(l))}</td></tr>`).join('')}</table>
    <p class="r"><small>Subtotal ${money(v.subtotal)} · Descuentos −${money(v.descuento)}</small><br><b>Total ${money(v.total)}</b><br><small>${esc(v.pago)} · IVA incluido</small></p>
    ${v.folioReceta ? `<p><small>Receta folio ${esc(v.folioReceta)}</small></p>` : ''}
    ${(v.premios || []).map((x) => `<p class="center"><b>${esc(x)}</b></p>`).join('')}
    <p class="center"><small>¡Gracias por cuidar a tu peludito!</small></p></div>`;
}

function recetaHTML(r) {
  const p = pac(r.pacienteId); const u = userBy(r.usuarioId) || {}; const s = store.settings;
  const tit = r.grupo === 'I' ? 'Receta médica cuantificada' : 'Receta médica';
  const hoja = (copia) => `<div class="rx"><div class="rx-h"><div><strong class="rx-cl">${esc(s.clinica)}</strong><br><small>${esc(s.direccion)}${s.telefono ? ' · Tel. ' + esc(s.telefono) : ''}</small></div><div class="r"><b>${tit}</b><br><small>Folio ${r.folio} · ${fmtFecha(r.fecha)}</small>${copia ? `<br><b>${copia}</b>` : ''}</div></div>
    <p><small>MVZ: <b>${esc(u.nombre || '')}</b> · Cédula profesional: <b>${esc(u.cedula || '________')}</b></small></p>
    <p><small>Paciente: <b>${esc(p ? p.mascota : '')}</b> · ${esc(p ? p.especie : '')}${p && p.raza ? ' · ' + esc(p.raza) : ''}${p && p.edad ? ' · ' + esc(p.edad) : ''}${p && p.peso ? ' · ' + esc(p.peso) + ' kg' : ''}<br>Propietario: ${esc(p ? p.dueno : '')}</small></p>
    <div class="rx-b"><p><b>Rx</b> ${esc(r.medicamento)}${r.presentacion ? ' · ' + esc(r.presentacion) : ''}</p><p>Cantidad: <b>${esc(r.cantidad)}</b>${r.duracion ? ' · Duración: ' + esc(r.duracion) : ''}</p><p>Indicaciones: ${esc(r.indicaciones)}</p></div>
    <div class="rx-f"><span>Grupo ${r.grupo} · NOM-064-ZOO-2000</span><span>______________________<br>Firma del MVZ</span></div></div>`;
  return r.grupo === 'I' ? hoja('ORIGINAL') + '<div class="page-break"></div>' + hoja('COPIA') : hoja('');
}

// ───────── Exportación para el contador ─────────
function xmlEsc(s) { return String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])); }
function hojaXML(nombre, filas) {
  return `<Worksheet ss:Name="${xmlEsc(nombre)}"><Table>${filas.map((f, i) => `<Row>${f.map((c) => (typeof c === 'number' ? `<Cell${i === 0 ? ' ss:StyleID="h"' : ' ss:StyleID="m"'}><Data ss:Type="Number">${c}</Data></Cell>` : `<Cell${i === 0 ? ' ss:StyleID="h"' : ''}><Data ss:Type="String">${xmlEsc(c)}</Data></Cell>`)).join('')}</Row>`).join('')}</Table></Worksheet>`;
}
function exportarContador(formato) {
  const d = datosMes(ui.mes);
  const s = store.settings;
  const r2 = (n) => Math.round(n * 100) / 100;
  const detalle = [['Fecha', 'Hora', 'Ticket', 'Cliente', 'Concepto', 'Rubro', 'Cantidad', 'Precio unitario', 'Descuento %', 'Importe', 'Forma de pago', 'Atendió']];
  d.ventas.forEach((v) => v.items.forEach((l) => detalle.push([v.fecha, v.hora, v.id.slice(0, 8).toUpperCase(), pacTxt(pac(v.pacienteId)), l.nombre, l.rubro, l.q, r2(l.precio), l.desc || 0, r2(lineTotal(l)), v.pago, (userBy(v.usuarioId) || {}).nombre || ''])));
  const egresos = [['Fecha', 'Concepto', 'Categoría', 'Monto']].concat(d.gastos.map((g) => [g.fecha, g.concepto, g.categoria, r2(Number(g.monto))]));
  const resumen = [['Concepto', 'Monto'], ['Clínica: ' + s.clinica, ''], ['Periodo: ' + fmtMes(ui.mes), ''], ['Ingresos totales', r2(d.ingresos)], ...Object.entries(d.rubros).map(([k, v]) => ['  Ingresos · ' + k, r2(v)]), ['Egresos totales', r2(d.egresos)], ...Object.entries(d.cats).map(([k, v]) => ['  Egresos · ' + k, r2(v)]), ['Utilidad', r2(d.ingresos - d.egresos)], ...Object.entries(d.pagos).map(([k, v]) => ['Cobrado en ' + k, r2(v)])];
  const base = `contabilidad_${ui.mes}_${s.clinica.replace(/[^\wÁÉÍÓÚáéíóúÑñ]+/g, '_')}`;
  if (formato === 'csv') {
    const filas = [['Fecha', 'Tipo', 'Concepto', 'Categoría o rubro', 'Forma de pago', 'Monto']].concat(d.movs.map((m) => [m.fecha, m.tipo, m.concepto, m.categoria, m.pago, r2(m.tipo === 'Egreso' ? -m.monto : m.monto)]));
    download(base + '.csv', '﻿' + filas.map((f) => f.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  } else {
    const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#CCFBF1" ss:Pattern="Solid"/></Style><Style ss:ID="m"><NumberFormat ss:Format="#,##0.00"/></Style></Styles>${hojaXML('Resumen', resumen)}${hojaXML('Ingresos detalle', detalle)}${hojaXML('Egresos', egresos)}</Workbook>`;
    download(base + '.xls', xml, 'application/vnd.ms-excel');
  }
  return base + (formato === 'csv' ? '.csv' : '.xls');
}

// ───────── Acciones ─────────
const actions = {
  go: (d) => { ui.screen = d.id; if (window.matchMedia('(max-width: 760px)').matches) ui.menuOpen = false; closeModal(); render(); $('#main')?.scrollTo(0, 0); },
  toggleMenu: () => { ui.menuOpen = !ui.menuOpen; try { localStorage.setItem('patitavet:menu', ui.menuOpen ? '1' : '0'); } catch (e) { /* */ } $('.shell')?.classList.toggle('collapsed', !ui.menuOpen); const b = $('.side-top .icon-btn'); if (b) { b.setAttribute('aria-label', ui.menuOpen ? 'Ocultar menú' : 'Mostrar menú'); b.setAttribute('aria-expanded', ui.menuOpen); } },
  closeModal: () => closeModal(),
  confirmOk: async () => { const fn = ui.confirmFn; ui.confirmFn = null; closeModal(); if (fn) await fn(); },
  loginPick: (d) => { ui.loginId = d.id; ui.pin = ''; render(); },
  loginBack: () => { ui.loginId = null; ui.pin = ''; render(); },
  pinKey: (d) => { if (d.k === 'del') ui.pin = ui.pin.slice(0, -1); else if (d.k === 'ok') { if (ui.pin.length >= 4) return intentarLogin(); return toast('El PIN tiene de 4 a 6 números.'); } else if (ui.pin.length < 6) ui.pin += d.k; render(); },
  perfil: () => openModal(() => `<div class="m-head">${avatar(initials(ui.user.nombre), 'xl')}<div><h2>${esc(ui.user.nombre)}</h2><p class="muted">${esc(ROLES[ui.user.rol])}${isAdmin() ? ' · acceso administrativo' : ''}</p></div></div>
    <div class="stack"><button class="btn ghost" data-action="cambiarPin">Cambiar mi PIN</button><button class="btn" data-action="logout">${icon.logout} Cambiar de usuario / salir</button></div><p class="hint">Versión ${CONFIG.VERSION} · ${EDICIONES[ed()].nombre}</p>`),
  cambiarPin: () => modalCambiarPin(false),
  logout: () => logout(),

  nuevoPaciente: () => modalPacienteForm(),
  editarPaciente: (d) => modalPacienteForm(d.id),
  verPaciente: (d) => modalPaciente(d.id),
  togglePromo: async (d) => { const p = pac(d.id); p.promos = !p.promos; await store.put('pacientes', p); refresh(); },
  canjear: async (d) => { const p = pac(d.id); const f = store.get('fidelidad', d.f); p.sellos[d.f] = Math.max(0, (p.sellos[d.f] || 0) - f.sellos); await store.put('pacientes', p); toast(`Premio canjeado: ${f.premio}. ¡Colita feliz!`); refresh(); },
  borrarPaciente: (d) => confirmar('Se eliminará el paciente y se cancelarán sus citas pendientes. Su historial queda en los respaldos anteriores.', async () => { for (const c of store.all('citas').filter((x) => x.pacienteId === d.id && x.estado === 'Pendiente')) { c.estado = 'Cancelada'; await store.put('citas', c); } await store.del('pacientes', d.id); if (ui.ventaCliente === d.id) ui.ventaCliente = ''; toast('Paciente eliminado.'); refresh(); }, 'Eliminar'),
  venderA: (d) => { ui.ventaCliente = d.id; ui.ventaTab = 'vender'; actions.go({ id: 'venta' }); },
  recetaA: (d) => { ui.recetaPac = d.id; actions.go({ id: 'receta' }); },

  nuevaCita: (d) => modalCita(d.cita, d.pac),
  citaEstado: async (d) => { const c = store.get('citas', d.id); c.estado = d.e; await store.put('citas', c); refresh(); },
  borrarCita: (d) => confirmar('¿Eliminar esta cita?', async () => { await store.del('citas', d.id); refresh(); }, 'Eliminar'),
  agendaMover: (d) => { ui.agendaFecha = addDays(ui.agendaFecha, Number(d.d)); refresh(); },
  agendaHoy: () => { ui.agendaFecha = hoy(); refresh(); },

  ventaTab: (d) => { ui.ventaTab = d.id; refresh(); },
  goInventario: () => { ui.ventaTab = 'inventario'; actions.go({ id: 'venta' }); },
  setCat: (d) => { ui.cat = d.c; refresh(); },
  verProducto: (d) => modalProducto(d.id),
  addCart: (d) => {
    if (d.tipo === 'producto') {
      const p = store.get('productos', d.id);
      const l = ui.cart.find((x) => x.tipo === 'producto' && x.refId === p.id);
      if ((l ? l.q : 0) + 1 > p.stock) return toast(`Solo quedan ${p.stock} de ${p.nombre}.`);
      if (l) l.q++; else ui.cart.push({ tipo: 'producto', refId: p.id, nombre: p.nombre, precio: precioFinal(p), q: 1, desc: 0, rubro: 'Productos', cat: p.cat, grupo: p.grupo });
    } else {
      const s = store.get('servicios', d.id);
      const l = ui.cart.find((x) => x.tipo === 'servicio' && x.refId === s.id && !x.esteticaId);
      if (l) l.q++; else ui.cart.push({ tipo: 'servicio', refId: s.id, nombre: s.nombre, precio: s.precio, q: 1, desc: 0, rubro: s.rubro });
    }
    if (d.close) { closeModal(); toast('Agregado a la canasta.'); }
    if (ui.screen === 'venta') { refreshPart('prod'); refreshPart('cart'); }
  },
  cartQ: (d) => {
    const l = ui.cart[Number(d.i)]; if (!l) return;
    const nq = l.q + Number(d.d);
    if (l.tipo === 'producto' && nq > store.get('productos', l.refId).stock) return toast('No hay más existencia.');
    if (nq <= 0) ui.cart.splice(Number(d.i), 1); else l.q = nq;
    refreshPart('prod'); refreshPart('cart');
  },
  cartDesc: (d) => {
    const i = Number(d.i);
    openModal(() => { const l = ui.cart[i]; if (!l) return ''; return `<h2>Descuento en esta venta</h2><p class="muted">${esc(l.nombre)}</p><div class="chips">${[0, 5, 10, 15, 20].map((v) => chip(v ? v + '%' : 'Sin', 'setDescLinea', { i, v }, (l.desc || 0) === v)).join('')}</div>${field('Otro porcentaje (0 a 100)', `<input class="input w-auto" type="number" min="0" max="100" value="${l.desc || 0}" data-change="descLinea" data-i="${i}">`)}<div class="row end"><button class="btn" data-action="closeModal">Listo</button></div>`; });
  },
  setDescLinea: (d) => { const l = ui.cart[Number(d.i)]; if (l) l.desc = Number(d.v); refreshModal(); refreshPart('cart'); },
  setPago: (d) => { ui.pago = d.p; refreshPart('cart'); },
  cobrar: () => {
    if (!ui.cart.length) return toast('La canasta está vacía.');
    const conReceta = ui.cart.some((l) => l.grupo === 'I' || l.grupo === 'II');
    if (conReceta) {
      openModal(() => `<h2>Receta requerida</h2><p class="muted">La canasta lleva un medicamento de Grupo I o II (NOM-064). Anota el folio de la receta que respalda la venta.</p><form data-form="folioVenta" class="stack">${field('Folio de receta', '<input class="input" name="folio" required>')}<button class="btn warm" type="submit">Cobrar</button></form>`);
    } else finalizarVenta('');
  },

  entradaStock: (d) => { const p = store.get('productos', d.id); openModal(() => `<h2>Entrada de mercancía</h2><p class="muted">${esc(p.nombre)} · hoy hay ${p.stock}</p><form data-form="entrada" data-id="${p.id}" class="stack">${field('Piezas que llegaron', '<input class="input" type="number" min="1" name="q" required>')}${field('Costo total (opcional, se registra como gasto)', '<input class="input" type="number" min="0" step="0.01" name="costo">')}<button class="btn" type="submit">Sumar al inventario</button></form>`); },
  editarProducto: (d) => modalProductoForm(d.id),
  editarServicio: (d) => modalServicioForm(d.id),
  setDescProd: async (d) => { const p = store.get('productos', d.id); p.desc = Number(d.v); await store.put('productos', p); sincronizarPrecios(p); refresh(); },
  copiarCampana: async () => { try { await navigator.clipboard.writeText(fill(store.settings.campana, { clinica: store.settings.clinica })); toast('Mensaje copiado.'); } catch (e) { toast('No se pudo copiar. Selecciona el texto a mano.'); } },
  editarFidelidad: (d) => {
    const f = d.id ? store.get('fidelidad', d.id) : { nombre: '', aplicaA: 'Consultas', sellos: 10, premio: '', activo: true };
    const ops = ['Consultas', ...CATS, 'Productos', 'Todo'].concat(hasEst() ? ['Estética'] : [], hasHosp() ? ['Hospital'] : []);
    openModal(() => `<h2>${d.id ? 'Editar tarjeta' : 'Nueva tarjeta de fidelidad'}</h2><form data-form="fidelidad" data-id="${d.id || ''}" class="stack">${field('Nombre', `<input class="input" name="nombre" required value="${esc(f.nombre)}" placeholder="Ej. Baños">`)}<div class="grid g2">${field('Suma patitas en', `<select class="input" name="aplicaA">${ops.map((o) => `<option ${f.aplicaA === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`)}${field('Patitas para el premio', `<input class="input" type="number" min="2" max="20" name="sellos" required value="${f.sellos}">`)}</div>${field('Premio', `<input class="input" name="premio" required value="${esc(f.premio)}" placeholder="Ej. El baño 11 es gratis">`)}<div class="row end">${d.id ? `<button class="btn ghost danger-t" type="button" data-action="borrarFidelidad" data-id="${d.id}">Eliminar</button>` : ''}<button class="btn" type="submit">Guardar</button></div></form>`);
  },
  borrarFidelidad: (d) => confirmar('¿Eliminar esta tarjeta? Las patitas acumuladas dejarán de mostrarse.', async () => { await store.del('fidelidad', d.id); refresh(); }, 'Eliminar'),
  toggleFidelidad: async (d) => { const f = store.get('fidelidad', d.id); f.activo = !f.activo; await store.put('fidelidad', f); refresh(); },
  toggleRecord: async (d) => { const r = { ...(store.settings.recordatorios || {}) }; r[d.k] = !r[d.k]; await store.setSettings({ recordatorios: r }); refresh(); },
  aplicarVacuna: (d) => {
    const v = store.get('vacunas', d.id); const p = pac(v.pacienteId);
    openModal(() => `<h2>Vacuna aplicada</h2><p class="muted">${esc(p.mascota)} · ${esc(v.vacuna)}</p><form data-form="vacuna" data-id="${p.id}" data-close="1" class="stack"><input type="hidden" name="vacuna" value="${esc(v.vacuna)}"><div class="grid g2">${field('Aplicada', `<input class="input" type="date" name="fecha" value="${hoy()}" required>`)}${field('Próxima', `<input class="input" type="date" name="proxima" value="${addDays(hoy(), v.vacuna.toLowerCase().includes('despar') ? 90 : 365)}">`)}</div><input class="input" name="lote" placeholder="Lote (opcional)"><button class="btn" type="submit">Registrar</button></form>`);
  },

  nuevoEstetica: (d) => {
    const ss = store.all('servicios').filter((s) => s.rubro === 'Estética' && s.activo !== false);
    openModal(() => `<h2>Recibir mascota en estética</h2><form data-form="estetica" class="stack">${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(d.pac || '')}</select>`)}${field('Servicio', `<select class="input" name="servicioId" required>${ss.map((s) => `<option value="${s.id}">${esc(s.nombre)} · ${money(s.precio)}</option>`).join('')}</select>`)}${field('Notas (shampoo, corte, comportamiento)', '<input class="input" name="notas">')}<button class="btn" type="submit">Recibir</button></form>`);
  },
  avanzarEst: async (d) => { const t = store.get('estetica', d.id); t.etapa = Math.min(3, t.etapa + 1); await store.put('estetica', t); refresh(); if (t.etapa === 3) toast('¡Listo para recoger! Avisa al dueño por WhatsApp.'); },
  regresarEst: async (d) => { const t = store.get('estetica', d.id); t.etapa = Math.max(0, t.etapa - 1); await store.put('estetica', t); refresh(); },
  entregarEst: async (d) => { const t = store.get('estetica', d.id); t.entregado = true; await store.put('estetica', t); toast('Entregado. ¡Hasta la próxima bañadita!'); refresh(); },
  cobrarEst: (d) => {
    const t = store.get('estetica', d.id); const s = store.get('servicios', t.servicioId);
    if (!ui.cart.find((l) => l.esteticaId === t.id)) ui.cart.push({ tipo: 'servicio', refId: t.servicioId, nombre: (s ? s.nombre : 'Estética') + ' · ' + (pac(t.pacienteId) || {}).mascota, precio: t.precio, q: 1, desc: 0, rubro: 'Estética', esteticaId: t.id });
    ui.ventaCliente = t.pacienteId; ui.ventaTab = 'vender';
    actions.go({ id: 'venta' }); toast('Servicio agregado a la canasta.');
  },

  internar: (d) => {
    const libres = store.all('jaulas').filter((j) => !internadosActivos().some((i) => i.jaulaId === j.id));
    if (!libres.length) return toast('No hay jaulas libres.');
    openModal(() => `<h2>Internar paciente</h2><form data-form="internar" class="stack">${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(d.pac || '')}</select>`)}${field('Jaula', `<select class="input" name="jaulaId">${libres.map((j) => `<option value="${j.id}" ${j.id === d.jaula ? 'selected' : ''}>${esc(j.nombre)}</option>`).join('')}</select>`)}${field('Motivo / diagnóstico', '<input class="input" name="motivo" required>')}${field('Fecha de ingreso', `<input class="input" type="date" name="ingreso" value="${hoy()}">`)}<button class="btn warm" type="submit">Internar</button></form>`);
  },
  verInternado: (d) => modalInternado(d.id),
  aplicarTrat: async (d) => {
    const i = store.get('internados', d.id);
    const k = i.aplicaciones.findIndex((a) => a.tratId === d.t && a.fecha === hoy());
    if (k >= 0) i.aplicaciones.splice(k, 1); else i.aplicaciones.push({ tratId: d.t, fecha: hoy(), hora: ahoraHora(), usuarioId: ui.user.id });
    await store.put('internados', i); refresh();
  },
  borrarTrat: (d) => { const i = store.get('internados', d.id); const t = i.tratamientos.find((x) => x.id === d.t); confirmar(`¿Quitar “${t ? t.hora + ' · ' + t.descripcion : 'tratamiento'}” de la hoja de tratamiento?`, async () => { i.tratamientos = i.tratamientos.filter((x) => x.id !== d.t); await store.put('internados', i); refresh(); modalInternado(i.id); }, 'Quitar'); },
  darAlta: (d) => {
    const i = store.get('internados', d.id); const dias = Math.max(1, diffDays(hoy(), i.ingreso) + 1);
    openModal(() => `<h2>Dar de alta</h2><p class="muted">${esc((pac(i.pacienteId) || {}).mascota || '')} estuvo ${dias} día(s) internado.</p><form data-form="alta" data-id="${i.id}" class="stack">${canAccess('venta') ? `<label class="check"><input type="checkbox" name="cargo" checked><span>Agregar ${dias} día(s) de hospitalización a la canasta de Venta</span></label>` : '<p class="hint">Caja cobrará la hospitalización.</p>'}${field('Nota de alta', '<textarea class="input" name="nota" rows="2" placeholder="Indicaciones para casa"></textarea>')}<button class="btn warm" type="submit">Confirmar alta</button></form>`);
  },
  nuevaJaula: async () => { const n = store.all('jaulas').length + 1; await store.put('jaulas', { id: uid(), nombre: 'Jaula ' + n }); refresh(); },

  adminTab: (d) => { ui.adminTab = d.id; refresh(); },
  nuevoGasto: () => openModal(() => `<h2>Registrar gasto</h2><form data-form="gasto" class="stack">${field('Concepto', '<input class="input" name="concepto" required placeholder="Ej. Compra de vacunas">')}<div class="grid g2">${field('Categoría', `<select class="input" name="categoria">${['Proveedores', 'Renta', 'Servicios (luz, agua, internet)', 'Nómina', 'Mantenimiento', 'Impuestos', 'Publicidad', 'Otros'].map((c) => `<option>${c}</option>`).join('')}</select>`)}${field('Monto', '<input class="input" type="number" step="0.01" min="0.01" name="monto" required>')}</div>${field('Fecha', `<input class="input" type="date" name="fecha" value="${hoy()}" required>`)}<button class="btn" type="submit">Guardar gasto</button></form>`),
  borrarGasto: (d) => confirmar('¿Borrar este gasto?', async () => { await store.del('gastos', d.id); refresh(); }, 'Borrar'),
  verTicket: (d) => { const v = store.get('ventas', d.id); openModal(() => `${ticketHTML(v)}<div class="row end"><button class="btn" data-action="imprimirTicket" data-id="${v.id}">${icon.print} Imprimir</button></div>`); },
  imprimirTicket: (d) => imprimir(ticketHTML(store.get('ventas', d.id), true)),
  exportar: () => openModal(() => `<h2>Exportar para el contador</h2><p class="muted">${fmtMes(ui.mes)}: resumen, ingresos a detalle (por ticket, rubro y forma de pago) y egresos.</p><div class="stack sm"><button class="opt" data-action="doExport" data-f="xls"><strong>Excel</strong><small>Archivo .xls con 3 hojas: Resumen, Ingresos detalle y Egresos</small></button><button class="opt" data-action="doExport" data-f="csv"><strong>CSV</strong><small>Movimientos en una sola tabla, para cualquier sistema contable</small></button></div><p class="hint">Si emites facturas (CFDI), tu contador las cruza con este reporte.</p>`),
  doExport: (d) => { const n = exportarContador(d.f); closeModal(); toast('Listo: ' + n); },
  exportRecetas: () => { const filas = [['Folio', 'Fecha', 'Grupo', 'Paciente', 'Propietario', 'Medicamento', 'Presentación', 'Cantidad', 'Indicaciones', 'MVZ', 'Cédula']].concat(store.all('recetas').slice().sort((a, b) => a.folio - b.folio).map((r) => { const p = pac(r.pacienteId) || {}; const u = userBy(r.usuarioId) || {}; return [r.folio, r.fecha, r.grupo, p.mascota, p.dueno, r.medicamento, r.presentacion, r.cantidad, r.indicaciones, u.nombre, u.cedula]; })); download('libro_recetas.csv', '﻿' + filas.map((f) => f.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8'); },
  reimprimir: (d) => imprimir(recetaHTML(store.get('recetas', d.id))),
  editarUsuario: (d) => {
    const u = d.id ? store.get('users', d.id) : { nombre: '', rol: 'vet', cedula: '', activo: true, adminAccess: false };
    const owner = u.rol === 'admin';
    openModal(() => `<h2>${d.id ? 'Editar usuario' : 'Nuevo usuario'}</h2><form data-form="usuario" data-id="${d.id || ''}" class="stack">${field('Nombre', `<input class="input" name="nombre" required value="${esc(u.nombre)}">`)}
      ${owner ? '<p class="hint">Rol: Dueño (administrador siempre).</p>' : field('Rol', `<select class="input" name="rol"><option value="vet" ${u.rol === 'vet' ? 'selected' : ''}>Veterinario(a)</option><option value="cajero" ${u.rol === 'cajero' ? 'selected' : ''}>Caja y recepción</option></select>`)}
      ${field('Cédula profesional (veterinarios)', `<input class="input" name="cedula" value="${esc(u.cedula)}">`)}
      ${field(d.id ? 'PIN nuevo (déjalo vacío para no cambiarlo)' : 'PIN (4 a 6 números)', `<input class="input" type="password" inputmode="numeric" name="pin" pattern="[0-9]{4,6}" ${d.id ? '' : 'required'} autocomplete="new-password">`)}
      ${!owner && esDueno() ? `<label class="check"><input type="checkbox" name="adminAccess" ${u.adminAccess ? 'checked' : ''}><span>Dar acceso a Administración (contabilidad, usuarios y ajustes)</span></label>` : ''}
      ${!owner ? `<label class="check"><input type="checkbox" name="activo" ${u.activo !== false ? 'checked' : ''}><span>Usuario activo</span></label>` : ''}
      <button class="btn" type="submit">Guardar</button></form>`);
  },
  toggleAdminAccess: async (d) => { if (!esDueno()) return; const u = store.get('users', d.id); u.adminAccess = !u.adminAccess; await store.put('users', u); toast(u.adminAccess ? `${u.nombre} ahora entra a Administración.` : `${u.nombre} ya no entra a Administración.`); refresh(); },
  setEdicion: async (d) => { if (!esDueno()) return; await store.setSettings({ edicion: d.k }); toast('Versión ' + EDICIONES[d.k].nombre + ' activada.'); render(); },
  respaldo: () => download(`respaldo_patitavet_${hoy()}.json`, store.exportar(), 'application/json'),
  borrarDemo: () => confirmar('Se borran pacientes, ventas, productos y usuarios de ejemplo. Solo queda tu usuario de Dueño. No se puede deshacer.', async () => { await store.borrarEjemplos({ ...ui.user }); await store.setSettings({ demo: false, clinica: store.settings.clinica === 'Veterinaria Demo' ? 'Mi Veterinaria' : store.settings.clinica }); ui.cart = []; toast('Listo. ¡A llenar tu manada!'); render(); }, 'Borrar todo')
};

function sincronizarPrecios(p) { ui.cart.filter((l) => l.tipo === 'producto' && l.refId === p.id).forEach((l) => { l.precio = precioFinal(p); l.nombre = p.nombre; l.grupo = p.grupo; }); guardarCarrito(); }

async function finalizarVenta(folio) {
  const lineas = ui.cart.map((l) => ({ ...l }));
  for (const l of lineas) if (l.tipo === 'producto') { const p = store.get('productos', l.refId); if (!p || p.stock < l.q) return toast(`No hay suficiente ${l.nombre}.`); }
  const subtotal = lineas.reduce((a, l) => a + l.precio * l.q, 0);
  const total = lineas.reduce((a, l) => a + lineTotal(l), 0);
  const v = { id: uid(), fecha: hoy(), hora: ahoraHora(), usuarioId: ui.user.id, pacienteId: ui.ventaCliente || '', pago: ui.pago, items: lineas.map(({ tipo, refId, nombre, rubro, q, precio, desc, cat }) => ({ tipo, refId, nombre, rubro, q, precio, desc, cat: cat || '' })), subtotal, descuento: subtotal - total, total, folioReceta: folio || '', premios: [] };
  for (const l of lineas) {
    if (l.tipo === 'producto') { const p = store.get('productos', l.refId); p.stock -= l.q; await store.put('productos', p); }
    if (l.esteticaId) { const t = store.get('estetica', l.esteticaId); if (t) { t.cobrado = true; await store.put('estetica', t); } }
  }
  const p = v.pacienteId && pac(v.pacienteId);
  if (p) {
    p.sellos = p.sellos || {};
    store.all('fidelidad').filter((f) => f.activo).forEach((f) => {
      const n = lineas.filter((l) => f.aplicaA === 'Todo' || l.rubro === f.aplicaA || (l.tipo === 'producto' && (f.aplicaA === 'Productos' || l.cat === f.aplicaA))).reduce((a, l) => a + l.q, 0);
      if (n) { p.sellos[f.id] = (p.sellos[f.id] || 0) + n; if (p.sellos[f.id] >= f.sellos) v.premios.push(`¡${p.mascota} ya tiene premio en su tarjeta de ${f.nombre}: ${f.premio}! Canjéalo en su ficha.`); }
    });
    await store.put('pacientes', p);
  }
  await store.put('ventas', v);
  ui.cart = []; ui.ventaCliente = ''; guardarCarrito();
  ui.modal = null; $('#modal-root').innerHTML = '';
  refresh();
  openModal(() => `<h2>¡Venta registrada, cola feliz!</h2>${ticketHTML(v)}<div class="row end"><button class="btn ghost" data-action="closeModal">Nueva venta</button><button class="btn" data-action="imprimirTicket" data-id="${v.id}">${icon.print} Imprimir ticket</button></div>`);
}

// ───────── Formularios ─────────
const forms = {
  async paciente(f, form) {
    const id = form.dataset.id;
    const p = id ? pac(id) : { id: uid(), sellos: {}, creado: hoy() };
    Object.assign(p, { mascota: f.mascota.trim(), especie: f.especie, raza: f.raza.trim(), sexo: f.sexo, edad: f.edad.trim(), peso: f.peso.trim(), alergias: f.alergias.trim(), dueno: f.dueno.trim(), telefono: f.telefono.replace(/[^\d+]/g, ''), correo: f.correo.trim(), notas: f.notas.trim(), promos: !!f.promos });
    await store.put('pacientes', p);
    toast(id ? 'Datos actualizados.' : '¡Paciente registrado! Bienvenido a la manada.');
    closeModal(); refresh(); modalPaciente(p.id);
  },
  async nota(f, form) { await store.put('historial', { id: uid(), pacienteId: form.dataset.id, fecha: f.fecha || hoy(), tipo: f.tipo, nota: f.nota.trim(), usuarioId: ui.user.id }); toast('Agregado al historial.'); refreshModal(); },
  async vacuna(f, form) {
    await store.put('vacunas', { id: uid(), pacienteId: form.dataset.id, vacuna: f.vacuna.trim(), fecha: f.fecha, proxima: f.proxima || '', lote: (f.lote || '').trim() });
    await store.put('historial', { id: uid(), pacienteId: form.dataset.id, fecha: f.fecha, tipo: 'Vacuna', nota: `${f.vacuna}${f.lote ? ' · lote ' + f.lote : ''}${f.proxima ? ' · próxima ' + fmtFecha(f.proxima) : ''}`, usuarioId: ui.user.id });
    toast('Vacuna registrada.');
    if (form.dataset.close) { closeModal(); refresh(); } else { refreshModal(); refresh(); }
  },
  async cita(f, form) {
    const id = form.dataset.id;
    const c = id ? store.get('citas', id) : { id: uid(), estado: 'Pendiente' };
    Object.assign(c, { pacienteId: f.pacienteId, fecha: f.fecha, hora: f.hora, tipo: f.tipo, motivo: f.motivo.trim() });
    await store.put('citas', c);
    ui.agendaFecha = c.fecha; closeModal();
    if (ui.screen !== 'agenda' && canAccess('agenda')) actions.go({ id: 'agenda' }); else refresh();
    toast('Cita agendada. ¡Sin perder la huella!');
  },
  async receta(f) {
    const folio = store.settings.folioReceta || 1;
    const r = { id: uid(), folio, fecha: hoy(), pacienteId: f.pacienteId, usuarioId: ui.user.id, grupo: f.grupo, medicamento: f.medicamento.trim(), presentacion: f.presentacion.trim(), cantidad: f.cantidad.trim(), duracion: f.duracion.trim(), indicaciones: f.indicaciones.trim() };
    await store.put('recetas', r);
    await store.setSettings({ folioReceta: folio + 1 });
    await store.put('historial', { id: uid(), pacienteId: f.pacienteId, fecha: hoy(), tipo: 'Receta', nota: `Folio ${folio} · ${r.medicamento} · ${r.cantidad} · ${r.indicaciones}`, usuarioId: ui.user.id });
    ui.recetaPac = '';
    toast(`Receta folio ${folio} guardada.`);
    refresh(); imprimir(recetaHTML(r));
  },
  async msgVacuna(f) { await store.setSettings({ msgVacuna: f.msg }); toast('Mensaje guardado.'); },
  async campana(f) { await store.setSettings({ campana: f.msg }); toast('Campaña guardada.'); refresh(); },
  async folioVenta(f) { await finalizarVenta(f.folio.trim()); },
  async entrada(f, form) {
    const p = store.get('productos', form.dataset.id); const q = Number(f.q);
    p.stock += q; await store.put('productos', p);
    if (Number(f.costo) > 0) await store.put('gastos', { id: uid(), fecha: hoy(), concepto: `Compra: ${q} × ${p.nombre}`, categoria: 'Proveedores', monto: Number(f.costo), usuarioId: ui.user.id });
    toast(`Ahora hay ${p.stock} de ${p.nombre}.`); closeModal(); refresh();
  },
  async producto(f, form) {
    const id = form.dataset.id;
    const p = id ? store.get('productos', id) : { id: uid() };
    Object.assign(p, { nombre: f.nombre.trim(), cat: f.cat, grupo: f.grupo, precio: Number(f.precio), costo: Number(f.costo || 0), stock: Number(f.stock), minimo: Number(f.minimo || 0), desc: Math.min(90, Number(f.desc || 0)), activo: !!f.activo });
    await store.put('productos', p); sincronizarPrecios(p); toast('Producto guardado.'); closeModal(); refresh();
  },
  async servicio(f, form) {
    const id = form.dataset.id;
    const s = id ? store.get('servicios', id) : { id: uid() };
    Object.assign(s, { nombre: f.nombre.trim(), precio: Number(f.precio), rubro: f.rubro, activo: !!f.activo });
    await store.put('servicios', s); toast('Servicio guardado.'); closeModal(); refresh();
  },
  async fidelidad(f, form) {
    const id = form.dataset.id;
    const x = id ? store.get('fidelidad', id) : { id: uid(), activo: true };
    Object.assign(x, { nombre: f.nombre.trim(), aplicaA: f.aplicaA, sellos: Number(f.sellos), premio: f.premio.trim() });
    await store.put('fidelidad', x); toast('Tarjeta guardada.'); closeModal(); refresh();
  },
  async estetica(f) {
    const s = store.get('servicios', f.servicioId);
    await store.put('estetica', { id: uid(), pacienteId: f.pacienteId, servicioId: f.servicioId, precio: s.precio, etapa: 0, fecha: hoy(), notas: f.notas.trim(), cobrado: false, entregado: false });
    closeModal(); if (ui.screen !== 'estetica') actions.go({ id: 'estetica' }); else refresh();
    toast('¡Recibido! A la bañera.');
  },
  async internar(f) {
    await store.put('internados', { id: uid(), pacienteId: f.pacienteId, jaulaId: f.jaulaId, motivo: f.motivo.trim(), ingreso: f.ingreso || hoy(), alta: '', tratamientos: [], aplicaciones: [], signos: [] });
    await store.put('historial', { id: uid(), pacienteId: f.pacienteId, fecha: f.ingreso || hoy(), tipo: 'Hospitalización', nota: 'Ingreso: ' + f.motivo.trim(), usuarioId: ui.user.id });
    closeModal(); if (ui.screen !== 'hospital') actions.go({ id: 'hospital' }); else refresh();
    toast('Paciente internado. Agrega su hoja de tratamiento.');
  },
  async trat(f, form) { const i = store.get('internados', form.dataset.id); i.tratamientos.push({ id: uid(), hora: f.hora, descripcion: f.descripcion.trim() }); await store.put('internados', i); refresh(); },
  async signos(f, form) { const i = store.get('internados', form.dataset.id); i.signos.push({ fecha: hoy(), hora: ahoraHora(), temp: f.temp, fc: f.fc, fr: f.fr, nota: f.nota.trim() }); await store.put('internados', i); toast('Signos registrados.'); refresh(); },
  async alta(f, form) {
    const i = store.get('internados', form.dataset.id);
    const dias = Math.max(1, diffDays(hoy(), i.ingreso) + 1);
    i.alta = hoy(); await store.put('internados', i);
    await store.put('historial', { id: uid(), pacienteId: i.pacienteId, fecha: hoy(), tipo: 'Alta', nota: `Alta tras ${dias} día(s). ${f.nota || ''}`, usuarioId: ui.user.id });
    closeModal();
    if (f.cargo) {
      const s = store.all('servicios').find((x) => x.rubro === 'Hospital') || { id: 's-hosp-dia', nombre: 'Hospitalización por día', precio: 600 };
      ui.cart.push({ tipo: 'servicio', refId: s.id, nombre: s.nombre, precio: s.precio, q: dias, desc: 0, rubro: 'Hospital' });
      ui.ventaCliente = i.pacienteId;
      toast('Alta registrada. Cargo agregado a la canasta.');
      if (canAccess('venta')) { ui.ventaTab = 'vender'; actions.go({ id: 'venta' }); return; }
    } else toast('¡A casa, colita feliz!');
    refresh();
  },
  async gasto(f) { await store.put('gastos', { id: uid(), fecha: f.fecha, concepto: f.concepto.trim(), categoria: f.categoria, monto: Number(f.monto), usuarioId: ui.user.id }); ui.mes = f.fecha.slice(0, 7); closeModal(); toast('Gasto registrado.'); refresh(); },
  async usuario(f, form) {
    const id = form.dataset.id;
    const u = id ? store.get('users', id) : { id: uid(), activo: true, adminAccess: false };
    u.nombre = f.nombre.trim();
    if (u.rol !== 'admin') { u.rol = f.rol || u.rol || 'vet'; u.activo = !!f.activo; if (esDueno()) u.adminAccess = !!f.adminAccess; }
    u.cedula = (f.cedula || '').trim();
    if (f.pin) { if (!/^\d{4,6}$/.test(f.pin)) return toast('El PIN debe tener de 4 a 6 números.'); u.pinHash = await pinHash(u.id, f.pin); u.cambiarPin = false; }
    await store.put('users', u);
    if (ui.user.id === u.id) ui.user = u;
    toast('Usuario guardado.'); closeModal(); render();
  },
  async clinica(f) { await store.setSettings({ clinica: f.clinica.trim(), telefono: f.telefono.trim(), direccion: f.direccion.trim(), msgCita: f.msgCita, msgListo: f.msgListo }); toast('Ajustes guardados.'); render(); },
  async pin(f) {
    if (f.actual !== undefined && !(await pinCorrecto(ui.user, f.actual))) return toast('El PIN actual no coincide.');
    if (f.nuevo !== f.conf) return toast('Los PIN no coinciden.');
    if (['1234', '1111', '2222', '0000'].includes(f.nuevo)) return toast('Elige un PIN menos obvio.');
    const u = store.get('users', ui.user.id); u.pinHash = await pinHash(u.id, f.nuevo); u.cambiarPin = false; await store.put('users', u); ui.user = u;
    if (ui.modal) ui.modal.locked = false; closeModal(); toast('PIN actualizado.');
  }
};

// ───────── Cambios en inputs ─────────
const changes = {
  ventaCliente: (el) => { ui.ventaCliente = el.value; },
  agendaFecha: (el) => { if (el.value) { ui.agendaFecha = el.value; refresh(); } },
  mes: (el) => { if (el.value) { ui.mes = el.value; refresh(); } },
  descLinea: (el) => { const l = ui.cart[Number(el.dataset.i)]; if (l) { l.desc = Math.max(0, Math.min(100, Number(el.value) || 0)); refreshPart('cart'); } },
  descProd: async (el) => { const p = store.get('productos', el.dataset.id); p.desc = Math.max(0, Math.min(90, Number(el.value) || 0)); await store.put('productos', p); sincronizarPrecios(p); refresh(); },
  restaurar: (el) => {
    const file = el.files[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => confirmar('Se reemplazarán TODOS los datos actuales por los del respaldo.', async () => { try { await store.importar(rd.result); toast('Respaldo restaurado.'); logout(); } catch (e) { toast(e.message, 'err'); } }, 'Restaurar');
    rd.readAsText(file);
    el.value = '';
  }
};

// ───────── Eventos ─────────
function bindEvents() {
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    e.preventDefault();
    try { await fn(el.dataset, el, e); } catch (err) { console.error(err); toast(err.message || 'Algo salió mal.', 'err'); }
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const fn = forms[form.dataset.form];
    if (!fn) return;
    const data = Object.fromEntries(new FormData(form));
    const btn = form.querySelector('[type=submit]'); if (btn) btn.disabled = true;
    try { await fn(data, form); } catch (err) { console.error(err); toast(err.message || 'No se pudo guardar.', 'err'); }
    if (btn && btn.isConnected) btn.disabled = false;
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-filter]');
    if (!el) return;
    ui.filtros[el.dataset.filter] = el.value;
    refreshPart(el.dataset.filter);
  });
  document.addEventListener('change', async (e) => {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    try { await changes[el.dataset.change]?.(el); } catch (err) { toast(err.message, 'err'); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.modal) closeModal();
    if (!ui.user && ui.loginId && !e.target.closest('input')) {
      if (/^\d$/.test(e.key)) actions.pinKey({ k: e.key });
      else if (e.key === 'Backspace') actions.pinKey({ k: 'del' });
      else if (e.key === 'Enter') actions.pinKey({ k: 'ok' });
    }
  });
}

main();
