// Estado compartido, permisos, ayudantes de interfaz, modales, vista previa y temas.
import { $, esc, hoy, diffDays, patita, icon, mezclar, download, money } from './util.js';
import { SETTINGS_BASE } from './store.js';

export const S = { store: null };
export const st = () => S.store;

export const ui = {
  user: null, screen: 'inicio', menuOpen: true, modal: null,
  cart: [], ventaCliente: '', pago: 'Efectivo', ventaTab: 'vender', cat: 'Todo',
  filtros: { prod: '', pac: '', ventas: '' }, pacFiltro: 'todos', agendaFecha: hoy(), adminTab: 'conta', mes: hoy().slice(0, 7),
  ventasRango: 'hoy', ventasDesde: hoy(), ventasHasta: hoy(), ventasMetodo: 'Todos',
  loginId: null, pin: '', tmp: {}, cobro: null
};

// Las pantallas registran aquí sus funciones para evitar dependencias circulares.
export const hooks = { render() {}, refresh() {}, refreshPart() {} };

// ───────── Ediciones, roles y permisos ─────────
export const EDICIONES = {
  basica: { nombre: 'Básica', desc: 'Pacientes, consultas, agenda, venta, recetas, vacunas, promociones y contabilidad.' },
  estetica: { nombre: 'Estética y baño', desc: 'Todo lo de Básica más tablero de baños y estética.' },
  hospital: { nombre: 'Hospital', desc: 'Todo lo de Básica más hospitalización, jaulas, hojas de tratamiento e informes.' },
  plus: { nombre: 'Plus', desc: 'Todas las funciones.' }
};
export const ROLES = { admin: 'Dueño', vet: 'Veterinario(a)', cajero: 'Caja y recepción', estilista: 'Estilista (estética)' };
export const SCREENS = [
  { id: 'inicio', label: 'Inicio', titulo: 'Tu madriguera', roles: ['vet', 'cajero', 'estilista'] },
  { id: 'consulta', label: 'Consultas', titulo: 'Sala de espera y consultas', roles: ['vet', 'cajero'] },
  { id: 'venta', label: 'Venta', titulo: 'Punto de venta', roles: ['cajero'] },
  { id: 'pacientes', label: 'Pacientes', titulo: 'Tu manada', roles: ['vet', 'cajero', 'estilista'] },
  { id: 'agenda', label: 'Agenda', titulo: 'Agenda', roles: ['vet', 'cajero'] },
  { id: 'receta', label: 'Receta', titulo: 'Recetas', roles: ['vet'] },
  { id: 'vacunas', label: 'Vacunas', titulo: 'Vacunas y recordatorios', roles: ['vet', 'cajero'] },
  { id: 'estetica', label: 'Estética', titulo: 'Estética y baño', roles: ['vet', 'cajero', 'estilista'], ed: ['estetica', 'plus'] },
  { id: 'hospital', label: 'Hospital', titulo: 'Hospitalización', roles: ['vet'], ed: ['hospital', 'plus'] },
  { id: 'promos', label: 'Promociones', titulo: 'Promociones y fidelidad', roles: ['cajero'] },
  { id: 'ventas', label: 'Ventas', titulo: 'Ventas', roles: [], soloAdmin: true },
  { id: 'admin', label: 'Administración', titulo: 'Administración', roles: [], soloAdmin: true },
  { id: 'ajustes', label: 'Ajustes', titulo: 'Ajustes y ayuda', roles: ['vet', 'cajero', 'estilista'] }
];
export const ed = () => st().settings.edicion || 'plus';
export const hasEst = () => ['estetica', 'plus'].includes(ed());
export const hasHosp = () => ['hospital', 'plus'].includes(ed());
export const esDueno = (u = ui.user) => !!u && u.rol === 'admin';
export const isAdmin = (u = ui.user) => !!u && (u.rol === 'admin' || !!u.adminAccess);
export const esVet = (u = ui.user) => !!u && (u.rol === 'vet' || u.rol === 'admin');
export function canAccess(id, u = ui.user) {
  const s = SCREENS.find((x) => x.id === id);
  if (!s || !u) return false;
  if (s.ed && !s.ed.includes(ed())) return false;
  if (s.soloAdmin) return isAdmin(u);
  return u.rol === 'admin' || s.roles.includes(u.rol);
}
export const visibles = () => SCREENS.filter((s) => canAccess(s.id));

