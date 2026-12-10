// Acciones de botones, formularios y cambios en campos.
import { $, esc, money, uid, hoy, ahoraHora, addDays, diffDays, fmtFecha, sha256, pinHash, waLink, download, csvCell, comprimirImagen, icon } from './util.js';
import {
  st, ui, hooks, EDICIONES, esDueno, isAdmin, esVet, canAccess, pac, userBy, lineTotal, precioFinal, CATS, hasEst, hasHosp, internadosActivos,
  chip, field, openModal, refreshModal, closeModal, toast, confirmar, verFoto, vistaPrevia, imprimirPreview, descargarWord, aplicarTema, tema, pacOptions, pickImg,
  telValido, terminales, METODOS, metodoNombre, TEMAS_MARCA, rubros, totalCobro, descEfectivo, mensajeTransfer, MSG_TRANSFER
} from './core.js';
import { modalRecepcion, partRecep, avisoActions, masActions, tourActions, marcarVisto, aplicarFondo, revisarSala } from './extras.js';
import { SETTINGS_BASE } from './store.js';
import { compartirTarjeta } from './tarjeta.js';
import { cajaAbierta, ultimaCaja, resumenCaja, corteCajaHTML, corteDiaHTML, corteTexto, telDueno } from './caja.js';
import { leerTabla, analizar, aplicar as aplicarImport, descargarPlantilla, vistaPreviaHTML } from './importar.js';
import { tipoDe, aplicarEnPlan, recalcular, crearPlan, siguiente, plantillas, TIPOS_PLAN } from './planes.js';
import { ticketHTML, ticketWA, recetaHTML, recetarioBlancoHTML, informeHTML, exportarContador, exportarVentas } from './docs.js';
import { ventasFiltradas, rangoVentas } from './screens.js';
import {
  modalPaciente, modalPacienteForm, modalTurno, modalConsulta, modalCita, modalProducto, modalProductoForm, modalServicioForm, modalInternado,
  modalCambiarPin, modalCobro, cambioHTML, totalCanasta, modalResultadoVenta, modalVenta, modalPerfil, lineaDe, cargosHTML, consMasHTML, formAplicacionHTML, modalAsignarPlan, modalPlanPaciente, modalPlantilla, leerFilasPlan
} from './modals.js';

const { render, refresh, refreshPart } = { render: (...a) => hooks.render(...a), refresh: (...a) => hooks.refresh(...a), refreshPart: (...a) => hooks.refreshPart(...a) };

let ventaAbierta = '';
export function guardarCarrito() { try { sessionStorage.setItem('patitavet:carrito', JSON.stringify({ cart: ui.cart, cliente: ui.ventaCliente })); } catch (e) { /* */ } }
function sincronizarPrecios(p) { ui.cart.filter((l) => l.tipo === 'producto' && l.refId === p.id).forEach((l) => { l.precio = precioFinal(p); l.nombre = p.nombre; l.grupo = p.grupo; }); guardarCarrito(); }
const abrirEnlace = (url) => { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };

// Guarda la imagen elegida en el formulario (key) y devuelve el id final para el registro.
async function resolverImagen(key, actual) {
  const t = ui.tmp[key]; const borrar = async (x) => { if (x && !/^(https?:|\/)/.test(x)) await st().borrarImagen(x).catch(() => {}); };
  if (t === '__quitar__') { await borrar(actual); return ''; }
  if (typeof t === 'string' && t.startsWith('data:')) { const id = await st().guardarImagen(t); await borrar(actual); return id; }
  return actual || '';
}
async function resolverImagenes(key) { const arr = ui.tmp[key] || []; const ids = []; for (const d of arr) ids.push(await st().guardarImagen(d)); return ids; }

const pesoPac = (id) => { const n = parseFloat(String((pac(id) || {}).peso || '').replace(',', '.')); return n > 0 ? n : 0; };
const ponerPeso = (l, kg) => { if (!l.porKg || Number(l.kg) > 0 || !(kg > 0)) return; l.kg = String(kg); l.precio = Math.round(kg * l.porKg * 100) / 100; l.nombre = `${l.nombre.replace(/ \([\d.,]+ kg\)$/, '')} (${kg} kg)`; };

// ───────── Vacunas y desparasitación: aplicar, ajustar el plan y agendar ─────────
async function moverCitasPlan(pacienteId, dosis) {
  for (const d of dosis) {
    const c = st().all('citas').find((x) => x.pacienteId === pacienteId && x.planDosis === d.id && x.estado === 'Pendiente');
    if (c && c.fecha !== d.fecha) { c.fecha = d.fecha; await st().put('citas', c); }
  }
}
async function agendarDosis(pacienteId, nombre, fecha, tipo, dosisId) {
  if (!fecha) return false;
  const citas = st().all('citas').filter((x) => x.pacienteId === pacienteId && x.estado === 'Pendiente');
  if (dosisId && citas.some((x) => x.planDosis === dosisId)) return true;
  const misma = citas.find((x) => x.tipo === 'Vacuna' && x.fecha === fecha && !x.planDosis);
  if (misma) { if (dosisId) { misma.planDosis = dosisId; if (!String(misma.motivo || '').toLowerCase().includes(nombre.toLowerCase())) misma.motivo = `${misma.motivo || ''} · ${nombre}`.replace(/^ · /, ''); await st().put('citas', misma); } return true; }
  await st().put('citas', { id: uid(), pacienteId, fecha, hora: '10:00', tipo: 'Vacuna', motivo: (tipo === 'desp' ? 'Desparasitación: ' : 'Vacuna: ') + nombre, estado: 'Pendiente', ...(dosisId ? { planDosis: dosisId } : {}) });
  return true;
}
// Registra una aplicación. Si el paciente tiene plan de ese tipo, marca la dosis y recorre las siguientes.
export async function registrarAplicacion({ pacienteId, nombre, fecha = hoy(), tipo, lote = '', proxima = '', agendar = false }) {
  const p = pac(pacienteId); if (!p) return {};
  nombre = String(nombre || '').replace(/^Vacuna\s+/i, '').trim().replace(/^./, (m) => m.toUpperCase()) || 'Vacuna';
  tipo = tipo || tipoDe(nombre);
  const pl = p.planes && p.planes[tipo];
  const r = pl ? aplicarEnPlan(pl, nombre, fecha, tipo) : null;
  let prox = proxima; let proxNombre = ''; let dosisId = '';
  if (r) {
    // si el MVZ escribió otra fecha para la siguiente dosis, se respeta y se recorre el resto
    if (r.siguiente && proxima && proxima !== r.siguiente.fecha) { r.siguiente.fecha = proxima; r.siguiente.fija = true; recalcular(pl); }
    prox = r.siguiente ? r.siguiente.fecha : ''; proxNombre = r.siguiente ? r.siguiente.nombre : ''; dosisId = r.siguiente ? r.siguiente.id : '';
    await st().put('pacientes', p);
    await moverCitasPlan(p.id, pl.dosis.filter((d) => !d.aplicada));
    // la cita que se había apartado para esta dosis ya quedó atendida
    for (const c of st().all('citas').filter((x) => x.pacienteId === p.id && x.planDosis === r.dosis.id && x.estado === 'Pendiente')) { c.estado = 'Atendida'; await st().put('citas', c); }
  }
  await st().put('vacunas', { id: uid(), pacienteId: p.id, vacuna: nombre, tipo, fecha, proxima: prox || '', ...(proxNombre ? { proxNombre } : {}), lote: (lote || '').trim() });
  await st().put('historial', { id: uid(), pacienteId: p.id, fecha, hora: ahoraHora(), tipo: tipo === 'desp' ? 'Desparasitación' : 'Vacuna', nota: `${nombre}${lote ? ' · lote ' + lote : ''}${prox ? ` · siguiente: ${proxNombre || nombre} el ${fmtFecha(prox)}` : ''}${r ? ' (plan ' + pl.titulo + ')' : ''}`, usuarioId: ui.user.id });
  // la cita apartada para esta aplicación (de hasta 7 días antes, o de hoy) queda atendida; las futuras no se tocan
  for (const c of st().all('citas').filter((x) => x.pacienteId === p.id && x.tipo === 'Vacuna' && x.estado === 'Pendiente' && x.fecha && diffDays(x.fecha, fecha) <= 0 && diffDays(x.fecha, fecha) >= -7 && (/^desparasit/i.test(x.motivo || '') ? 'desp' : 'vacuna') === tipo)) { c.estado = 'Atendida'; await st().put('citas', c); }
  const agendada = agendar && prox ? await agendarDosis(p.id, proxNombre || nombre, prox, tipo, dosisId) : false;
  return { proxima: prox, proxNombre, enPlan: !!r, agendada };
}

