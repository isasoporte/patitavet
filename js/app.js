// PatitaVet · arranque, estructura de la pantalla, inicio de sesión y eventos.
import { $, esc, hoy, sha256, pinHash, initials, patita, icon, money } from './util.js';
import { crearStore } from './store.js';
import { CONFIG } from './config.js';
import { S, st, ui, hooks, EDICIONES, ROLES, SCREENS, ed, isAdmin, esDueno, canAccess, visibles, turnosHoy, cobrosPendientes, avatar, img, toast, closeModal, openModal, refreshModal, aplicarTema, interfazActual, estadoLicencia } from './core.js';
import { SCREEN_RENDER, PARTS } from './screens.js';
import { cajaAbierta, resumenCaja } from './caja.js';
import { actions, forms, changes, inputCobro, guardarCarrito, cambiarLinea } from './actions.js';
import { modalCambiarPin } from './modals.js';
import { partRecep, navPrincipal, revisarSala, iniciarTour, tourPendiente, aplicarFondo, migrar } from './extras.js';
import { pintarConsMas } from './actions.js';
PARTS.recep = partRecep;

export { EDICIONES };

async function main() {
  try { S.store = await crearStore(); }
  catch (e) { document.getElementById('app').innerHTML = `<div class="fatal">No se pudo iniciar: ${esc(e.message)}</div>`; return; }
  try { await migrar(); } catch (e) { console.error(e); }
  aplicarTema();
  for (const id of ['alert-root', 'tour-root']) if (!document.getElementById(id)) document.body.appendChild(Object.assign(document.createElement('div'), { id }));
  aplicarFondo().catch(() => {});
  try { ui.menuOpen = localStorage.getItem('patitavet:menu') !== '0'; } catch (e) { /* sin almacenamiento */ }
  if (window.matchMedia('(max-width: 760px)').matches && interfazActual() === 'lateral') ui.menuOpen = false;
  try { const c = JSON.parse(sessionStorage.getItem('patitavet:carrito') || 'null'); if (c && Array.isArray(c.cart)) { ui.cart = c.cart; ui.ventaCliente = c.cliente || ''; } } catch (e) { /* */ }
  const sid = sessionStorage.getItem('patitavet:sesion');
  const u = sid && st().get('users', sid);
  if (u && u.activo !== false) ui.user = u;
  bindEvents();
  observarImagenes();
  window.addEventListener('patitavet:remote', () => { aplicarTema(); aplicarFondo().catch(() => {}); if (ui.user) { const x = st().get('users', ui.user.id); if (x) ui.user = x; if (!ui.modal) refresh(); else refreshPart('cart'); revisarSala(); } });
  window.addEventListener('patitavet:offline', () => toast('Sin internet: se guardó en este equipo y se enviará al reconectar.'));
  setInterval(() => { if (ui.user && !ui.modal && ['consulta', 'inicio'].includes(ui.screen)) refresh(); }, 60000);
  setInterval(() => { if (ui.user) revisarSala(); }, 8000);
  render();
  if (ui.user) despuesDeEntrar();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Carga las fotos guardadas en cuanto aparecen en pantalla
function observarImagenes() {
  const cargar = (root) => root.querySelectorAll && root.querySelectorAll('img[data-img]:not([src])').forEach((im) => {
    st().imagen(im.dataset.img).then((src) => { if (src) im.src = src; else im.replaceWith(Object.assign(document.createElement('span'), { textContent: '' })); }).catch(() => {});
  });
  new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches && n.matches('img[data-img]:not([src])')) cargar(n.parentElement || n); else cargar(n); } }))).observe(document.body, { childList: true, subtree: true });
  cargar(document);
}