// ───────── Ayudantes de datos ─────────
export const pac = (id) => st().get('pacientes', id);
export const pacTxt = (p) => (p ? `${p.mascota} · ${p.dueno}` : 'Venta de mostrador');
export const userBy = (id) => st().get('users', id);
export const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? (k === 'mapa' || k === 'direccion' ? (st().settings[k] || '') : ''));
// Agrega la ubicación (dirección + enlace de Google Maps) al final de un mensaje de WhatsApp
export function conUbicacion(texto) {
  const s = st().settings; const t = String(texto || '');
  if (!s.mapa || s.mapaEnMensajes === false || t.includes(s.mapa)) return t;
  return `${t}\n\n📍 ${s.direccion ? s.direccion + '\n' : ''}Cómo llegar: ${s.mapa}`;
}
export const byHora = (a, b) => (a.hora || '').localeCompare(b.hora || '');
export const lineTotal = (l) => l.precio * l.q * (1 - (l.desc || 0) / 100);
export const precioFinal = (p) => p.precio * (1 - (p.desc || 0) / 100);
export const serviciosVisibles = () => st().all('servicios').filter((s) => s.activo !== false && (s.rubro !== 'Estética' || hasEst()) && (s.rubro !== 'Hospital' || hasHosp()));
export const CATS = ['Alimento', 'Higiene', 'Accesorios', 'Juguetes', 'Farmacia'];
export const ETAPAS = ['En baño', 'Listo para recoger'];
export const jaulaNombre = (id) => (st().get('jaulas', id) || {}).nombre || 'Sin jaula';
export const internadosActivos = () => st().all('internados').filter((i) => !i.alta);
export const turnosHoy = () => st().all('turnos').filter((t) => t.fecha === hoy() || t.estado !== 'terminado');
export const cobrosPendientes = () => st().all('cobros').filter((c) => c.estado === 'pendiente');
export const ventasValidas = () => st().all('ventas').filter((v) => !v.cancelada);

export const estadoVac = (d) => (d < 0 ? `Vencida hace ${-d} día${d === -1 ? '' : 's'}` : d === 0 ? 'Vence hoy' : d === 1 ? 'Vence mañana' : `En ${d} días`);
export function proximaDosis(i) {
  const hechas = new Set(i.aplicaciones.filter((a) => a.fecha === hoy()).map((a) => a.tratId));
  const t = i.tratamientos.slice().sort(byHora).find((x) => !hechas.has(x.id));
  return t ? `${t.hora} · ${t.descripcion}` : 'todo aplicado hoy';
}
export const minutosDesde = (iso) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));