export const actions = {
  go: (d) => { ui.screen = d.id; if (window.matchMedia('(max-width: 760px)').matches && document.body.classList.contains('ui-lateral')) ui.menuOpen = false; closeModal(); render(); $('#main')?.scrollTo(0, 0); },
  toggleMenu: () => { ui.menuOpen = !ui.menuOpen; try { localStorage.setItem('patitavet:menu', ui.menuOpen ? '1' : '0'); } catch (e) { /* */ } $('.shell')?.classList.toggle('collapsed', !ui.menuOpen); const b = $('.side-top .icon-btn'); if (b) { b.setAttribute('aria-label', ui.menuOpen ? 'Ocultar menú' : 'Mostrar menú'); b.setAttribute('aria-expanded', ui.menuOpen); } },
  closeModal: () => closeModal(),
  confirmOk: async () => { const fn = ui.confirmFn; ui.confirmFn = null; closeModal(); if (fn) await fn(); },
  verFoto: (d) => verFoto(d.id),
  quitarImgTmp: (d) => { ui.tmp[d.key] = '__quitar__'; const p = document.getElementById('prev-' + d.key); if (p) p.innerHTML = icon.camera; },
  previewPrint: () => imprimirPreview(),
  previewWord: () => { if (ui.preview) descargarWord(ui.preview.html, ui.preview.archivo); },
  perfil: () => modalPerfil(),
  cambiarPin: () => modalCambiarPin(false),

  // pacientes
  nuevoPaciente: () => modalPacienteForm(),
  editarPaciente: (d) => modalPacienteForm(d.id),
  verPaciente: (d) => modalPaciente(d.id),
  pacFiltro: (d) => { ui.pacFiltro = d.k; refresh(); },
  togglePromo: async (d) => { const p = pac(d.id); p.promos = !p.promos; await st().put('pacientes', p); refresh(); },
  canjear: async (d) => { const p = pac(d.id); const f = st().get('fidelidad', d.f); p.sellos[d.f] = Math.max(0, (p.sellos[d.f] || 0) - f.sellos); await st().put('pacientes', p); toast(`Premio canjeado: ${f.premio}. ¡Colita feliz!`); refresh(); },
  borrarPaciente: (d) => confirmar('Se eliminará el paciente y se cancelarán sus citas pendientes. Su historial queda en los respaldos anteriores.', async () => {
    for (const c of st().all('citas').filter((x) => x.pacienteId === d.id && x.estado === 'Pendiente')) { c.estado = 'Cancelada'; await st().put('citas', c); }
    for (const t of st().all('turnos').filter((x) => x.pacienteId === d.id && x.estado !== 'terminado')) await st().del('turnos', t.id);
    const p = pac(d.id); if (p && p.foto) await st().borrarImagen(p.foto).catch(() => {});
    await st().del('pacientes', d.id); if (ui.ventaCliente === d.id) ui.ventaCliente = ''; toast('Paciente eliminado.'); refresh();
  }, 'Eliminar'),
  venderA: (d) => { ui.ventaCliente = d.id; ui.ventaTab = 'vender'; guardarCarrito(); actions.go({ id: 'venta' }); },
  recetaA: (d) => { ui.recetaPac = d.id; actions.go({ id: 'receta' }); },

  // recepción
  ...avisoActions, ...masActions, ...tourActions,
  recepcion: () => modalRecepcion(''),
  recepNuevo: () => modalPacienteForm(),
  recepVista: (d) => { ui.recep = d.v; ui.filtros.recep = ''; refreshModal(); setTimeout(() => document.querySelector('[data-filter=recep]')?.focus(), 50); },
  // consulta
  aConsulta: (d) => modalTurno(d.pac, d.tipo || 'Consulta', d.motivo || ''),
  consToggle: (d) => { const c = ui.cons; const i = c.lineas.findIndex((l) => l.tipo === d.tipo && l.refId === d.id); if (i >= 0) c.lineas.splice(i, 1); else { const x = st().get(d.tipo === 'producto' ? 'productos' : 'servicios', d.id); if (x) c.lineas.push(lineaDe(d.tipo, x, (st().get('turnos', c.turnoId) || {}).pacienteId)); } pintarCargos(); },
  consAdd: (d) => { const c = ui.cons; const l = c.lineas.find((x) => x.tipo === d.tipo && x.refId === d.id); if (l) l.q++; else { const x = st().get(d.tipo === 'producto' ? 'productos' : 'servicios', d.id); if (x) c.lineas.push(lineaDe(d.tipo, x, (st().get('turnos', c.turnoId) || {}).pacienteId)); } pintarCargos(); toast('Agregado a la consulta.'); },
  consPanel: (d) => { ui.cons.panel = ui.cons.panel === d.p ? '' : d.p; pintarCargos(); if (ui.cons.panel === 'mas') setTimeout(() => document.querySelector('[data-cons-q]')?.focus(), 50); },
  consQ: (d) => { const l = ui.cons.lineas[Number(d.i)]; if (!l) return; l.q += Number(d.d); if (l.q <= 0) ui.cons.lineas.splice(Number(d.i), 1); pintarCargos(); },
  atender: async (d) => { marcarVisto([d.id]); const t = st().get('turnos', d.id); if (t.estado === 'espera') { t.estado = 'consulta'; t.vetId = ui.user.id; t.inicio = new Date().toISOString(); await st().put('turnos', t); refresh(); } modalConsulta(t.id); },
  quitarTurno: (d) => confirmar('¿Quitar a este paciente de la sala de espera?', async () => { await st().del('turnos', d.id); refresh(); }, 'Quitar'),
  guardarBorrador: async (d) => {
    const form = document.querySelector('form[data-form=consulta]'); const f = Object.fromEntries(new FormData(form));
    const t = st().get('turnos', d.id); t.borrador = { motivo: f.motivo, peso: f.peso, temp: f.temp, fc: f.fc, fr: f.fr, hallazgos: f.hallazgos, diagnostico: f.diagnostico, tratamiento: f.tratamiento, lineas: ui.cons ? ui.cons.lineas : [], seguimiento: !!f.seguimiento, segFecha: f.segFecha, segMotivo: f.segMotivo };
    await st().put('turnos', t); closeModal(); refresh(); toast('Consulta guardada. Puedes continuarla después.');
  },
  llego: async (d) => {
    const c = st().get('citas', d.id);
    await st().put('turnos', { id: uid(), pacienteId: c.pacienteId, motivo: c.motivo, vetId: '', estado: 'espera', llegada: new Date().toISOString(), fecha: hoy(), creadoPor: ui.user.id, citaId: c.id });
    c.estado = 'En consulta'; await st().put('citas', c);
    const turno = st().all('turnos').find((x) => x.citaId === c.id); if (turno) { turno.tipo = c.tipo === 'Seguimiento' ? 'Seguimiento' : c.tipo === 'Vacuna' ? 'Vacunación' : 'Consulta'; await st().put('turnos', turno); }
    toast('¡Llegó! Ya está en la sala de espera del veterinario.'); refresh();
  },

  // agenda
  nuevaCita: (d) => modalCita(d.cita, d.pac, { fecha: d.fecha, tipo: d.tipo, motivo: d.motivo }),
  citaEstado: async (d) => { const c = st().get('citas', d.id); c.estado = d.e; await st().put('citas', c); refresh(); },
  borrarCita: (d) => confirmar('¿Eliminar esta cita?', async () => { await st().del('citas', d.id); refresh(); }, 'Eliminar'),
  agendaMover: (d) => { ui.agendaFecha = addDays(ui.agendaFecha, Number(d.d)); refresh(); },
  agendaHoy: () => { ui.agendaFecha = hoy(); refresh(); },

  // venta
  ventaTab: (d) => { ui.ventaTab = d.id; refresh(); },
  goInventario: () => { ui.ventaTab = 'inventario'; actions.go({ id: 'venta' }); },
  setCat: (d) => { ui.cat = d.c; refresh(); },
  verProducto: (d) => modalProducto(d.id),
  addCart: (d) => {
    if (d.tipo === 'producto') {
      const p = st().get('productos', d.id);
      const l = ui.cart.find((x) => x.tipo === 'producto' && x.refId === p.id);
      if ((l ? l.q : 0) + 1 > p.stock) return toast(`Solo quedan ${p.stock} de ${p.nombre}.`);
      if (l) l.q++; else ui.cart.push(lineaDe('producto', p, ui.ventaCliente));
    } else {
      const s = st().get('servicios', d.id);
      const l = !s.variable && !s.porKg && ui.cart.find((x) => x.tipo === 'servicio' && x.refId === s.id && !x.esteticaId && !x.cobroId);
      if (l) l.q++; else { const n = lineaDe('servicio', s, ui.ventaCliente); ponerPeso(n, pesoPac(ui.ventaCliente)); ui.cart.push(n); }
    }
    guardarCarrito();
    if (d.close) { closeModal(); toast('Agregado a la canasta.'); }
    if (ui.screen === 'venta') { refreshPart('prod'); refreshPart('cart'); }
  },
  cartQ: (d) => {
    const l = ui.cart[Number(d.i)]; if (!l) return;
    const nq = l.q + Number(d.d);
    if (l.tipo === 'producto' && nq > st().get('productos', l.refId).stock) return toast('No hay más existencia.');
    if (nq <= 0) { ui.cart.splice(Number(d.i), 1); ui.editPrecio = null; } else l.q = nq;
    guardarCarrito(); refreshPart('prod'); refreshPart('cart');
  },
  vaciarCanasta: () => confirmar('¿Vaciar la canasta?', async () => { ui.cart = []; ui.editPrecio = null; guardarCarrito(); refresh(); }, 'Vaciar'),
  cartDesc: (d) => {
    const i = Number(d.i);
    openModal(() => { const l = ui.cart[i]; if (!l) return ''; return `<h2>Descuento en esta venta</h2><p class="muted">${esc(l.nombre)}</p><div class="chips">${[0, 5, 10, 15, 20].map((v) => chip(v ? v + '%' : 'Sin', 'setDescLinea', { i, v }, (l.desc || 0) === v)).join('')}</div>${field('Otro porcentaje (0 a 100)', `<input class="input w-auto" type="number" min="0" max="100" value="${l.desc || 0}" data-change="descLinea" data-i="${i}">`)}<div class="row end"><button class="btn" data-action="closeModal">Listo</button></div>`; });
  },
  editarPrecioLinea: (d) => { ui.editPrecio = ui.editPrecio === d.k ? null : d.k; if (d.k.startsWith('cons:')) pintarCargos(); else refreshPart('cart'); setTimeout(() => document.querySelector(`[data-linea-precio="${d.k}"]`)?.focus(), 50); },
  recetarioBlanco: () => vistaPrevia(recetarioBlancoHTML(), { titulo: 'Recetario en blanco', archivo: 'Recetario' }),
  setDescLinea: (d) => { const l = ui.cart[Number(d.i)]; if (l) l.desc = Number(d.v); guardarCarrito(); refreshModal(); refreshPart('cart'); },
  cargarCobro: (d) => {
    const c = st().get('cobros', d.id); if (!c) return;
    c.items.forEach((l) => { const n = { ...l, cobroId: c.id }; ponerPeso(n, pesoPac(c.pacienteId)); ui.cart.push(n); });
    if (c.pacienteId) ui.ventaCliente = c.pacienteId;
    guardarCarrito(); refresh(); toast('Cargado a la canasta.');
  },
  cobrar: () => { if (!ui.cart.length) return toast('La canasta está vacía.'); ui.cobro = null; modalCobro(); },
  cobroMetodo: (d) => { ui.cobro.metodo = d.m; ui.pago = d.m; refreshModal(); },
  cobroTerminal: (d) => { ui.cobro.terminal = d.id; refreshModal(); },
  cobroTarjeta: (d) => { ui.cobro.tarjetaTipo = d.v; refreshModal(); },
  cobroRapido: (d) => { ui.cobro.recibido = String(d.v); refreshModal(); },
  confirmarCobro: async () => {
    const c = ui.cobro; const total = totalCobro(totalCanasta(), c.metodo);
    if (st().settings.exigirCaja && !cajaAbierta()) return toast('La caja está cerrada: abre el turno en Venta › Caja y corte para cobrar.', 'err');
    const sinPrecio = ui.cart.find((l) => !(Number(l.precio) > 0));
    if (sinPrecio) return toast(`“${sinPrecio.nombre}” está en $0. Escribe su ${sinPrecio.porKg ? 'peso' : 'precio'} en la canasta (botón Precio).`, 'err');
    if (ui.cart.some((l) => l.grupo === 'I' || l.grupo === 'II') && !c.folio.trim()) return toast('Escribe el folio de la receta.', 'err');
    if (c.metodo === 'Efectivo' && c.recibido && Number(c.recibido) < total) return toast('El pago no alcanza el total.', 'err');
    if (c.metodo === 'Transferencia' && !c.referencia.trim() && !ui.tmp.comprobante) return toast('Anota la referencia o agrega la foto del comprobante.', 'err');
    if (c.metodo === 'Terminal' && c.ultimos && !/^\d{4}$/.test(c.ultimos)) return toast('Los últimos dígitos de la tarjeta son 4 números.', 'err');
    await finalizarVenta();
  },
  previewTicket: (d) => { const v = st().get('ventas', d.id); const p = pac(v.pacienteId); vistaPrevia(ticketHTML(v), { titulo: 'Ticket ' + v.id.slice(0, 8).toUpperCase(), archivo: 'ticket_' + v.id.slice(0, 8), ticket: true, wa: p && p.telefono ? ticketWA(v, p.telefono) : '' }); },
  entradaStock: (d) => { const p = st().get('productos', d.id); openModal(() => `<h2>Entrada de mercancía</h2><p class="muted">${esc(p.nombre)} · hoy hay ${p.stock}</p><form data-form="entrada" data-id="${p.id}" class="stack">${field('Piezas que llegaron', '<input class="input" type="number" min="1" name="q" required>')}${field('Costo total (opcional, se registra como gasto)', '<input class="input" type="number" min="0" step="0.01" name="costo">')}<button class="btn" type="submit">Sumar al inventario</button></form>`); },
  editarProducto: (d) => modalProductoForm(d.id),
  editarServicio: (d) => modalServicioForm(d.id),
  setDescProd: async (d) => { const p = st().get('productos', d.id); p.desc = Number(d.v); await st().put('productos', p); sincronizarPrecios(p); refresh(); },

  // ventas (dueño)
  ventasRango: (d) => { ui.ventasRango = d.k; refresh(); },
  ventasMetodo: (d) => { ui.ventasMetodo = d.m; refreshPart('ventas'); refresh(); },
  verVenta: (d) => { ui.tmp = {}; ventaAbierta = d.id; modalVenta(d.id); },
  exportVentas: () => { const [a, b] = rangoVentas(); toast('Listo: ' + exportarVentas(ventasFiltradas().filter((v) => !v.cancelada), a, b)); },
  quitarComprobante: (d) => confirmar('¿Quitar el comprobante de esta venta?', async () => { const v = st().get('ventas', d.id); await st().borrarImagen(v.pagoDet.comprobante).catch(() => {}); v.pagoDet.comprobante = ''; await st().put('ventas', v); modalVenta(v.id); }, 'Quitar'),
  cancelarVenta: (d) => {
    const v = st().get('ventas', d.id);
    openModal(() => `<h2>Cancelar venta</h2><p class="muted">Ticket ${v.id.slice(0, 8).toUpperCase()} · ${money(v.total)}. Los productos regresan al inventario y la venta deja de contar en ingresos.</p><form data-form="cancelarVenta" data-id="${v.id}" class="stack">${field('Motivo', '<input class="input" name="motivo" required placeholder="Ej. Devolución, cobro duplicado">')}<button class="btn danger" type="submit">Cancelar venta</button></form>`);
  },

  // promociones
  copiarCampana: async () => { try { await navigator.clipboard.writeText(st().settings.campana.replace('{clinica}', st().settings.clinica)); toast('Mensaje copiado.'); } catch (e) { toast('No se pudo copiar. Selecciona el texto a mano.'); } },
  editarFidelidad: (d) => {
    const f = d.id ? st().get('fidelidad', d.id) : { nombre: '', aplicaA: 'Consultas', sellos: 10, premio: '', activo: true };
    const ops = [...new Set(['Todo', 'Productos', ...rubros().filter((r) => (r !== 'Estética' || hasEst()) && (r !== 'Hospital' || hasHosp())), ...CATS])];
    openModal(() => `<h2>${d.id ? 'Editar tarjeta' : 'Nueva tarjeta de fidelidad'}</h2><form data-form="fidelidad" data-id="${d.id || ''}" class="stack">${field('Nombre', `<input class="input" name="nombre" required value="${esc(f.nombre)}" placeholder="Ej. Baños">`)}<div class="grid g2">${field('Suma patitas en', `<select class="input" name="aplicaA">${ops.map((o) => `<option ${f.aplicaA === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`)}${field('Patitas para el premio', `<input class="input" type="number" min="2" max="20" name="sellos" required value="${f.sellos}">`)}</div>${field('Premio', `<input class="input" name="premio" required value="${esc(f.premio)}" placeholder="Ej. El baño 11 es gratis">`)}<div class="row end">${d.id ? `<button class="btn ghost danger-t" type="button" data-action="borrarFidelidad" data-id="${d.id}">Eliminar</button>` : ''}<button class="btn" type="submit">Guardar</button></div></form>`);
  },
  borrarFidelidad: (d) => confirmar('¿Eliminar esta tarjeta? Las patitas acumuladas dejarán de mostrarse.', async () => { await st().del('fidelidad', d.id); refresh(); }, 'Eliminar'),
  toggleFidelidad: async (d) => { const f = st().get('fidelidad', d.id); f.activo = !f.activo; await st().put('fidelidad', f); refresh(); },
  toggleRecord: async (d) => { const r = { ...(st().settings.recordatorios || {}) }; r[d.k] = !r[d.k]; await st().setSettings({ recordatorios: r }); refresh(); },
  aplicarVacuna: (d) => {
    let pid; let nombre; let tipo; let proxima = '';
    if (String(d.id).startsWith('cita:')) { const c = st().get('citas', d.id.slice(5)); if (!c) return; pid = c.pacienteId; tipo = /^desparasit/i.test(c.motivo || '') ? 'desp' : 'vacuna'; nombre = String(c.motivo || '').replace(/^(Vacuna|Desparasitación|Refuerzo)\s*:\s*/i, '').split(' · ')[0]; ui.citaAplicar = c.id; }
    else if (String(d.id).startsWith('plan:')) { const [, a, b] = d.id.split(':'); pid = a; tipo = b; const sig = siguiente((pac(pid).planes || {})[tipo]); nombre = sig ? sig.nombre : ''; }
    else { const v = st().get('vacunas', d.id); if (!v) return; pid = v.pacienteId; nombre = v.proxNombre || v.vacuna; tipo = v.tipo || tipoDe(v.vacuna); }
    const p = pac(pid); if (!p) return;
    openModal(() => `<h2>${tipo === 'desp' ? 'Desparasitación aplicada' : 'Vacuna aplicada'}</h2><p class="muted">${esc(p.mascota)} · ${esc(nombre)}</p>${formAplicacionHTML(p, { nombre, tipo, proxima, close: true })}`);
  },
  asignarPlan: (d) => modalAsignarPlan(d.id, d.tipo),
  editarPlanPac: (d) => modalPlanPaciente(d.id, d.tipo),
  editarPlantilla: (d) => modalPlantilla(d.id),
  planAgregarDosis: () => { leerFilasPlan(); const ed = ui.planEd; const u = ed.dosis[ed.dosis.length - 1]; ed.dosis.push(ed.modo === 'paciente' ? { id: uid(), nombre: u ? u.nombre : '', dias: 0, repite: 0, desde: '', fecha: u ? addDays(u.aplicada || u.fecha || hoy(), 21) : hoy(), aplicada: '', fija: true } : { nombre: u ? u.nombre : '', dias: 21, repite: 0 }); refreshModal(); },
  planQuitarDosis: (d) => { leerFilasPlan(); const ed = ui.planEd; const k = Number(d.k); const quitada = ed.dosis[k]; ed.dosis.splice(k, 1); if (quitada && quitada.id) ed.dosis.forEach((x) => { if (x.desde === quitada.id) x.desde = quitada.desde || ''; }); if (!ed.dosis.length && ed.modo === 'plantilla') ed.dosis.push({ nombre: '', dias: 0, repite: 0 }); refreshModal(); },
  quitarPlanPac: () => { const ed = ui.planEd; confirmar(`¿Quitar el plan de ${TIPOS_PLAN[ed.tipo].toLowerCase()}? El historial de aplicaciones se conserva.`, async () => {
    const p = pac(ed.id); delete p.planes[ed.tipo]; await st().put('pacientes', p);
    for (const c of st().all('citas').filter((x) => x.pacienteId === p.id && x.planDosis && x.estado === 'Pendiente' && /^Desparasitación/.test(x.motivo || '') === (ed.tipo === 'desp'))) { delete c.planDosis; await st().put('citas', c); }
    ui.planEd = null; closeModal(); refresh(); modalPaciente(p.id); toast('Plan quitado.'); }, 'Quitar'); },
  borrarPlantilla: () => { const ed = ui.planEd; confirmar(`¿Eliminar el plan “${ed.titulo}”? Los pacientes que ya lo tienen lo conservan.`, async () => { await st().setSettings({ planes: plantillas().filter((x) => x.id !== ed.id) }); ui.planEd = null; closeModal(); refresh(); toast('Plan eliminado.'); }, 'Eliminar'); },
  enviarTransfer: () => {
    const tel = String(ui.cobro && ui.cobro.waTel != null ? ui.cobro.waTel : ((pac(ui.ventaCliente) || {}).telefono || '')).replace(/\D/g, '');
    const p = pac(ui.ventaCliente);
    const texto = mensajeTransfer(totalCobro(totalCanasta(), 'Transferencia'), p ? p.dueno : '');
    const url = tel.length === 10 ? waLink(tel, texto) : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank', 'noopener');
    if (tel.length !== 10) toast('Elige el contacto en WhatsApp para mandarle los datos.');
  },
  copiarTransfer: async () => { const p = pac(ui.ventaCliente); const texto = mensajeTransfer(totalCobro(totalCanasta(), 'Transferencia'), p ? p.dueno : ''); try { await navigator.clipboard.writeText(texto); toast('Datos copiados.'); } catch (e) { toast('No se pudo copiar; mándalos por WhatsApp.', 'err'); } },
  borrarTransfer: () => confirmar('¿Borrar los datos para transferencia?', async () => { await st().setSettings({ transfer: {} }); refresh(); toast('Datos borrados.'); }, 'Borrar'),
  copiarClabePago: async (d) => { try { await navigator.clipboard.writeText(d.v); toast('CLABE copiada.'); } catch (e) { toast('CLABE: ' + d.v); } },
  ocultarAvisoPago: () => { try { localStorage.setItem('patitavet:avisoPago', new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)); } catch (e) { /* */ } render(); },
  tarjetaImagen: async (d) => {
    const p = pac(d.id); const f = st().get('fidelidad', d.f); if (!p || !f) return;
    const l = st().settings.logo; const logo = !l ? '' : /^(https?:|\/)/.test(l) ? l : await st().imagen(l).catch(() => '');
    try { const r = await compartirTarjeta(p, f, logo); if (r === 'descargada') toast('Imagen descargada: mándala por WhatsApp como foto.'); }
    catch (e) { if (e && e.name !== 'AbortError') toast('No se pudo crear la imagen.', 'err'); }
  },
  abrirCaja: () => {
    if (cajaAbierta()) { ui.ventaTab = 'caja'; return actions.go({ id: 'venta' }); }
    const u = ultimaCaja(); const sug = u ? (u.dejado ?? u.contado ?? 0) : (st().settings.fondoCaja || 0);
    openModal(() => `<h2>Abrir turno de caja</h2><form data-form="abrirCaja" class="stack">
      <p class="muted">Turno de <b>${esc(ui.user.nombre)}</b>. Cuenta el efectivo con el que empiezas (fondo para dar cambio).</p>
      ${field('Fondo inicial en efectivo', `<input class="input big" type="number" name="fondo" min="0" step="0.5" inputmode="decimal" required value="${sug}">`)}
      ${u ? `<p class="hint">El turno anterior dejó ${money(u.dejado ?? u.contado ?? 0)} en caja.</p>` : ''}
      <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Abrir turno</button></div></form>`);
  },
  movCaja: (d) => {
    const ent = d.t === 'entrada';
    openModal(() => `<h2>${ent ? 'Entrada de efectivo' : 'Salida de efectivo'}</h2><form data-form="movCaja" data-t="${d.t}" class="stack">
      ${field('Monto', `<input class="input big" type="number" name="monto" min="0.5" step="0.5" inputmode="decimal" required>`)}
      ${field('Motivo', `<input class="input" name="motivo" required placeholder="${ent ? 'Ej. cambio extra, abono de cliente' : 'Ej. pago a proveedor, retiro del dueño'}">`)}
      ${ent ? '' : `<label class="check"><input type="checkbox" name="gasto"><span>Registrarlo también como gasto del negocio</span></label>`}
      <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`);
  },
  cerrarCaja: () => {
    const c = cajaAbierta(); if (!c) return toast('No hay un turno abierto.', 'err');
    if (c.usuarioId !== ui.user.id && !isAdmin()) return toast('Solo quien abrió el turno o un administrador puede cerrarlo.', 'err');
    const r = resumenCaja(c);
    openModal(() => `<h2>Cerrar turno</h2><form data-form="cerrarCaja" class="stack">
      <div class="caja-sum"><div class="sum"><span>Ventas (${r.n})</span><b>${money(r.total)}</b></div>${Object.entries(r.porMetodo).map(([m, v]) => `<div class="sum"><span>${metodoNombre(m)}</span><b>${money(v)}</b></div>`).join('')}<div class="sum total"><span>Efectivo que debe haber</span><b>${money(r.esperado)}</b></div></div>
      ${field('Efectivo contado en caja', `<input class="input big" type="number" name="contado" min="0" step="0.5" inputmode="decimal" required data-cuadre="${r.esperado}">`)}
      <p class="hint" id="cuadre"></p>
      ${field('Se deja en caja para el siguiente turno', `<input class="input" type="number" name="dejado" min="0" step="0.5" inputmode="decimal" value="${c.fondo || 0}">`)}
      ${field('Notas (opcional)', `<textarea class="input" name="notas" rows="2" placeholder="Ej. faltante por cambio mal dado"></textarea>`)}
      <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Cerrar turno y ver corte</button></div></form>`);
  },
  verCorteCaja: (d) => { const c = st().get('cajas', d.id); if (!c) return; vistaPrevia(corteCajaHTML(c), { titulo: c.cierra ? 'Corte de caja' : 'Corte parcial', archivo: 'Corte de caja', ticket: true, wa: telDueno() ? `https://wa.me/52${telDueno()}?text=${encodeURIComponent(corteTexto(c))}` : `https://wa.me/?text=${encodeURIComponent(corteTexto(c))}` }); },
  imprimirCorteDia: () => vistaPrevia(corteDiaHTML(ui.corteFecha || hoy()), { titulo: 'Corte del día', archivo: 'Corte del dia', ticket: true }),
  toggleExigirCaja: async () => { await st().setSettings({ exigirCaja: !st().settings.exigirCaja }); refresh(); },
  plantillaInventario: () => { if (!isAdmin()) return; descargarPlantilla(); toast('Plantilla descargada: ábrela en Excel, llena y guárdala.'); },
  confirmarImport: async () => {
    const res = ui.importInv; if (!res || !isAdmin()) return;
    const btn = document.querySelector('[data-action=confirmarImport]'); if (btn) { btn.disabled = true; btn.textContent = 'Importando…'; }
    try { const n = await aplicarImport(res, uid); ui.importInv = null; closeModal(); refresh(); toast(`${n} productos importados.`); }
    catch (e) { toast('No se pudo terminar la importación: ' + (e.message || e), 'err'); if (btn) { btn.disabled = false; btn.textContent = 'Reintentar'; } }
  },
  setTemaMarca: async (d) => { const m = TEMAS_MARCA.find((x) => x.id === d.id); if (!m) return; const t = { ...tema(), ...m.tema }; await st().setSettings({ tema: t }); aplicarTema(t); render(); toast(`Tema ${m.nombre} aplicado.`); },
  togglePlanAgendar: async () => { await st().setSettings({ planAgendar: st().settings.planAgendar === false }); refresh(); },


  // estética
  nuevoEstetica: (d) => {
    const ss = st().all('servicios').filter((s) => s.rubro === 'Estética' && s.activo !== false);
    openModal(() => `<h2>Recibir mascota en estética</h2><form data-form="estetica" class="stack">${d.pac ? '' : '<button type="button" class="btn sm ghost" data-action="recepNuevo">+ Mascota nueva (primera vez)</button>'}${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(d.pac || '')}</select>`)}${field('Servicio', `<select class="input" name="servicioId" required>${ss.map((s) => `<option value="${s.id}">${esc(s.nombre)} · ${money(s.precio)}</option>`).join('')}</select>`)}${field('Notas (shampoo, corte, comportamiento)', '<input class="input" name="notas">')}<button class="btn" type="submit">Recibir</button></form>`);
  },
  avanzarEst: async (d) => { const t = st().get('estetica', d.id); t.etapa = 1; await st().put('estetica', t); refresh(); toast('¡Listo para recoger! Avisa al dueño por WhatsApp.'); },
  regresarEst: async (d) => { const t = st().get('estetica', d.id); t.etapa = Math.max(0, t.etapa - 1); await st().put('estetica', t); refresh(); },
  entregarEst: async (d) => { const t = st().get('estetica', d.id); t.entregado = true; await st().put('estetica', t); toast('Entregado. ¡Hasta la próxima bañadita!'); refresh(); },
  cobrarEst: (d) => {
    const t = st().get('estetica', d.id); const s = st().get('servicios', t.servicioId);
    if (!ui.cart.find((l) => l.esteticaId === t.id)) ui.cart.push({ tipo: 'servicio', refId: t.servicioId, nombre: (s ? s.nombre : 'Estética') + ' · ' + (pac(t.pacienteId) || {}).mascota, precio: t.precio, q: 1, desc: 0, rubro: 'Estética', esteticaId: t.id });
    ui.ventaCliente = t.pacienteId; ui.ventaTab = 'vender'; guardarCarrito();
    actions.go({ id: 'venta' }); toast('Servicio agregado a la canasta.');
  },

  // hospital
  internar: (d) => {
    const libres = st().all('jaulas').filter((j) => !internadosActivos().some((i) => i.jaulaId === j.id));
    if (!libres.length) return toast('No hay jaulas libres.');
    openModal(() => `<h2>Internar paciente</h2><form data-form="internar" class="stack">${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(d.pac || '')}</select>`)}${field('Jaula', `<select class="input" name="jaulaId">${libres.map((j) => `<option value="${j.id}" ${j.id === d.jaula ? 'selected' : ''}>${esc(j.nombre)}</option>`).join('')}</select>`)}${field('Motivo / diagnóstico', '<input class="input" name="motivo" required>')}${field('Fecha de ingreso', `<input class="input" type="date" name="ingreso" value="${hoy()}">`)}<button class="btn warm" type="submit">Internar</button></form>`);
  },
  verInternado: (d) => modalInternado(d.id),
  informe: (d) => { const i = st().get('internados', d.id); const p = pac(i.pacienteId) || {}; vistaPrevia(informeHTML(i), { titulo: 'Informe de hospitalización · ' + (p.mascota || ''), archivo: `informe_hospitalizacion_${p.mascota || 'paciente'}_${hoy()}` }); },
  aplicarTrat: async (d) => {
    const i = st().get('internados', d.id);
    const k = i.aplicaciones.findIndex((a) => a.tratId === d.t && a.fecha === hoy());
    if (k >= 0) i.aplicaciones.splice(k, 1); else i.aplicaciones.push({ tratId: d.t, fecha: hoy(), hora: ahoraHora(), usuarioId: ui.user.id });
    await st().put('internados', i); refresh();
  },
  borrarTrat: (d) => { const i = st().get('internados', d.id); const t = i.tratamientos.find((x) => x.id === d.t); confirmar(`¿Quitar “${t ? t.hora + ' · ' + t.descripcion : 'tratamiento'}” de la hoja de tratamiento?`, async () => { i.tratamientos = i.tratamientos.filter((x) => x.id !== d.t); await st().put('internados', i); refresh(); modalInternado(i.id); }, 'Quitar'); },
  darAlta: (d) => {
    const i = st().get('internados', d.id); const dias = Math.max(1, diffDays(hoy(), i.ingreso) + 1);
    openModal(() => `<h2>Dar de alta</h2><p class="muted">${esc((pac(i.pacienteId) || {}).mascota || '')} estuvo ${dias} día(s) internado.</p><form data-form="alta" data-id="${i.id}" class="stack"><label class="check"><input type="checkbox" name="cargo" checked><span>Mandar ${dias} día(s) de hospitalización a caja para cobrar</span></label>${field('Indicaciones de alta', '<textarea class="input" name="nota" rows="2" placeholder="Cuidados en casa"></textarea>')}<button class="btn warm" type="submit">Confirmar alta</button></form>`);
  },
  nuevaJaula: async () => { const n = st().all('jaulas').length + 1; await st().put('jaulas', { id: uid(), nombre: 'Jaula ' + n }); refresh(); },

  // receta
  verReceta: (d) => { const r = st().get('recetas', d.id); vistaPrevia(recetaHTML(r), { titulo: `Receta folio ${r.folio}`, archivo: `receta_${r.folio}` }); },
  exportRecetas: () => { const filas = [['Folio', 'Fecha', 'Grupo', 'Paciente', 'Propietario', 'Medicamento', 'Presentación', 'Cantidad', 'Indicaciones', 'MVZ', 'Cédula']].concat(st().all('recetas').slice().sort((a, b) => a.folio - b.folio).map((r) => { const p = pac(r.pacienteId) || {}; const u = userBy(r.usuarioId) || {}; return [r.folio, r.fecha, r.grupo, p.mascota, p.dueno, r.medicamento, r.presentacion, r.cantidad, r.indicaciones, u.nombre, u.cedula]; })); download('libro_recetas.csv', '﻿' + filas.map((f) => f.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8'); },

  // administración
  adminTab: (d) => { ui.adminTab = d.id; ui.tmp = {}; refresh(); },
  ajustesTab: (d) => { ui.ajustesTab = d.id; ui.tmp = {}; refresh(); if (d.id === 'tema') aplicarFondo(); },
  toggleTour: async () => { await st().setSettings({ tour: st().settings.tour === false }); refresh(); },
  quitarTerminal: (d) => { if (terminales().length <= 1) return toast('Deja al menos una terminal.'); confirmar('¿Quitar esta terminal?', async () => { await st().setSettings({ terminales: terminales().filter((x) => x.id !== d.id) }); refresh(); }, 'Quitar'); },
  fondoQuitar: () => confirmar('¿Quitar la imagen de fondo?', async () => { const f = st().settings.fondo || {}; if (f.img) await st().borrarImagen(f.img).catch(() => {}); await st().setSettings({ fondo: { ...f, img: '' } }); await aplicarFondo(); refresh(); }, 'Quitar'),
  fondoAjuste: async (d) => { const f = { ...st().settings.fondo, ajuste: d.k }; await st().setSettings({ fondo: f }); refresh(); aplicarFondo(f); },
  fondoPunto: async (d, el, e) => { const r = el.getBoundingClientRect(); const f = { ...st().settings.fondo, x: Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 100), y: Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * 100) }; await st().setSettings({ fondo: f }); refresh(); aplicarFondo(f); },
  nuevoGasto: () => openModal(() => `<h2>Registrar gasto</h2><form data-form="gasto" class="stack">${field('Concepto', '<input class="input" name="concepto" required placeholder="Ej. Compra de vacunas">')}<div class="grid g2">${field('Categoría', `<select class="input" name="categoria">${['Proveedores', 'Renta', 'Servicios (luz, agua, internet)', 'Nómina', 'Mantenimiento', 'Impuestos', 'Publicidad', 'Otros'].map((c) => `<option>${c}</option>`).join('')}</select>`)}${field('Monto', '<input class="input" type="number" step="0.01" min="0.01" name="monto" required>')}</div>${field('Fecha', `<input class="input" type="date" name="fecha" value="${hoy()}" required>`)}<button class="btn" type="submit">Guardar gasto</button></form>`),
  borrarGasto: (d) => confirmar('¿Borrar este gasto?', async () => { await st().del('gastos', d.id); refresh(); }, 'Borrar'),
  contaPer: (d) => { ui.contaPer = d.id; if (d.id === 'rango' && !ui.contaDesde) { ui.contaHasta = hoy(); ui.contaDesde = addDays(hoy(), -6); } refresh(); },
  contaDia: (d) => { ui.contaPer = 'rango'; ui.contaDesde = ui.contaHasta = d.id; refresh(); $('#main')?.scrollTo(0, 0); },
  exportar: () => openModal(() => `<h2>Exportar para el contador</h2><p class="muted">Resumen, ingresos a detalle (por ticket, rubro y forma de pago) y egresos del periodo elegido.</p><div class="stack sm"><button class="opt" data-action="doExport" data-f="xls"><strong>Excel</strong><small>Archivo .xls con 3 hojas: Resumen, Ingresos detalle y Egresos</small></button><button class="opt" data-action="doExport" data-f="csv"><strong>CSV</strong><small>Movimientos en una sola tabla, para cualquier sistema contable</small></button></div><p class="hint">Si emites facturas (CFDI), tu contador las cruza con este reporte.</p>`),
  doExport: (d) => { const n = exportarContador(d.f); closeModal(); toast('Listo: ' + n); },
  editarUsuario: (d) => {
    const u = d.id ? st().get('users', d.id) : { nombre: '', rol: 'vet', cedula: '', activo: true, adminAccess: false };
    const owner = u.rol === 'admin';
    openModal(() => `<h2>${d.id ? 'Editar usuario' : 'Nuevo usuario'}</h2><form data-form="usuario" data-id="${d.id || ''}" class="stack">${field('Nombre', `<input class="input" name="nombre" required value="${esc(u.nombre)}">`)}
      ${owner ? '<p class="hint">Rol: Dueño (administrador siempre).</p>' : field('Rol', `<select class="input" name="rol"><option value="vet" ${u.rol === 'vet' ? 'selected' : ''}>Veterinario(a)</option><option value="cajero" ${u.rol === 'cajero' ? 'selected' : ''}>Caja y recepción</option><option value="estilista" ${u.rol === 'estilista' ? 'selected' : ''}>Estilista (solo estética)</option></select>`)}
      ${field('Cédula profesional (veterinarios)', `<input class="input" name="cedula" value="${esc(u.cedula)}">`)}
      ${field(d.id ? 'PIN nuevo (déjalo vacío para no cambiarlo)' : 'PIN (4 a 6 números)', `<input class="input" type="password" inputmode="numeric" name="pin" pattern="[0-9]{4,6}" ${d.id ? '' : 'required'} autocomplete="new-password">`)}
      ${!owner && esDueno() ? `<label class="check"><input type="checkbox" name="adminAccess" ${u.adminAccess ? 'checked' : ''}><span>Dar acceso a Ventas y Administración</span></label>` : ''}
      ${!owner ? `<label class="check"><input type="checkbox" name="activo" ${u.activo !== false ? 'checked' : ''}><span>Usuario activo</span></label>` : ''}
      <button class="btn" type="submit">Guardar</button></form>`);
  },
  toggleAdminAccess: async (d) => { if (!esDueno()) return; const u = st().get('users', d.id); u.adminAccess = !u.adminAccess; await st().put('users', u); toast(u.adminAccess ? `${u.nombre} ahora entra a Ventas y Administración.` : `${u.nombre} ya no entra a Ventas ni Administración.`); refresh(); },
  setEdicion: async (d) => { if (!esDueno()) return; await st().setSettings({ edicion: d.k }); toast('Versión ' + EDICIONES[d.k].nombre + ' activada.'); render(); },
  setTema: async (d) => { const t = { ...tema(), [d.k]: d.v }; await st().setSettings({ tema: t }); aplicarTema(t); render(); },
  temaDefecto: async () => { const t = { ...SETTINGS_BASE.tema }; await st().setSettings({ tema: t }); aplicarTema(t); render(); toast('Diseño original de vuelta.'); },
  respaldo: async () => download(`respaldo_patitavet_${hoy()}.json`, await st().exportar(), 'application/json'),
  borrarDemo: () => confirmar('Se borran pacientes, ventas, productos y usuarios de ejemplo. Solo queda tu usuario de Dueño. No se puede deshacer.', async () => { await st().borrarEjemplos({ ...ui.user }); await st().setSettings({ demo: false, clinica: st().settings.clinica === 'Veterinaria Demo' ? 'Mi Veterinaria' : st().settings.clinica }); ui.cart = []; guardarCarrito(); toast('Listo. ¡A llenar tu manada!'); render(); }, 'Borrar todo')
};

export async function finalizarVenta() {
  const c = ui.cobro || { metodo: ui.pago };
  const lineas = ui.cart.map((l) => ({ ...l }));
  for (const l of lineas) if (l.tipo === 'producto') { const p = st().get('productos', l.refId); if (!p || p.stock < l.q) return toast(`No hay suficiente ${l.nombre}.`, 'err'); }
  const subtotal = lineas.reduce((a, l) => a + l.precio * l.q, 0);
  const totalLineas = lineas.reduce((a, l) => a + lineTotal(l), 0);
  const total = totalCobro(totalLineas, c.metodo); const descEf = Math.round((totalLineas - total) * 100) / 100;
  const recibido = c.metodo === 'Efectivo' ? (c.recibido ? Number(c.recibido) : total) : total;
  if (c.metodo === 'Terminal') { const term = terminales().find((x) => x.id === c.terminal) || terminales()[0]; c.termInfo = { terminal: term.nombre, tarjetaTipo: c.tarjetaTipo || '', comision: Math.round(total * (Number(term.comision) || 0)) / 100 }; }
  let comprobante = '';
  if (c.metodo === 'Transferencia' && ui.tmp.comprobante && ui.tmp.comprobante !== '__quitar__') comprobante = await st().guardarImagen(ui.tmp.comprobante);
  const v = {
    id: uid(), fecha: hoy(), hora: ahoraHora(), usuarioId: ui.user.id, pacienteId: ui.ventaCliente || '', pago: c.metodo, cajaId: (cajaAbierta() || {}).id || '',
    pagoDet: { metodo: c.metodo, recibido, cambio: c.metodo === 'Efectivo' ? Math.max(0, recibido - total) : 0, referencia: c.metodo === 'Efectivo' ? '' : (c.referencia || '').trim(), ultimos: c.metodo === 'Terminal' ? (c.ultimos || '').trim() : '', comprobante },
    items: lineas.map(({ tipo, refId, nombre, rubro, q, precio, desc, cat, vacuna, desp, proxima, agendada }) => ({ tipo, refId, nombre, rubro, q, precio: Number(precio) || 0, desc, cat: cat || '', ...(vacuna ? { vacuna: true, proxima: proxima || '', agendada: !!agendada } : {}), ...(desp ? { desp: true } : {}) })),
    subtotal, descuento: subtotal - total, total, ...(descEf ? { descEfectivo: descEf, descEfectivoPct: descEfectivo() } : {}), folioReceta: (c.folio || '').trim(), premios: []
  };
  if (c.termInfo) Object.assign(v.pagoDet, c.termInfo);
  for (const l of lineas) {
    if (l.tipo === 'producto') { const p = st().get('productos', l.refId); p.stock -= l.q; await st().put('productos', p); }
    if (l.esteticaId) { const t = st().get('estetica', l.esteticaId); if (t) { t.cobrado = true; await st().put('estetica', t); } }
  }
  for (const id of [...new Set(lineas.filter((l) => l.cobroId).map((l) => l.cobroId))]) { const x = st().get('cobros', id); if (x) { x.estado = 'cobrado'; x.ventaId = v.id; await st().put('cobros', x); } }
  const p = v.pacienteId && pac(v.pacienteId);
  if (p) {
    p.sellos = p.sellos || {};
    st().all('fidelidad').filter((f) => f.activo).forEach((f) => {
      const n = lineas.filter((l) => f.aplicaA === 'Todo' || l.rubro === f.aplicaA || (l.tipo === 'producto' && (f.aplicaA === 'Productos' || l.cat === f.aplicaA))).reduce((a, l) => a + l.q, 0);
      if (n) { p.sellos[f.id] = (p.sellos[f.id] || 0) + n; if (p.sellos[f.id] >= f.sellos) v.premios.push(`¡${p.mascota} ya tiene premio en su tarjeta de ${f.nombre}: ${f.premio}! Canjéalo en su ficha.`); }
    });
    await st().put('pacientes', p);
    // vacunas o desparasitantes vendidos directo (sin pasar por consulta) quedan aplicados en el expediente
    for (const [k, l] of lineas.entries()) {
      if (l.cobroId || l.aplicada || !(l.vacuna || l.desp)) continue;
      const r = await registrarAplicacion({ pacienteId: p.id, nombre: l.nombre, tipo: l.desp ? 'desp' : 'vacuna', proxima: l.proxima, agendar: !!l.agendar });
      if (r.agendada && v.items[k]) v.items[k].agendada = true;
    }
  }
  await st().put('ventas', v);
  ui.cart = []; ui.ventaCliente = ''; ui.cobro = null; guardarCarrito();
  ui.modal = null; ui.tmp = {};
  refresh();
  modalResultadoVenta(v);
}

export const forms = {
  async paciente(f, form) {
    const id = form.dataset.id;
    if (!telValido(f.telefono)) return toast('El WhatsApp debe tener 10 dígitos, solo números.', 'err');
    const p = id ? pac(id) : { id: uid(), sellos: {}, creado: hoy() };
    Object.assign(p, { mascota: f.mascota.trim(), especie: f.especie, raza: f.raza.trim(), sexo: f.sexo, edad: f.edad.trim(), peso: f.peso.trim(), alergias: f.alergias.trim(), dueno: f.dueno.trim(), telefono: f.telefono.replace(/[^\d+]/g, ''), correo: f.correo.trim(), notas: f.notas.trim(), promos: !!f.promos });
    p.foto = await resolverImagen('foto', p.foto);
    await st().put('pacientes', p);
    if (!id && f.aConsulta) {
      await st().put('turnos', { id: uid(), pacienteId: p.id, tipo: 'Primera vez', motivo: (f.motivo || '').trim() || 'Consulta', vetId: f.vetId || '', estado: 'espera', llegada: new Date().toISOString(), fecha: hoy(), creadoPor: ui.user.id });
      closeModal(); toast(`¡${p.mascota} registrado y en sala de espera!`);
      if (canAccess('consulta')) { ui.screen = 'consulta'; render(); } else refresh();
      return;
    }
    toast(id ? 'Datos actualizados.' : '¡Paciente registrado! Bienvenido a la manada.');
    closeModal(); refresh(); modalPaciente(p.id);
  },
  async turno(f) {
    if (st().all('turnos').some((t) => t.pacienteId === f.pacienteId && t.estado !== 'terminado')) return toast('Ese paciente ya está en la sala de espera.');
    await st().put('turnos', { id: uid(), pacienteId: f.pacienteId, tipo: f.tipo || 'Consulta', motivo: f.motivo.trim() || f.tipo || 'Consulta', vetId: f.vetId || '', estado: 'espera', llegada: new Date().toISOString(), fecha: hoy(), creadoPor: ui.user.id });
    closeModal(); toast('En sala de espera. El veterinario ya lo ve.');
    if (ui.screen !== 'consulta' && canAccess('consulta')) actions.go({ id: 'consulta' }); else refresh();
  },
  async consulta(f, form) {
    if (!telValido(f.telefono)) return toast('El WhatsApp debe tener 10 dígitos, solo números.', 'err');
    const t = st().get('turnos', form.dataset.id); const p = pac(t.pacienteId);
    Object.assign(p, { mascota: f.mascota.trim(), especie: f.especie, raza: f.raza.trim(), sexo: f.sexo, edad: f.edad.trim(), dueno: f.dueno.trim(), telefono: f.telefono.replace(/[^\d+]/g, ''), alergias: f.alergias.trim(), peso: f.peso.trim() || p.peso });
    await st().put('pacientes', p);
    const imagenes = await resolverImagenes('consulta');
    const signos = [f.peso && `Peso ${f.peso} kg`, f.temp && `Temp ${f.temp} °C`, f.fc && `FC ${f.fc}`, f.fr && `FR ${f.fr}`].filter(Boolean).join(' · ');
    const nota = [f.motivo && `Motivo: ${f.motivo}`, signos && `Signos: ${signos}`, f.hallazgos && `Hallazgos: ${f.hallazgos}`, f.diagnostico && `Diagnóstico: ${f.diagnostico}`, f.tratamiento && `Tratamiento: ${f.tratamiento}`].filter(Boolean).join('\n') || 'Consulta sin notas.';
    await st().put('historial', { id: uid(), pacienteId: p.id, fecha: hoy(), hora: ahoraHora(), tipo: 'Consulta', nota, usuarioId: ui.user.id, imagenes, consulta: { motivo: f.motivo, peso: f.peso, temp: f.temp, fc: f.fc, fr: f.fr, hallazgos: f.hallazgos, diagnostico: f.diagnostico, tratamiento: f.tratamiento } });
    const lineas = (ui.cons && ui.cons.turnoId === t.id ? ui.cons.lineas : []).map((l) => ({ ...l }));
    lineas.forEach((l) => ponerPeso(l, pesoPac(p.id)));
    // vacunas aplicadas: quedan en el expediente y, si se pidió, se agenda la siguiente
    for (const l of lineas.filter((x) => x.vacuna || x.desp)) {
      const r = await registrarAplicacion({ pacienteId: p.id, nombre: l.nombre, tipo: l.desp ? 'desp' : 'vacuna', proxima: l.proxima, agendar: !!l.agendar });
      l.aplicada = true; if (r.agendada) l.agendada = true;
    }
    if (lineas.length) await st().put('cobros', { id: uid(), pacienteId: p.id, items: lineas, origen: t.tipo === 'Seguimiento' ? 'Seguimiento' : 'Consulta', usuarioId: ui.user.id, estado: 'pendiente', creado: new Date().toISOString() });
    // seguimiento
    if (f.seguimiento && f.segFecha) {
      p.seguimiento = { fecha: f.segFecha, motivo: (f.segMotivo || '').trim() || (f.diagnostico ? 'Revisión: ' + f.diagnostico.slice(0, 60) : 'Revisión'), desde: hoy() };
      if (f.segCita) await st().put('citas', { id: uid(), pacienteId: p.id, fecha: f.segFecha, hora: '10:00', tipo: 'Seguimiento', motivo: p.seguimiento.motivo, estado: 'Pendiente' });
    } else delete p.seguimiento;
    await st().put('pacientes', p);
    const srvIds = lineas;
    t.estado = 'terminado'; t.fin = new Date().toISOString(); t.vetId = t.vetId || ui.user.id; delete t.borrador;
    await st().put('turnos', t);
    if (t.citaId) { const c = st().get('citas', t.citaId); if (c) { c.estado = 'Atendida'; await st().put('citas', c); } }
    closeModal();
    toast(srvIds.length ? 'Consulta guardada y enviada a caja para cobrar.' : 'Consulta guardada en el expediente.');
    if (f.receta && canAccess('receta')) { ui.recetaPac = p.id; actions.go({ id: 'receta' }); } else refresh();
  },
  async nota(f, form) {
    const imagenes = await resolverImagenes('nota'); ui.tmp.nota = [];
    await st().put('historial', { id: uid(), pacienteId: form.dataset.id, fecha: f.fecha || hoy(), hora: ahoraHora(), tipo: f.tipo, nota: f.nota.trim(), usuarioId: ui.user.id, imagenes });
    toast('Agregado al historial.'); refreshModal();
  },
  async vacuna(f, form) {
    const r = await registrarAplicacion({ pacienteId: form.dataset.id, nombre: f.vacuna, fecha: f.fecha, tipo: f.tipo, lote: f.lote, proxima: f.proxima, agendar: !!f.agendar });
    if (ui.citaAplicar) { const c = st().get('citas', ui.citaAplicar); if (c && c.pacienteId === form.dataset.id && c.estado === 'Pendiente') { c.estado = 'Atendida'; await st().put('citas', c); } ui.citaAplicar = null; }
    toast(r.proxima ? `Registrada. Siguiente: ${r.proxNombre || f.vacuna} el ${fmtFecha(r.proxima)}${r.agendada ? ' (cita agendada)' : ''}.` : 'Registrada.');
    if (form.dataset.close) { closeModal(); refresh(); } else { refreshModal(); refresh(); }
  },
  async cita(f, form) {
    const id = form.dataset.id;
    const c = id ? st().get('citas', id) : { id: uid(), estado: 'Pendiente' };
    Object.assign(c, { pacienteId: f.pacienteId, fecha: f.fecha, hora: f.hora, tipo: f.tipo, motivo: f.motivo.trim() });
    await st().put('citas', c);
    if (!id && c.tipo === 'Vacuna') {
      // marca la vacuna vendida como "ya agendada" para que no se vuelva a pedir
      for (const x of st().all('cobros').filter((o) => o.estado === 'pendiente' && o.pacienteId === c.pacienteId)) if (x.items.some((l) => l.vacuna && !l.agendada)) { x.items.forEach((l) => { if (l.vacuna) l.agendada = true; }); await st().put('cobros', x); }
      for (const v of st().all('ventas').filter((o) => o.pacienteId === c.pacienteId && o.fecha >= addDays(hoy(), -30))) if (v.items.some((l) => l.vacuna && !l.agendada)) { v.items.forEach((l) => { if (l.vacuna) l.agendada = true; }); await st().put('ventas', v); }
      ui.cart.forEach((l) => { if (l.vacuna) l.agendada = true; });
    }
    ui.agendaFecha = c.fecha; closeModal();
    if (ui.screen === 'venta' || ui.screen === 'vacunas' || !canAccess('agenda')) refresh(); else if (ui.screen !== 'agenda') actions.go({ id: 'agenda' }); else refresh();
    toast('Cita agendada. ¡Sin perder la huella!');
  },
  async receta(f) {
    const folio = st().settings.folioReceta || 1;
    const r = { id: uid(), folio, fecha: hoy(), pacienteId: f.pacienteId, usuarioId: ui.user.id, grupo: f.grupo, medicamento: f.medicamento.trim(), presentacion: f.presentacion.trim(), cantidad: f.cantidad.trim(), duracion: f.duracion.trim(), indicaciones: f.indicaciones.trim() };
    await st().put('recetas', r);
    await st().setSettings({ folioReceta: folio + 1 });
    await st().put('historial', { id: uid(), pacienteId: f.pacienteId, fecha: hoy(), hora: ahoraHora(), tipo: 'Receta', nota: `Folio ${folio} · ${r.medicamento} · ${r.cantidad} · ${r.indicaciones}`, usuarioId: ui.user.id });
    ui.recetaPac = '';
    toast(`Receta folio ${folio} guardada.`);
    refresh(); vistaPrevia(recetaHTML(r), { titulo: `Receta folio ${folio}`, archivo: `receta_${folio}` });
  },
  async waTicket(f, form) { if (!/^\d{10}$/.test(f.tel || '')) return toast('El WhatsApp debe tener 10 dígitos, solo números.', 'err'); const v = st().get('ventas', form.dataset.id); abrirEnlace(ticketWA(v, f.tel)); },
  async terminal(f) { const c = Number(f.comision); if (!(c >= 0 && c <= 15)) return toast('La comisión va de 0 a 15%.', 'err'); await st().setSettings({ terminales: [...terminales(), { id: uid(), nombre: f.nombre.trim(), comision: c }] }); toast('Terminal agregada.'); refresh(); },
  async cancelarVenta(f, form) {
    const v = st().get('ventas', form.dataset.id);
    for (const l of v.items) if (l.tipo === 'producto') { const p = st().get('productos', l.refId); if (p) { p.stock += l.q; await st().put('productos', p); } }
    v.cancelada = { fecha: hoy(), motivo: f.motivo.trim(), usuarioId: ui.user.id };
    await st().put('ventas', v); toast('Venta cancelada. El inventario se ajustó.'); closeModal(); refresh(); modalVenta(v.id);
  },
  async asignarPlan(f, form) {
    const p = pac(form.dataset.id); const tipo = form.dataset.tipo; const t = plantillas().find((x) => x.id === f.plan); if (!p || !t) return;
    p.planes = p.planes || {}; p.planes[tipo] = crearPlan(t, f.inicio || hoy()); await st().put('pacientes', p);
    const s = siguiente(p.planes[tipo]);
    if (f.agendar && s) await agendarDosis(p.id, s.nombre, s.fecha < hoy() ? hoy() : s.fecha, tipo, s.id);
    toast(`Plan ${t.titulo} asignado.${s ? ` Primera dosis: ${s.nombre} el ${fmtFecha(s.fecha)}.` : ''}`); modalPaciente(p.id); refresh();
  },
  async planPaciente() {
    leerFilasPlan(); const ed = ui.planEd; const p = pac(ed.id); const pl = p.planes[ed.tipo];
    const previas = Object.fromEntries(pl.dosis.map((d) => [d.id, d]));
    const dosis = ed.dosis.filter((d) => String(d.nombre || '').trim()).map((d) => {
      const o = previas[d.id]; const nueva = { ...d, nombre: d.nombre.trim(), repite: Number(d.repite) || 0, aplicada: d.aplicada || '' };
      // si el MVZ movió la fecha a mano, se queda fija; las que dependen de ella se recorren
      if (!o || (o.fecha !== d.fecha && !d.aplicada)) nueva.fija = true;
      return nueva;
    });
    if (dosis.some((d) => !d.aplicada && !d.fecha)) return toast('Cada dosis pendiente necesita fecha.', 'err');
    pl.dosis = dosis; recalcular(pl); await st().put('pacientes', p);
    await moverCitasPlan(p.id, pl.dosis.filter((d) => !d.aplicada));
    const s = siguiente(pl);
    if (s && st().settings.planAgendar !== false) await agendarDosis(p.id, s.nombre, s.fecha < hoy() ? hoy() : s.fecha, ed.tipo, s.id);
    ui.planEd = null; toast('Plan actualizado.'); modalPaciente(p.id); refresh();
  },
  async plantilla() {
    leerFilasPlan(); const ed = ui.planEd;
    const titulo = String(ed.titulo || '').trim(); if (!titulo) return toast('Ponle nombre al plan.', 'err');
    const dosis = ed.dosis.filter((d) => String(d.nombre || '').trim()).map((d) => ({ nombre: d.nombre.trim(), dias: Math.max(0, Number(d.dias) || 0), repite: Math.max(0, Number(d.repite) || 0) }));
    if (!dosis.length) return toast('Agrega al menos una dosis.', 'err');
    const pl = { id: ed.id || 'pl-' + uid().slice(0, 8), titulo, sub: (ed.sub || '').trim(), tipo: ed.tipo === 'desp' ? 'desp' : 'vacuna', especie: ed.especie || '', dosis };
    const lista = plantillas().slice(); const k = lista.findIndex((x) => x.id === pl.id); if (k >= 0) lista[k] = pl; else lista.push(pl);
    await st().setSettings({ planes: lista }); ui.planEd = null; closeModal(); refresh(); toast('Plan guardado.');
  },
  async transfer(f) {
    const tarjeta = String(f.tarjeta || '').replace(/\D/g, ''); const clabe = String(f.clabe || '').replace(/\D/g, '');
    if (tarjeta && tarjeta.length !== 16) return toast('La tarjeta debe tener 16 dígitos.', 'err');
    if (clabe && clabe.length !== 18) return toast('La CLABE debe tener 18 dígitos.', 'err');
    if (!tarjeta && !clabe) return toast('Escribe la tarjeta o la CLABE.', 'err');
    await st().setSettings({ transfer: { banco: (f.banco || '').trim(), titular: (f.titular || '').trim(), tarjeta, clabe }, msgTransfer: f.msg || MSG_TRANSFER });
    toast('Datos de transferencia guardados.'); refresh();
  },
  async abrirCaja(f) {
    if (cajaAbierta()) return toast('Ya hay un turno abierto.', 'err');
    const fondo = Number(f.fondo); if (!(fondo >= 0)) return toast('Escribe el fondo inicial.', 'err');
    await st().put('cajas', { id: uid(), usuarioId: ui.user.id, abre: new Date().toISOString(), fondo, movs: [] });
    closeModal(); ui.ventaTab = 'vender'; refresh(); toast(`Turno abierto con ${money(fondo)}.`);
  },
  async movCaja(f, form) {
    const c = cajaAbierta(); if (!c) return toast('Abre el turno primero.', 'err');
    const monto = Number(f.monto); if (!(monto > 0)) return toast('Escribe el monto.', 'err');
    const tipo = form.dataset.t === 'salida' ? 'salida' : 'entrada';
    if (tipo === 'salida' && monto > resumenCaja(c).esperado) return toast('No hay tanto efectivo en caja.', 'err');
    c.movs = [...(c.movs || []), { tipo, monto, motivo: f.motivo.trim(), hora: new Date().toISOString(), usuarioId: ui.user.id }];
    await st().put('cajas', c);
    if (tipo === 'salida' && f.gasto) await st().put('gastos', { id: uid(), fecha: hoy(), concepto: f.motivo.trim(), categoria: 'Otros', monto, usuarioId: ui.user.id });
    closeModal(); refresh(); toast(tipo === 'salida' ? 'Salida registrada.' : 'Entrada registrada.');
  },
  async cerrarCaja(f) {
    const c = cajaAbierta(); if (!c) return;
    const contado = Number(f.contado); if (!(contado >= 0)) return toast('Escribe el efectivo contado.', 'err');
    const dejado = Math.min(contado, Math.max(0, Number(f.dejado) || 0));
    Object.assign(c, { cierra: new Date().toISOString(), cerradoPor: ui.user.id, contado, dejado, notas: (f.notas || '').trim() });
    c.resumen = resumenCaja(c); await st().put('cajas', c);
    closeModal(); refresh();
    const d = c.resumen.diferencia; toast(d === 0 ? 'Turno cerrado: la caja cuadró.' : d > 0 ? `Turno cerrado con sobrante de ${money(d)}.` : `Turno cerrado con faltante de ${money(-d)}.`, d < 0 ? 'err' : undefined);
    actions.verCorteCaja({ id: c.id });
  },
  async msgVacuna(f) { await st().setSettings({ msgVacuna: f.msg, ...(f.msgDesp !== undefined ? { msgDesp: f.msgDesp } : {}) }); toast('Mensajes guardados.'); },
  async campana(f) { await st().setSettings({ campana: f.msg }); toast('Campaña guardada.'); refresh(); },
  async entrada(f, form) {
    const p = st().get('productos', form.dataset.id); const q = Number(f.q);
    p.stock += q; await st().put('productos', p);
    if (Number(f.costo) > 0) await st().put('gastos', { id: uid(), fecha: hoy(), concepto: `Compra: ${q} × ${p.nombre}`, categoria: 'Proveedores', monto: Number(f.costo), usuarioId: ui.user.id });
    toast(`Ahora hay ${p.stock} de ${p.nombre}.`); closeModal(); refresh();
  },
  async producto(f, form) {
    const id = form.dataset.id;
    const p = id ? st().get('productos', id) : { id: uid() };
    Object.assign(p, { nombre: f.nombre.trim(), cat: f.cat, grupo: f.grupo, precio: Number(f.precio), costo: Number(f.costo || 0), stock: Number(f.stock), minimo: Number(f.minimo || 0), desc: Math.min(90, Number(f.desc || 0)), activo: !!f.activo, desparasitante: !!f.desparasitante });
    p.foto = await resolverImagen('foto', p.foto);
    await st().put('productos', p); sincronizarPrecios(p); toast('Producto guardado.'); closeModal(); refresh();
  },
  async servicio(f, form) {
    const id = form.dataset.id;
    const s = id ? st().get('servicios', id) : { id: uid() };
    Object.assign(s, { nombre: f.nombre.trim(), precio: Number(f.precio), rubro: (f.rubro || 'Otros').trim(), activo: !!f.activo, variable: !!f.variable, porKg: Number(f.porKg) || 0, horaDesde: f.horaDesde || '', horaHasta: f.horaHasta || '' });
    await st().put('servicios', s); toast('Servicio guardado.'); closeModal(); refresh();
  },
  async fidelidad(f, form) {
    const id = form.dataset.id;
    const x = id ? st().get('fidelidad', id) : { id: uid(), activo: true };
    Object.assign(x, { nombre: f.nombre.trim(), aplicaA: f.aplicaA, sellos: Number(f.sellos), premio: f.premio.trim() });
    await st().put('fidelidad', x); toast('Tarjeta guardada.'); closeModal(); refresh();
  },
  async estetica(f) {
    const s = st().get('servicios', f.servicioId);
    await st().put('estetica', { id: uid(), pacienteId: f.pacienteId, servicioId: f.servicioId, precio: s.precio, etapa: 0, fecha: hoy(), notas: f.notas.trim(), cobrado: false, entregado: false });
    closeModal(); if (ui.screen !== 'estetica') actions.go({ id: 'estetica' }); else refresh();
    toast('¡Recibido! A la bañera.');
  },
  async internar(f) {
    await st().put('internados', { id: uid(), pacienteId: f.pacienteId, jaulaId: f.jaulaId, motivo: f.motivo.trim(), ingreso: f.ingreso || hoy(), alta: '', tratamientos: [], aplicaciones: [], signos: [] });
    await st().put('historial', { id: uid(), pacienteId: f.pacienteId, fecha: f.ingreso || hoy(), hora: ahoraHora(), tipo: 'Hospitalización', nota: 'Ingreso: ' + f.motivo.trim(), usuarioId: ui.user.id });
    closeModal(); if (ui.screen !== 'hospital') actions.go({ id: 'hospital' }); else refresh();
    toast('Paciente internado. Agrega su hoja de tratamiento.');
  },
  async trat(f, form) { const i = st().get('internados', form.dataset.id); i.tratamientos.push({ id: uid(), hora: f.hora, descripcion: f.descripcion.trim() }); await st().put('internados', i); refresh(); },
  async signos(f, form) { const i = st().get('internados', form.dataset.id); i.signos.push({ fecha: hoy(), hora: ahoraHora(), temp: f.temp, fc: f.fc, fr: f.fr, nota: f.nota.trim() }); await st().put('internados', i); toast('Signos registrados.'); refresh(); },
  async alta(f, form) {
    const i = st().get('internados', form.dataset.id);
    const dias = Math.max(1, diffDays(hoy(), i.ingreso) + 1);
    i.alta = hoy(); i.notaAlta = (f.nota || '').trim(); await st().put('internados', i);
    await st().put('historial', { id: uid(), pacienteId: i.pacienteId, fecha: hoy(), hora: ahoraHora(), tipo: 'Alta', nota: `Alta tras ${dias} día(s). ${f.nota || ''}`, usuarioId: ui.user.id });
    if (f.cargo) {
      const hs = st().all('servicios').filter((x) => x.rubro === 'Hospital' && x.activo !== false); const peso = parseFloat(String((pac(i.pacienteId) || {}).peso || '').replace(',', '.'));
      const rango = (x) => { const m = x.nombre.match(/(\d+(?:\.\d+)?)\s*(?:–|-|a)\s*(\d+(?:\.\d+)?)\s*kg/i); if (m) return [Number(m[1]), Number(m[2])]; const n = x.nombre.match(/(\d+(?:\.\d+)?)\s*kg\s*(?:y|o)\s*m[aá]s/i); return n ? [Number(n[1]), Infinity] : null; };
      const s = (peso > 0 && hs.find((x) => { const r = rango(x); return r && peso >= r[0] && peso < r[1]; })) || hs.find((x) => x.id === 's-hosp-dia') || hs[0] || { id: 's-hosp-dia', nombre: 'Hospitalización por día', precio: 600 };
      await st().put('cobros', { id: uid(), pacienteId: i.pacienteId, items: [{ tipo: 'servicio', refId: s.id, nombre: s.nombre, precio: s.precio, q: dias, desc: 0, rubro: 'Hospital' }], origen: 'Hospitalización', usuarioId: ui.user.id, estado: 'pendiente', creado: new Date().toISOString() });
    }
    closeModal(); refresh();
    toast(f.cargo ? 'Alta registrada. El cobro ya está en caja.' : '¡A casa, colita feliz!');
    actions.informe({ id: i.id });
  },
  async gasto(f) { await st().put('gastos', { id: uid(), fecha: f.fecha, concepto: f.concepto.trim(), categoria: f.categoria, monto: Number(f.monto), usuarioId: ui.user.id }); ui.mes = f.fecha.slice(0, 7); closeModal(); toast('Gasto registrado.'); refresh(); },
  async usuario(f, form) {
    const id = form.dataset.id;
    const u = id ? st().get('users', id) : { id: uid(), activo: true, adminAccess: false };
    u.nombre = f.nombre.trim();
    if (u.rol !== 'admin') { u.rol = f.rol || u.rol || 'vet'; u.activo = !!f.activo; if (esDueno()) u.adminAccess = !!f.adminAccess; }
    u.cedula = (f.cedula || '').trim();
    if (f.pin) { if (!/^\d{4,6}$/.test(f.pin)) return toast('El PIN debe tener de 4 a 6 números.'); u.pinHash = await pinHash(u.id, f.pin); u.cambiarPin = false; }
    await st().put('users', u);
    if (ui.user.id === u.id) ui.user = u;
    toast('Usuario guardado.'); closeModal(); render();
  },
  async clinica(f) {
    if (!telValido(f.telefono)) return toast('El teléfono debe tener 10 dígitos, solo números.', 'err');
    const logo = await resolverImagen('logo', st().settings.logo); ui.tmp = {};
    const pct = Number(f.descEfectivo); if (!(pct >= 0 && pct <= 50)) return toast('El descuento en efectivo va de 0 a 50%.', 'err');
    await st().setSettings({ clinica: f.clinica.trim(), telefono: f.telefono.trim(), direccion: f.direccion.trim(), msgCita: f.msgCita, msgListo: f.msgListo, msgTicket: f.msgTicket, logo, mapa: (f.mapa || '').trim(), mapaEnMensajes: !!f.mapaEnMensajes, telReporte: String(f.telReporte || '').replace(/\D/g, '').slice(-10), mvz: (f.mvz || '').trim(), cedulaMvz: (f.cedulaMvz || '').trim(), descEfectivo: pct });
    toast('Ajustes guardados.'); render();
  },
  async pin(f) {
    const { pinCorrecto } = await import('./app.js');
    if (f.actual !== undefined && !(await pinCorrecto(ui.user, f.actual))) return toast('El PIN actual no coincide.');
    if (f.nuevo !== f.conf) return toast('Los PIN no coinciden.');
    if (['1234', '1111', '2222', '0000'].includes(f.nuevo)) return toast('Elige un PIN menos obvio.');
    const u = st().get('users', ui.user.id); u.pinHash = await pinHash(u.id, f.nuevo); u.cambiarPin = false; await st().put('users', u); ui.user = u;
    if (ui.modal) ui.modal.locked = false; closeModal(); toast('PIN actualizado.');
    const { despuesDeEntrar } = await import('./app.js'); despuesDeEntrar();
  }
};

export const changes = {
  ventaCliente: (el) => { ui.ventaCliente = el.value; guardarCarrito(); },
  agendaFecha: (el) => { if (el.value) { ui.agendaFecha = el.value; refresh(); } },
  mes: (el) => { if (el.value) { ui.mes = el.value; refresh(); } },
  contaDesde: (el) => { if (el.value) { ui.contaDesde = el.value; ui.contaHasta = ui.contaHasta || el.value; refresh(); } },
  contaHasta: (el) => { if (el.value) { ui.contaHasta = el.value; ui.contaDesde = ui.contaDesde || el.value; refresh(); } },
  ventasDesde: (el) => { if (el.value) { ui.ventasDesde = el.value; refresh(); } },
  ventasHasta: (el) => { if (el.value) { ui.ventasHasta = el.value; refresh(); } },
  descLinea: (el) => { const l = ui.cart[Number(el.dataset.i)]; if (l) { l.desc = Math.max(0, Math.min(100, Number(el.value) || 0)); guardarCarrito(); refreshPart('cart'); } },
  descProd: async (el) => { const p = st().get('productos', el.dataset.id); p.desc = Math.max(0, Math.min(90, Number(el.value) || 0)); await st().put('productos', p); sincronizarPrecios(p); refresh(); },
  async fondoSubir(el) {
    const file = el.files[0]; el.value = ''; if (!file) return;
    try {
      const datos = await comprimirImagen(file, 1920, 0.82);
      const f = { ...st().settings.fondo }; if (f.img) await st().borrarImagen(f.img).catch(() => {});
      f.img = await st().guardarImagen(datos);
      await st().setSettings({ fondo: f }); toast('Fondo listo. Ajústalo con los controles.'); refresh(); await aplicarFondo(f);
    } catch (e) { toast(e.message, 'err'); }
  },
  fondoGuardar: async (el) => { const f = { ...st().settings.fondo, [el.dataset.fondo]: Number(el.value) }; await st().setSettings({ fondo: f }); aplicarFondo(f); const m = document.querySelector('.fondo-mira'); if (m) { m.style.left = f.x + '%'; m.style.top = f.y + '%'; } },
  horario: async (el) => {
    const [i, k] = el.dataset.horario.split(':'); const h = (st().settings.horario || SETTINGS_BASE.horario).map((x) => x.slice());
    if (k === 'cerrado') { h[i][3] = !el.checked; if (el.checked) { h[i][1] = h[i][1] || '09:00'; h[i][2] = h[i][2] || '18:00'; } } else h[i][k === 'abre' ? 1 : 2] = el.value;
    await st().setSettings({ horario: h }); toast('Horario guardado.'); if (k === 'cerrado') refresh();
  },
  consProx: (el) => { const l = ui.cons && ui.cons.lineas[Number(el.dataset.consProx)]; if (l) l.proxima = el.value; },
  consAgendar: (el) => { const l = ui.cons && ui.cons.lineas[Number(el.dataset.consAgendar)]; if (l) l.agendar = el.checked; },
  importarInventario: async (el) => {
    const f = el.files && el.files[0]; el.value = ''; if (!f || !isAdmin()) return;
    try { const res = analizar(await leerTabla(f)); ui.importInv = res; openModal(() => vistaPreviaHTML(res, f.name), 'wide'); }
    catch (e) { toast(e.message || 'No pude leer el archivo.', 'err'); }
  },
  horarioNota: async (el) => { await st().setSettings({ horarioNota: el.value.trim() }); toast('Horario guardado.'); },
  corteFecha: (el) => { ui.corteFecha = el.value || hoy(); refresh(); },
  temaColorAcento: async (el) => { const t = { ...tema(), acento: el.value }; await st().setSettings({ tema: t }); aplicarTema(t); render(); },
  temaColor: async (el) => { const t = { ...tema(), color: el.value }; await st().setSettings({ tema: t }); aplicarTema(t); render(); },
  async pickImg(el) {
    const key = el.dataset.key; const files = [...el.files]; el.value = '';
    if (!files.length) return;
    try {
      const datos = [];
      for (const f of files.slice(0, 8)) datos.push(await comprimirImagen(f));
      if (key === 'comprobanteVenta') {
        const v = st().get('ventas', ventaAbierta);
        if (!v || !esDueno()) return;
        const viejo = (v.pagoDet || {}).comprobante; v.pagoDet = v.pagoDet || {}; v.pagoDet.comprobante = await st().guardarImagen(datos[0]);
        if (viejo) await st().borrarImagen(viejo).catch(() => {});
        await st().put('ventas', v); toast('Comprobante guardado.'); modalVenta(v.id); return;
      }
      if (el.dataset.multi) ui.tmp[key] = [...(ui.tmp[key] || []), ...datos]; else ui.tmp[key] = datos[0];
      const prev = document.getElementById('prev-' + key);
      if (prev) prev.innerHTML = el.dataset.multi ? ui.tmp[key].map((d) => `<img src="${d}" alt="">`).join('') : `<img src="${datos[0]}" alt="Vista previa">`;
    } catch (e) { toast(e.message, 'err'); }
  },
  restaurar: (el) => {
    const file = el.files[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => confirmar('Se reemplazarán TODOS los datos actuales por los del respaldo.', async () => { try { await st().importar(rd.result); toast('Respaldo restaurado.'); const { logout } = await import('./app.js'); logout(); } catch (e) { toast(e.message, 'err'); } }, 'Restaurar');
    rd.readAsText(file);
    el.value = '';
  }
};

// Campos del panel de cobro: se actualizan mientras se escribe
export function inputCobro(el) {
  if (!ui.cobro) return;
  ui.cobro[el.dataset.cobro] = el.value;
  if (el.dataset.cobro === 'recibido') { const p = document.getElementById('part-cambio'); if (p) p.innerHTML = cambioHTML(); }
}

// Redibuja solo la parte de cobros de la consulta (no borra lo escrito en el formulario)
export function pintarCargos() { const el = document.getElementById('part-cargos'); if (el) el.innerHTML = cargosHTML(); }
export function pintarConsMas() { const el = document.getElementById('part-consmas'); if (el) el.innerHTML = consMasHTML(); }

// Precio y peso editables por línea (canasta "cart:i" o consulta "cons:i")
export function lineaDeClave(k) { const [w, i] = k.split(':'); const arr = w === 'cons' ? (ui.cons ? ui.cons.lineas : []) : ui.cart; return arr[Number(i)]; }
export function cambiarLinea(el) {
  const k = el.dataset.lineaPrecio || el.dataset.lineaKg; const l = lineaDeClave(k); if (!l) return;
  if (el.dataset.lineaKg) {
    l.kg = el.value; const kg = Number(el.value) || 0;
    l.precio = Math.round(kg * l.porKg * 100) / 100;
    const base = l.nombre.replace(/ \([\d.,]+ kg\)$/, ''); l.nombre = kg ? `${base} (${kg} kg)` : base;
  } else l.precio = Math.max(0, Number(el.value) || 0);
  if (k.startsWith('cons:')) pintarCargos(); else { guardarCarrito(); refreshPart('cart'); }
}