// ───────── Estructura principal ─────────
function render() {
  const app = $('#app');
  document.body.classList.remove('dimmed');
  if (!ui.user) { app.innerHTML = renderLogin(); return; }
  if (!canAccess(ui.screen)) ui.screen = 'inicio';
  const s = SCREENS.find((x) => x.id === ui.screen);
  const st0 = st().settings;
  const avisos = { consulta: turnosHoy().filter((t) => t.estado === 'espera').length, venta: cobrosPendientes().length };
  const nav = navPrincipal(); const masN = nav.resto.reduce((a, x) => a + (avisos[x.id] || 0), 0);
  app.innerHTML = `
  <div class="shell ${ui.menuOpen ? '' : 'collapsed'}">
    <nav class="sidebar" aria-label="Menú principal">
      <div class="side-top">
        <div class="brand">${st0.logo ? img(st0.logo, 'Logo') : patita('#FFFFFF', '#0F766E', 38)}<div><strong>${esc(CONFIG.APP_NOMBRE)}</strong><small>${esc(EDICIONES[ed()].nombre)}</small></div></div>
        <button class="icon-btn" data-action="toggleMenu" aria-label="${ui.menuOpen ? 'Ocultar menú' : 'Mostrar menú'}" aria-expanded="${ui.menuOpen}">${icon.menu}</button>
      </div>
      <div class="nav-list">
        ${nav.princ.map((x) => { const a = x.id === ui.screen; const n = avisos[x.id]; return `<button class="nav-item ${a ? 'active' : ''}" data-action="go" data-id="${x.id}" aria-label="${x.label}${n ? ` (${n})` : ''}" ${a ? 'aria-current="page"' : ''} title="${x.label}">${patita(a ? '#0F766E' : '#FFFFFF', a ? '#FFFFFF' : '#0F766E', 32)}<span class="label">${x.label}</span>${n ? `<span class="dot-n">${n}</span>` : ''}</button>`; }).join('')}
        ${nav.resto.length ? `<button class="nav-item nav-more" data-action="mas" aria-label="Más apartados (${nav.resto.length})" title="Más apartados"><span class="mas-ico" aria-hidden="true">•••</span><span class="label">Más</span>${masN ? `<span class="dot-n">${masN}</span>` : ''}</button>` : ''}
      </div>
      <button class="profile-btn" data-action="perfil" aria-label="Mi perfil">${avatar(initials(ui.user.nombre))}<span class="label"><strong>${esc(ui.user.nombre)}</strong><small>${esc(ROLES[ui.user.rol])}${isAdmin() && !esDueno() ? ' · Admin' : ''}</small></span></button>
    </nav>
    <div class="side-scrim" data-action="toggleMenu"></div>
    <main class="main" id="main">
      <div class="page">
        ${avisoPagoHTML()}
        <header class="top">
          <div><h1>${s.titulo}</h1><p class="muted">${esc(st0.clinica)} · ${esc(ui.user.nombre)} · <span class="cap">${new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}</span></p></div>
          <div class="top-actions">${!['inicio', 'pacientes', 'consulta'].includes(ui.screen) && canAccess('pacientes') && ui.user.rol !== 'estilista' ? `<button class="btn-hero sm" data-action="recepcion"><span class="ico">${icon.plus}</span>Recibir paciente</button>` : ''}${isAdmin() ? '<span class="badge warm">Acceso administrativo</span>' : ''}</div>
        </header>
        <section id="screen" class="zoom">${SCREEN_RENDER[ui.screen]()}</section>
      </div>
    </main>
  </div>`;
  if (interfazActual() !== 'lateral') document.querySelector('.nav-item.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (document.getElementById('fondo-prev')) aplicarFondo().catch(() => {});
}
function refresh() {
  const el = $('#screen');
  if (!el || !ui.user) return render();
  const main = $('#main'); const y = main ? main.scrollTop : 0;
  el.classList.remove('zoom');
  el.innerHTML = SCREEN_RENDER[ui.screen]();
  // contadores del menú
  const avisos = { consulta: turnosHoy().filter((t) => t.estado === 'espera').length, venta: cobrosPendientes().length };
  if (!document.querySelector(`.nav-item[data-id="${ui.screen}"]`)) return render();
  document.querySelectorAll('.nav-item:not(.nav-more)').forEach((b) => { const n = avisos[b.dataset.id]; let d = b.querySelector('.dot-n'); if (n) { if (!d) { d = document.createElement('span'); d.className = 'dot-n'; b.appendChild(d); } d.textContent = n; } else if (d) d.remove(); });
  if (main) main.scrollTop = y;
  if (document.getElementById('fondo-prev')) aplicarFondo().catch(() => {});
  if (ui.modal) refreshModal();
}
function refreshPart(key) {
  const el = document.getElementById('part-' + key);
  if (el && PARTS[key]) el.innerHTML = PARTS[key]();
  if (key === 'cart') guardarCarrito();
}
hooks.render = render; hooks.refresh = refresh; hooks.refreshPart = refreshPart;

// ───────── Inicio de sesión ─────────
function renderLogin() {
  const users = st().all('users').filter((u) => u.activo !== false);
  const sel = ui.loginId && st().get('users', ui.loginId);
  const dots = Array.from({ length: 6 }, (_, i) => `<span class="dot ${i < ui.pin.length ? 'on' : ''}"></span>`).join('');
  const s = st().settings;
  return `<div class="login">
    <div class="login-card zoom">
      <div class="login-head">${s.logo ? img(s.logo, 'Logo') : patita('#0F766E', '#FFFFFF', 64)}<div><h1>${esc(CONFIG.APP_NOMBRE)}</h1><p class="muted">${esc(s.clinica)}</p></div></div>
      ${!sel ? `<h2>¿Quién está atendiendo hoy?</h2>
        <div class="user-grid">${users.map((u) => `<button class="user-tile lift" data-action="loginPick" data-id="${u.id}">${avatar(initials(u.nombre), 'lg')}<strong>${esc(u.nombre)}</strong><small>${esc(ROLES[u.rol])}</small></button>`).join('')}</div>
        ${s.demo ? '<p class="hint">Demo · PIN: Dueño 1234 · Dra. Ana 1111 · Carla 2222</p>' : ''}`
      : `<button class="link" data-action="loginBack">← Cambiar de usuario</button>
        <div class="pin-who">${avatar(initials(sel.nombre), 'lg')}<div><strong>${esc(sel.nombre)}</strong><small>${esc(ROLES[sel.rol])}</small></div></div>
        <p class="muted">Escribe tu PIN para entrar</p>
        <div class="dots" aria-live="polite" aria-label="${ui.pin.length} dígitos">${dots}</div>
        <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-action="pinKey" data-k="${n}">${n}</button>`).join('')}<button data-action="pinKey" data-k="del" aria-label="Borrar">⌫</button><button data-action="pinKey" data-k="0">0</button><button class="ok" data-action="pinKey" data-k="ok">Entrar</button></div>`}
    </div></div>`;
}
export async function pinCorrecto(u, pin) {
  if (u.pinHash === await pinHash(u.id, pin)) return true;
  if (u.pinHash === await sha256(pin)) { u.pinHash = await pinHash(u.id, pin); await st().put('users', u); return true; }
  return false;
}
const leerBloqueo = (id) => { try { return JSON.parse(localStorage.getItem('patitavet:bloqueo:' + id) || '{}'); } catch (e) { return {}; } };
const guardarBloqueo = (id, v) => { try { localStorage.setItem('patitavet:bloqueo:' + id, JSON.stringify(v)); } catch (e) { /* */ } };
async function intentarLogin() {
  const u = st().get('users', ui.loginId);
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
  if (u.cambiarPin) modalCambiarPin(true); else despuesDeEntrar();
}
export function despuesDeEntrar() { aplicarFondo().catch(() => {}); if (tourPendiente()) setTimeout(() => { if (ui.user && !ui.modal) iniciarTour(); }, 400); else setTimeout(revisarSala, 300); }
export function logout() { document.getElementById('alert-root').innerHTML = ''; document.getElementById('tour-root').innerHTML = ''; ui.tour = null; document.body.classList.remove('avisando'); ui.user = null; ui.cart = []; ui.ventaCliente = ''; guardarCarrito(); sessionStorage.removeItem('patitavet:sesion'); if (ui.modal) ui.modal.locked = false; closeModal(); render(); }

Object.assign(actions, {
  loginPick: (d) => { ui.loginId = d.id; ui.pin = ''; render(); },
  loginBack: () => { ui.loginId = null; ui.pin = ''; render(); },
  pinKey: (d) => { if (d.k === 'del') ui.pin = ui.pin.slice(0, -1); else if (d.k === 'ok') { if (ui.pin.length >= 4) return intentarLogin(); return toast('El PIN tiene de 4 a 6 números.'); } else if (ui.pin.length < 6) ui.pin += d.k; render(); },
  logout: () => {
    const c = cajaAbierta();
    if (c && !ui.salirSinCorte && (c.usuarioId === ui.user.id || isAdmin())) {
      const r = resumenCaja(c); const quien = (st().get('users', c.usuarioId) || {}).nombre || '';
      return openModal(() => `<h2>¿Terminas tu turno?</h2><p class="muted">La caja sigue abierta${c.usuarioId !== ui.user.id ? ` (turno de ${esc(quien)})` : ''}: ${r.n} venta${r.n === 1 ? '' : 's'} y ${money(r.esperado)} en efectivo.</p>
        <div class="stack"><button class="btn big" data-action="cerrarCaja">Hacer corte y cerrar turno</button><button class="btn ghost" data-action="salirSinCorte">Solo cambiar de usuario (el turno sigue abierto)</button></div>`);
    }
    ui.salirSinCorte = false; logout();
  },
  salirSinCorte: () => { ui.salirSinCorte = true; closeModal(); actions.logout(); }
});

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
    const sn = e.target.closest('[data-solo-num]');
    if (sn) { const max = Number(sn.dataset.soloNum) || 10; const v = sn.value.replace(/\D/g, '').slice(0, max); if (v !== sn.value) sn.value = v; }
    if (e.target.matches('[data-cuadre]')) { const h = document.getElementById('cuadre'); if (h) { const d = Math.round((Number(e.target.value) - Number(e.target.dataset.cuadre)) * 100) / 100; h.textContent = e.target.value === '' ? '' : d === 0 ? '✅ La caja cuadra.' : d > 0 ? `Sobrante de $${d.toFixed(2)}` : `Faltante de $${(-d).toFixed(2)}`; h.className = 'hint ' + (d < 0 ? 'danger-t' : 'ok-t'); } return; }
    if (e.target.matches('[data-cons-q]')) { ui.cons.q = e.target.value; return pintarConsMas(); }
    if (e.target.matches('[data-fondo]')) { const el = e.target; const f = { ...st().settings.fondo, [el.dataset.fondo]: Number(el.value) }; const b = document.getElementById('fv-' + el.dataset.fondo); if (b) b.textContent = el.value + el.dataset.u; aplicarFondo(f); return; }
    const c = e.target.closest('[data-cobro]');
    if (c) return inputCobro(c);
    const el = e.target.closest('[data-filter]');
    if (!el) return;
    ui.filtros[el.dataset.filter] = el.value;
    refreshPart(el.dataset.filter);
  });
  document.addEventListener('change', async (e) => {
    if (e.target.matches('[data-linea-precio],[data-linea-kg]')) return cambiarLinea(e.target);
    if (e.target.matches('[data-horario]')) return changes.horario(e.target);
    if (e.target.matches('[data-cons-prox]')) return changes.consProx(e.target);
    if (e.target.matches('[data-cons-agendar]')) return changes.consAgendar(e.target);
    const el = e.target.closest('[data-change]');
    if (!el) return;
    try { await changes[el.dataset.change]?.(el); } catch (err) { toast(err.message, 'err'); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.tour) return actions.tourFin();
    if (e.key === 'Escape' && document.body.classList.contains('avisando')) return actions.avisoTodos();
    if (e.key === 'Escape' && ui.modal) closeModal();
    if (!ui.user && ui.loginId && !e.target.closest('input')) {
      if (/^\d$/.test(e.key)) actions.pinKey({ k: e.key });
      else if (e.key === 'Backspace') actions.pinKey({ k: 'del' });
      else if (e.key === 'Enter') actions.pinKey({ k: 'ok' });
    }
  });
}

main();

// Aviso de mensualidad para las administradoras (3 días antes y durante los días de gracia)
function avisoPagoHTML() {
  if (!isAdmin()) return '';
  const l = estadoLicencia(); if (!l) return '';
  try { if (localStorage.getItem('patitavet:avisoPago') === hoyISO() && l.dias >= 0) return ''; } catch (e) { /* */ }
  const f = (d) => new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
  const p = l.pago || {}; const monto = l.mensualidad ? `$${l.mensualidad.toLocaleString('es-MX')}` : '';
  const titulo = l.dias > 0 ? `Tu mensualidad de PatitaVet${monto ? ' (' + monto + ')' : ''} vence ${l.dias === 1 ? 'mañana' : 'en ' + l.dias + ' días'}, el ${f(l.vence)}.`
    : l.dias === 0 ? `Tu mensualidad de PatitaVet${monto ? ' (' + monto + ')' : ''} vence hoy.`
    : `Tu mensualidad venció el ${f(l.vence)}. ${l.diasCorte <= 0 ? 'Hoy es el último día de servicio' : `Tienes servicio hasta el ${f(l.corte)}`}; después se suspende.`;
  const datos = [p.clabe && `CLABE ${String(p.clabe).replace(/(\d{3})(\d{3})(\d{11})(\d)/, '$1 $2 $3 $4')}`, p.titular && `a nombre de ${p.titular}`, p.banco].filter(Boolean).join(' · ');
  const wa = p.whatsapp ? `https://wa.me/52${String(p.whatsapp).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Hola, envío el comprobante de la mensualidad de PatitaVet de ${l.nombre}.`)}` : '';
  return `<div class="aviso-pago ${l.dias < 0 ? 'vencido' : ''}" role="status"><div class="grow"><strong>${esc(titulo)}</strong>${datos ? `<small class="block">Paga por transferencia: ${esc(datos)}</small>` : ''}</div>
    <div class="row wrap">${p.clabe ? `<button class="btn sm ghost" data-action="copiarClabePago" data-v="${esc(p.clabe)}">Copiar CLABE</button>` : ''}${wa ? `<a class="btn sm wa" href="${wa}" target="_blank" rel="noopener">${icon.wa} Enviar comprobante</a>` : ''}${l.dias >= 0 ? '<button class="btn sm ghost" data-action="ocultarAvisoPago">Recordar mañana</button>' : ''}</div></div>`;
}
const hoyISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