// ───────── Plantillas comunes ─────────
const dataAttrs = (data) => Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
export const img = (id, alt = '', cls = '') => (!id ? '' : /^(https?:|\/)/.test(id) ? `<img src="${esc(id)}" alt="${esc(alt)}" class="${cls}" loading="lazy">` : `<img data-img="${esc(id)}" alt="${esc(alt)}" class="${cls}">`);
// Descuento por pago en efectivo (Ajustes › Clínica y cobros)
export const descEfectivo = () => Math.max(0, Math.min(50, Number(st().settings.descEfectivo) || 0));
export const totalCobro = (total, metodo) => (metodo === 'Efectivo' && descEfectivo() ? Math.round(total * (100 - descEfectivo())) / 100 : total);
// Rubros de servicios (categorías)
export const RUBROS_BASE = ['Consultas', 'Vacunas', 'Aplicaciones', 'Laboratorio e imagen', 'Cirugía', 'Procedimientos', 'Certificados', 'Estética', 'Hospital', 'Otros'];
export const rubros = () => [...new Set(RUBROS_BASE.concat(st().all('servicios').map((s) => s.rubro).filter(Boolean)))];
export const enHorario = (s, d = new Date()) => { if (!s.horaDesde || !s.horaHasta) return false; const h = d.toTimeString().slice(0, 5); return s.horaDesde <= s.horaHasta ? h >= s.horaDesde && h < s.horaHasta : h >= s.horaDesde || h < s.horaHasta; };
export const avatar = (txt, cls = '', fotoId = '') => `<span class="avatar ${cls}">${fotoId ? img(fotoId, '') : esc(txt)}</span>`;
export const avatarPac = (p, cls = 'lg teal') => avatar(p ? (p.mascota || '?')[0] : '?', cls, p && p.foto);
export const chip = (label, action, data, on) => `<button class="chip ${on ? 'on' : ''}" data-action="${action}" ${dataAttrs(data)} aria-pressed="${on}">${esc(label)}</button>`;
export const empty = (txt) => `<div class="empty">${patita('#CFE3DC', '#F2F8F5', 40)}<p>${esc(txt)}</p></div>`;
export const toggleBtn = (on, action, data, a = 'Activo', b = 'Apagado') => `<button class="toggle ${on ? 'on' : ''}" data-action="${action}" ${dataAttrs(data)} aria-pressed="${on}">${on ? a : b}</button>`;
export const pacOptions = (sel, vacio = 'Elige un paciente…') => `<option value="">${vacio}</option>` + st().all('pacientes').slice().sort((a, b) => a.mascota.localeCompare(b.mascota)).map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(pacTxt(p))}</option>`).join('');
// Un selector de foto no va dentro de <label>: si no, tocar cualquier parte del campo abre la cámara
export const field = (label, input, extra = '') => (/class="pick"/.test(input)
  ? `<div class="field ${extra}"><span>${label}</span>${input}</div>`
  : `<label class="field ${extra}"><span>${label}</span>${input}</label>`);
export const btnNuevoPaciente = (sm = '') => ui.user && ui.user.rol === 'estilista'
  ? `<button class="btn-hero ${sm}" data-action="recepNuevo"><span class="ico">${icon.plus}</span>Mascota nueva</button>`
  : `<button class="btn-hero ${sm}" data-action="recepcion"><span class="ico">${icon.plus}</span>Recibir paciente</button>`;
// WhatsApp: solo números y exactamente 10 dígitos
export const telInput = (name, value = '', req = false) => `<input class="input" name="${name}" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="10 dígitos, solo números" placeholder="10 dígitos" autocomplete="off" data-solo-num value="${esc(String(value || '').replace(/\D/g, '').slice(-10))}" ${req ? 'required' : ''}>`;
export const telValido = (t) => !t || /^\d{10}$/.test(t);
// Formas de pago
export const METODOS = ['Efectivo', 'Terminal', 'Transferencia'];
export const metodoNombre = (m) => ({ Terminal: 'Terminal bancaria', Tarjeta: 'Tarjeta' }[m] || m);
export const terminales = () => (st().settings.terminales && st().settings.terminales.length ? st().settings.terminales : [{ id: 't-1', nombre: 'Terminal bancaria', comision: 3.5 }]);
// Selector de imagen con vista previa. key: dónde se guarda temporalmente; actual: id ya guardado
export function pickImg(key, label, actual = '', multiple = false) {
  const tmp = ui.tmp[key];
  const prev = multiple
    ? `<div class="thumbs" id="prev-${key}">${(tmp || []).map((d) => `<img src="${d}" alt="">`).join('')}</div>`
    : `<span class="thumb" id="prev-${key}">${tmp ? `<img src="${tmp}" alt="">` : actual ? img(actual, '') : icon.camera}</span>`;
  return `<div class="pick">${multiple ? '' : prev}<label class="btn sm ghost file">${icon.camera} ${esc(label)}<input type="file" accept="image/*" ${multiple ? 'multiple' : ''} data-change="pickImg" data-key="${key}" ${multiple ? 'data-multi="1"' : ''} hidden></label>${actual && !multiple ? `<button type="button" class="link sm danger-t" data-action="quitarImgTmp" data-key="${key}">Quitar foto</button>` : ''}${multiple ? prev : ''}</div>`;
}

// ───────── Modal, avisos y confirmación ─────────
export function openModal(fn, cls = '') {
  ui.modal = { fn, cls };
  const root = $('#modal-root');
  root.innerHTML = `<div class="backdrop fade" data-action="closeModal"></div><div class="modal-wrap"><div class="modal zoom ${cls}" role="dialog" aria-modal="true"><button class="modal-x" data-action="closeModal" aria-label="Cerrar">${icon.close}</button><div id="modal-body">${fn()}</div></div></div>`;
  document.body.classList.add('dimmed');
  const f = root.querySelector('#modal-body input:not([type=hidden]):not([type=checkbox]):not([type=file]), #modal-body select, #modal-body textarea');
  if (f && !f.closest('[data-nofocus]')) setTimeout(() => f.focus(), 60);
}
export function refreshModal() { const b = $('#modal-body'); if (b && ui.modal) { const y = b.parentElement.scrollTop; b.innerHTML = ui.modal.fn(); b.parentElement.scrollTop = y; } }
export function closeModal() {
  if (ui.modal && ui.modal.locked) return;
  ui.modal = null; ui.tmp = {}; $('#modal-root').innerHTML = ''; document.body.classList.remove('dimmed');
}
let toastT;
export function toast(msg, tipo = '') {
  const r = $('#toast-root');
  r.innerHTML = `<div class="toast zoom ${tipo}" role="status">${patita('#FDBA74', '#1F2A2E', 24)}<span>${esc(msg)}</span></div>`;
  clearTimeout(toastT); toastT = setTimeout(() => { r.innerHTML = ''; }, 3400);
}
export function confirmar(texto, onOk, okTxt = 'Sí, continuar') {
  openModal(() => `<h2>¿Seguro?</h2><p>${esc(texto)}</p><div class="row end"><button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn danger" data-action="confirmOk">${esc(okTxt)}</button></div>`);
  ui.confirmFn = onOk;
}
export function verFoto(id) { openModal(() => img(id, 'Imagen ampliada', 'foto-grande'), 'wide'); }

// ───────── Vista previa, impresión y Word ─────────
export const PRINT_CSS = `
body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0;padding:18px;background:#fff}
.doc{font-size:13px;line-height:1.45}
.doc h1{font-size:20px;margin:0 0 2px}.doc h2{font-size:15px;margin:16px 0 6px;border-bottom:1.5px solid #000;padding-bottom:3px}
.doc table{width:100%;border-collapse:collapse;margin:6px 0}
.doc td,.doc th{border:1px solid #999;padding:5px 7px;text-align:left;vertical-align:top;font-size:12px}
.doc th{background:#EEEEEE}
.doc table.plano td{border:none;padding:2px 0}
.doc .r{text-align:right}.doc .c{text-align:center}.doc .muted{color:#555}.doc .logo{width:60px;height:60px;object-fit:cover;border-radius:8px}
.rx{border:1.5px solid #000;padding:16px;margin-bottom:18px}
.rx .cuerpo{min-height:170px;border-top:1px dashed #888;border-bottom:1px dashed #888;padding:8px 0;margin:10px 0}
.salto{page-break-after:always;height:0}
.ticket{width:72mm;font-size:12px;margin:0 auto}.ticket table{width:100%;border-collapse:collapse}.ticket td{padding:2px 0;vertical-align:top}.ticket .r{text-align:right}.ticket .c{text-align:center}.ticket hr{border:0;border-top:1px dashed #000;margin:6px 0}
@page{margin:12mm}
.rxv{position:relative;border:2px solid var(--rx);border-radius:14px;overflow:hidden;margin:0 0 6mm;font-size:12.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact;page-break-inside:avoid}
.rxv-marca{position:absolute;right:-30px;bottom:-30px;width:230px;height:230px;pointer-events:none}
.rxv-head{display:flex;align-items:center;gap:12px;background:var(--rx);color:#fff;padding:10px 14px}
.rxv-logo{width:62px;height:62px;flex:none;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}
.rxv-logo .logo{width:62px;height:62px;object-fit:cover;border-radius:50%}.rxv-pata{display:block;width:44px;height:44px;background:var(--rx);border-radius:50%;padding:6px}
.rxv-tit{flex:1}.rxv-clinica{font-size:21px;font-weight:800;letter-spacing:.3px}.rxv-mvz{font-size:14px;font-weight:700}.rxv-ced{font-size:11.5px;opacity:.92}
.rxv-folio{text-align:right;font-size:12px;line-height:1.5}
.rxv-datos{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 14px;padding:10px 14px 4px}
.rxv-campo{display:flex;gap:6px;align-items:baseline;border-bottom:1px solid #BBB;padding:3px 0;min-width:0}.rxv-campo span{color:#555;font-size:11px;white-space:nowrap}.rxv-campo b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rxv-cuerpo{position:relative;min-height:62mm;padding:8px 14px 8px 54px}
.rxv-rx{position:absolute;left:14px;top:6px;font:italic 800 26px Georgia,serif;color:var(--rx)}
.rxv-lineas i{display:block;border-bottom:1px solid #CCC;height:6.6mm}.rxv-med{font-size:14px}
.rxv-pie{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;padding:6px 14px 10px;border-top:3px solid var(--rx)}
.rxv-firma{text-align:center;font-size:11px;color:#333;padding-top:16px}.rxv-info{text-align:right;font-size:10.5px;color:#444}
.recetario .rxv{height:126mm;box-sizing:border-box}.recetario .rxv-cuerpo{min-height:46mm}.corte{text-align:center;color:#999;font-size:10px;margin:0 0 6mm;letter-spacing:1px}
@media print{body{padding:0}}`;
export const docCompleto = (html, titulo) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${PRINT_CSS}</style></head><body>${html}</body></html>`;
export function descargarWord(html, nombre) {
  const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(nombre)}</title><style>${PRINT_CSS}</style></head><body>${html}</body></html>`;
  download(nombre.replace(/[^\wÁÉÍÓÚáéíóúÑñ.-]+/g, '_') + '.doc', '﻿' + doc, 'application/msword');
}
// Las imágenes guardadas se convierten a datos incrustados para que salgan al imprimir o en Word.
export async function incrustarImagenes(html) {
  const ids = [...new Set([...html.matchAll(/data-img="([^"]+)"/g)].map((m) => m[1]))];
  for (const id of ids) {
    let src = await st().imagen(id).catch(() => null);
    if (src && !src.startsWith('data:')) {
      try { const b = await (await fetch(src)).blob(); src = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); } catch (e) { src = ''; }
    }
    html = html.split(`data-img="${id}"`).join(src ? `src="${src}"` : '');
  }
  return html;
}
// Muestra el documento en una hoja dentro de la app, con botones para imprimir, Word y WhatsApp.
export async function vistaPrevia(html, { titulo = 'Documento', archivo = 'documento', ticket = false, wa = '' } = {}) {
  const lista = await incrustarImagenes(html);
  ui.preview = { html: lista, titulo, archivo };
  openModal(() => `<div class="card-h"><h2>${esc(titulo)}</h2></div>
    <div class="paper-wrap"><iframe class="paper ${ticket ? 'ticket' : ''}" id="paper" title="Vista previa: ${esc(titulo)}"></iframe></div>
    <div class="row end">${wa ? `<a class="btn wa" href="${wa}" target="_blank" rel="noopener">${icon.wa} WhatsApp</a>` : ''}<button class="btn ghost" data-action="previewWord">${icon.word} Descargar Word</button><button class="btn" data-action="previewPrint">${icon.print} Imprimir</button></div>
    <p class="hint">En la ventana de impresión también puedes elegir “Guardar como PDF”.</p>`, 'wide');
  const fr = $('#paper');
  fr.addEventListener('load', () => { try { fr.style.height = Math.max(320, fr.contentDocument.documentElement.scrollHeight + 10) + 'px'; } catch (e) { /* */ } });
  fr.srcdoc = docCompleto(lista, titulo);
}
export function imprimirPreview() {
  const fr = $('#paper');
  if (fr && fr.contentWindow) { fr.contentWindow.focus(); fr.contentWindow.print(); }
}

// ───────── Temas ─────────
export const PALETAS = [['Verde azulado', '#0F766E'], ['Azul', '#1D4ED8'], ['Índigo', '#4338CA'], ['Morado', '#7E22CE'], ['Rosa', '#BE185D'], ['Rojo', '#B91C1C'], ['Naranja', '#C2410C'], ['Verde', '#15803D'], ['Grafito', '#334155']];
// Temas completos (color principal + color de acento + letra), p. ej. los colores del logo de la clínica
export const TEMAS_MARCA = [
  { id: 'patitavet', nombre: 'PatitaVet', colores: ['#0F766E', '#C2410C'], tema: { color: '#0F766E', acento: '', fuente: 'Nunito' } },
  { id: 'venus-rosa', nombre: 'Venus rosa', colores: ['#1B3050', '#B0645F', '#C9A27A'], tema: { color: '#1B3050', acento: '#B0645F', fuente: 'Montserrat' } },
  { id: 'venus-dorado', nombre: 'Venus dorado', colores: ['#1B3050', '#93703F', '#E3ADA5'], tema: { color: '#1B3050', acento: '#93703F', fuente: 'Montserrat' } },
  { id: 'santa-fe', nombre: 'Santa Fe', colores: ['#1A1F5C', '#D32F2F', '#7EC0E4'], tema: { color: '#1A1F5C', acento: '#D32F2F', fuente: 'Montserrat' } }
];
export const FUENTES = { Nunito: '400;600;700;800;900', Poppins: '400;600;700;800;900', Quicksand: '400;600;700', Inter: '400;600;700;800;900', Montserrat: '400;600;700;800;900', Fredoka: '400;600;700' };
export const TAMANOS = { chico: ['Chico', 0.9], normal: ['Normal', 1], grande: ['Grande', 1.12], enorme: ['Muy grande', 1.25] };
export const INTERFACES = {
  lateral: ['Menú lateral', 'Clásica de escritorio: patitas a la izquierda, se encoge a solo íconos.'],
  superior: ['Menú superior', 'Barra arriba como página web: deja todo el ancho para trabajar.'],
  inferior: ['Estilo app', 'Patitas abajo como app de celular: ideal para tablet y teléfono.']
};
export const tema = () => ({ ...SETTINGS_BASE.tema, ...(st().settings.tema || {}) });
const fuentesCargadas = new Set(['Nunito']);
export function aplicarTema(t = tema()) {
  const r = document.documentElement.style;
  const oscuro = t.modo === 'oscuro';
  document.documentElement.dataset.modo = oscuro ? 'oscuro' : 'claro';
  const c = /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#0F766E';
  const base = oscuro ? '#17211E' : '#FFFFFF';
  r.setProperty('--teal', oscuro ? mezclar(c, '#FFFFFF', 0.15) : c);
  r.setProperty('--teal-d', oscuro ? mezclar(c, '#FFFFFF', 0.35) : mezclar(c, '#000000', 0.2));
  r.setProperty('--teal-l', mezclar(c, base, oscuro ? 0.78 : 0.9));
  r.setProperty('--teal-xl', mezclar(c, base, oscuro ? 0.6 : 0.8));
  if (!oscuro) r.setProperty('--bg', mezclar(c, '#FFFFFF', 0.95)); else r.removeProperty('--bg');
  const a = /^#[0-9a-f]{6}$/i.test(t.acento || '') ? t.acento : '';
  const W = ['--warm', '--warm-d', '--warm-l', '--warm-xl', '--warm-t'];
  if (a) {
    r.setProperty('--warm', oscuro ? mezclar(a, '#FFFFFF', 0.2) : a);
    r.setProperty('--warm-d', oscuro ? mezclar(a, '#FFFFFF', 0.4) : mezclar(a, '#000000', 0.2));
    r.setProperty('--warm-l', mezclar(a, base, oscuro ? 0.82 : 0.92));
    r.setProperty('--warm-xl', mezclar(a, base, oscuro ? 0.7 : 0.82));
    r.setProperty('--warm-t', oscuro ? mezclar(a, '#FFFFFF', 0.5) : mezclar(a, '#000000', 0.35));
  } else W.forEach((k) => r.removeProperty(k));
  r.setProperty('--font', `"${t.fuente}"`);
  r.setProperty('--z', String((TAMANOS[t.tamano] || TAMANOS.normal)[1]));
  document.body.classList.remove('ui-lateral', 'ui-superior', 'ui-inferior');
  document.body.classList.add('ui-' + (INTERFACES[t.interfaz] ? t.interfaz : 'lateral'));
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', c);
  if (t.fuente && !fuentesCargadas.has(t.fuente) && FUENTES[t.fuente]) {
    fuentesCargadas.add(t.fuente);
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(t.fuente)}:wght@${FUENTES[t.fuente]}&display=swap`;
    document.head.appendChild(l);
  }
}
export const interfazActual = () => (INTERFACES[tema().interfaz] ? tema().interfaz : 'lateral');

// ───────── Datos para cobro por transferencia ─────────
export const MSG_TRANSFER = 'Hola {cliente}, para pagar {total} a {clinica} por transferencia:\n\n{datos}\n\nCuando la hagas, mándanos tu comprobante por aquí. ¡Gracias!';
export const grupos4 = (n) => String(n || '').replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');
export function datosTransfer() { const t = st().settings.transfer || {}; return (t.tarjeta || t.clabe) ? t : null; }
export function datosTransferTexto() {
  const t = datosTransfer(); if (!t) return '';
  return [t.banco && `Banco: ${t.banco}`, t.titular && `A nombre de: ${t.titular}`, t.tarjeta && `Tarjeta: ${grupos4(t.tarjeta)}`, t.clabe && `CLABE: ${grupos4(t.clabe)}`].filter(Boolean).join('\n');
}
export function mensajeTransfer(total, cliente = '') {
  const s = st().settings;
  return fill(s.msgTransfer || MSG_TRANSFER, { cliente: cliente || '', total: money(total), clinica: s.clinica, datos: datosTransferTexto() }).replace(/^Hola ,/, 'Hola,');
}

// ───────── Mensualidad de PatitaVet (solo en la nube) ─────────
export const AVISO_PAGO_DIAS = 3;
export function estadoLicencia() {
  const l = S.store && S.store.licencia; if (!l || !l.vence) return null;
  const dias = diffDays(l.vence, hoy());
  if (dias > AVISO_PAGO_DIAS) return null;
  const corte = new Date(l.vence + 'T12:00:00'); corte.setDate(corte.getDate() + (l.gracia || 0));
  return { ...l, dias, corte: corte.toISOString().slice(0, 10), diasCorte: diffDays(corte.toISOString().slice(0, 10), hoy()) };
}
