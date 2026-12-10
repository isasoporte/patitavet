// Caja: abrir y cerrar turno, entradas y salidas de efectivo, corte del turno y corte del día.
import { esc, money, hoy, fmtFecha, icon } from './util.js';
import { st, ui, userBy, ventasValidas, metodoNombre, isAdmin, toggleBtn } from './core.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const cajaAbierta = () => st().all('cajas').find((c) => !c.cierra) || null;
export const ultimaCaja = () => st().all('cajas').filter((c) => c.cierra).sort((a, b) => (b.cierra || '').localeCompare(a.cierra || ''))[0] || null;
const hhmm = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : '');
const fechaDe = (iso) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const metodoDe = (v) => (v.pago === 'Tarjeta' ? 'Terminal' : v.pago || 'Efectivo');

// Totales de un grupo de ventas (las canceladas se cuentan aparte)
export function totales(ventas) {
  const val = ventas.filter((v) => !v.cancelada); const can = ventas.filter((v) => v.cancelada);
  const porMetodo = { Efectivo: 0, Terminal: 0, Transferencia: 0 };
  const porUsuario = {}; const porRubro = {};
  let descuentos = 0; let comisiones = 0; let descEf = 0;
  val.forEach((v) => {
    const m = metodoDe(v); porMetodo[m] = r2((porMetodo[m] || 0) + v.total);
    const u = (userBy(v.usuarioId) || {}).nombre || '—'; porUsuario[u] = r2((porUsuario[u] || 0) + v.total);
    descuentos += Number(v.descuento) || 0; descEf += Number(v.descEfectivo) || 0; comisiones += Number((v.pagoDet || {}).comision) || 0;
    // el ingreso por categoría se reparte en proporción al total cobrado (incluye descuentos)
    const bruto = v.items.reduce((a, l) => a + l.precio * l.q * (1 - (l.desc || 0) / 100), 0) || 1;
    v.items.forEach((l) => { const k = l.tipo === 'producto' ? (l.cat || 'Productos') : (l.rubro || 'Servicios'); porRubro[k] = r2((porRubro[k] || 0) + (l.precio * l.q * (1 - (l.desc || 0) / 100)) * (v.total / bruto)); });
  });
  return { n: val.length, total: r2(val.reduce((a, v) => a + v.total, 0)), porMetodo, porUsuario, porRubro, descuentos: r2(descuentos), descEf: r2(descEf), comisiones: r2(comisiones), canceladas: { n: can.length, total: r2(can.reduce((a, v) => a + v.total, 0)) } };
}

export const ventasDeCaja = (c) => st().all('ventas').filter((v) => v.cajaId === c.id);
export function resumenCaja(c) {
  const t = totales(ventasDeCaja(c));
  const movs = c.movs || [];
  const entradas = r2(movs.filter((m) => m.tipo === 'entrada').reduce((a, m) => a + m.monto, 0));
  const salidas = r2(movs.filter((m) => m.tipo === 'salida').reduce((a, m) => a + m.monto, 0));
  const esperado = r2((Number(c.fondo) || 0) + t.porMetodo.Efectivo + entradas - salidas);
  return { ...t, entradas, salidas, esperado, diferencia: c.contado != null && c.contado !== '' ? r2(Number(c.contado) - esperado) : null };
}

// ───────── Pantalla (pestaña Caja en Venta) ─────────
const fila = (a, b, cls = '') => `<div class="sum ${cls}"><span>${a}</span><b>${b}</b></div>`;
function bloqueMetodos(t) {
  return Object.entries(t.porMetodo).map(([m, v]) => fila(metodoNombre(m), money(v))).join('');
}
export function barraCajaHTML() {
  const c = cajaAbierta();
  if (!c) return `<div class="caja-barra cerrada"><span class="grow"><b>La caja está cerrada.</b> Abre el turno para que las ventas cuenten en el corte.</span><button class="btn sm" data-action="abrirCaja">Abrir turno</button></div>`;
  const r = resumenCaja(c);
  return `<div class="caja-barra"><span class="grow"><b>Turno abierto</b> por ${esc((userBy(c.usuarioId) || {}).nombre || '—')} desde las ${hhmm(c.abre)} · ${r.n} venta${r.n === 1 ? '' : 's'} · Efectivo en caja ${money(r.esperado)}</span><button class="btn sm ghost" data-action="ventaTab" data-id="caja">Ver caja</button></div>`;
}
export function cajaTabHTML() {
  const c = cajaAbierta();
  const fecha = ui.corteFecha || hoy();
  const dia = st().all('cajas').filter((x) => fechaDe(x.abre) === fecha || (x.cierra && fechaDe(x.cierra) === fecha)).sort((a, b) => (b.abre || '').localeCompare(a.abre || ''));
  let turno;
  if (c) {
    const r = resumenCaja(c);
    turno = `<div class="card stack"><div class="card-h"><h3>Turno abierto</h3><span class="badge ok">Abierto</span></div>
      <p class="muted">Abrió ${esc((userBy(c.usuarioId) || {}).nombre || '—')} el ${fmtFecha(fechaDe(c.abre))} a las ${hhmm(c.abre)}.</p>
      <div class="caja-sum">${fila('Fondo inicial', money(c.fondo))}${fila(`Ventas (${r.n})`, money(r.total), 'strong')}${bloqueMetodos(r)}${fila('Entradas de efectivo', '+' + money(r.entradas))}${fila('Salidas de efectivo', '−' + money(r.salidas))}${fila('Efectivo que debe haber en caja', money(r.esperado), 'total')}</div>
      ${(c.movs || []).length ? `<details><summary>Entradas y salidas (${c.movs.length})</summary>${c.movs.map((m) => `<div class="sum"><span>${hhmm(m.hora)} · ${esc(m.motivo)}</span><b class="${m.tipo === 'salida' ? 'danger-t' : 'ok-t'}">${m.tipo === 'salida' ? '−' : '+'}${money(m.monto)}</b></div>`).join('')}</details>` : ''}
      <div class="row wrap"><button class="btn ghost sm" data-action="movCaja" data-t="entrada">+ Entrada de efectivo</button><button class="btn ghost sm" data-action="movCaja" data-t="salida">− Salida de efectivo</button><button class="btn ghost sm" data-action="verCorteCaja" data-id="${c.id}">Corte parcial</button><span class="grow"></span><button class="btn" data-action="cerrarCaja">Cerrar turno</button></div></div>`;
  } else {
    const u = ultimaCaja();
    turno = `<div class="card stack"><div class="card-h"><h3>Caja cerrada</h3></div><p class="muted">Abre el turno al empezar el día con el efectivo que hay en caja (fondo).${u ? ` El turno anterior dejó ${money(u.dejado ?? u.contado ?? 0)}.` : ''}</p><button class="btn self-start" data-action="abrirCaja">Abrir turno</button></div>`;
  }
  const td = totales(ventasValidas().filter((v) => v.fecha === fecha).concat(st().all('ventas').filter((v) => v.cancelada && v.fecha === fecha)));
  const gastos = st().all('gastos').filter((g) => g.fecha === fecha); const tg = r2(gastos.reduce((a, g) => a + g.monto, 0));
  const corte = `<div class="card stack"><div class="card-h"><h3>Corte del día</h3><input class="input w-auto" type="date" value="${fecha}" max="${hoy()}" data-change="corteFecha" aria-label="Fecha del corte"></div>
    <div class="grid g4 kpis-imp">${[['Ventas', td.n], ['Ingresos', money(td.total)], ['Gastos', money(tg)], ['Queda', money(td.total - tg - td.comisiones)]].map(([a, b]) => `<div class="box"><small class="lbl">${a}</small><b>${b}</b></div>`).join('')}</div>
    <div class="grid g2"><div class="caja-sum"><h4>Por forma de pago</h4>${bloqueMetodos(td)}${td.comisiones ? fila('Comisión de terminal', '−' + money(td.comisiones)) : ''}${td.descuentos ? fila('Descuentos dados', money(td.descuentos)) : ''}${td.canceladas.n ? fila(`Canceladas (${td.canceladas.n})`, money(td.canceladas.total), 'danger-t') : ''}</div>
    <div class="caja-sum"><h4>Por categoría</h4>${Object.entries(td.porRubro).sort((a, b) => b[1] - a[1]).map(([k, v]) => fila(esc(k), money(v))).join('') || '<p class="hint">Sin ventas.</p>'}</div></div>
    ${Object.keys(td.porUsuario).length > 1 ? `<div class="caja-sum"><h4>Por persona</h4>${Object.entries(td.porUsuario).map(([k, v]) => fila(esc(k), money(v))).join('')}</div>` : ''}
    ${dia.length ? `<div class="caja-sum"><h4>Turnos del día</h4>${dia.map((x) => { const r = resumenCaja(x); return `<div class="sum"><span>${esc((userBy(x.usuarioId) || {}).nombre || '—')} · ${hhmm(x.abre)}–${x.cierra ? hhmm(x.cierra) : 'abierto'}${x.cierra && r.diferencia != null ? ` · ${r.diferencia === 0 ? 'cuadró' : r.diferencia > 0 ? 'sobrante ' + money(r.diferencia) : 'faltante ' + money(-r.diferencia)}` : ''}</span><button class="link sm" data-action="verCorteCaja" data-id="${x.id}">Ver corte</button></div>`; }).join('')}</div>` : ''}
    <div class="row wrap"><a class="btn sm wa" href="${waReporteDia(fecha)}" target="_blank" rel="noopener">${icon.wa} Enviar reporte al dueño</a><button class="btn ghost sm" data-action="imprimirCorteDia">Imprimir corte del día</button></div>
    ${!telDueno() && isAdmin() ? '<p class="hint">Agrega el WhatsApp del dueño en Ajustes › Clínica y cobros para que el reporte le llegue directo.</p>' : ''}</div>`;
  const ajustes = isAdmin() ? `<div class="card stack sm"><div class="row"><div class="grow"><strong>Pedir turno abierto para cobrar</strong><small class="muted block">Si está activo, no se puede cobrar con la caja cerrada</small></div>${toggleBtn(!!st().settings.exigirCaja, 'toggleExigirCaja', {})}</div></div>` : '';
  return `<div class="grid g300">${turno}${corte}</div>${ajustes}`;
}

// ───────── Documentos ─────────
const encab = (titulo, sub) => { const s = st().settings; return `<div class="c"><b>${esc(s.clinica)}</b><br>${esc(titulo)}<br><small>${sub}</small></div><hr>`; };
const lin = (a, b, bold) => `<tr><td>${bold ? '<b>' + a + '</b>' : a}</td><td class="r">${bold ? '<b>' + b + '</b>' : b}</td></tr>`;
export function corteCajaHTML(c) {
  const r = resumenCaja(c); const u = userBy(c.usuarioId) || {}; const uc = userBy(c.cerradoPor) || {};
  return `<div class="ticket">${encab(c.cierra ? 'Corte de caja' : 'Corte parcial de caja', `${fmtFecha(fechaDe(c.abre))} · ${hhmm(c.abre)}–${c.cierra ? hhmm(c.cierra) : 'en curso'}`)}
    <table>${lin('Abrió', esc(u.nombre || '—'))}${c.cierra ? lin('Cerró', esc(uc.nombre || '—')) : ''}${lin('Fondo inicial', money(c.fondo))}</table><hr>
    <table>${lin(`Ventas (${r.n})`, money(r.total), true)}${Object.entries(r.porMetodo).map(([m, v]) => lin(metodoNombre(m), money(v))).join('')}${r.comisiones ? lin('Comisión terminal', '−' + money(r.comisiones)) : ''}${r.descuentos ? lin('Descuentos', money(r.descuentos)) : ''}${r.canceladas.n ? lin(`Canceladas (${r.canceladas.n})`, money(r.canceladas.total)) : ''}</table><hr>
    <table>${lin('Fondo', money(c.fondo))}${lin('+ Ventas en efectivo', money(r.porMetodo.Efectivo))}${lin('+ Entradas', money(r.entradas))}${lin('− Salidas', money(r.salidas))}${lin('Efectivo esperado', money(r.esperado), true)}${c.cierra ? lin('Efectivo contado', money(c.contado)) + lin(r.diferencia === 0 ? 'Diferencia' : r.diferencia > 0 ? 'Sobrante' : 'Faltante', money(Math.abs(r.diferencia || 0)), true) + (c.dejado != null ? lin('Se deja en caja', money(c.dejado)) + lin('Se retira', money(r2(c.contado - c.dejado))) : '') : ''}</table>
    ${(c.movs || []).length ? `<hr><table>${c.movs.map((m) => lin(`${hhmm(m.hora)} ${esc(m.motivo)}`, (m.tipo === 'salida' ? '−' : '+') + money(m.monto))).join('')}</table>` : ''}
    ${Object.keys(r.porRubro).length ? `<hr><table>${Object.entries(r.porRubro).sort((a, b) => b[1] - a[1]).map(([k, v]) => lin(esc(k), money(v))).join('')}</table>` : ''}
    ${c.notas ? `<hr><div>${esc(c.notas)}</div>` : ''}
    <br><br><div class="c">__________________________<br>Firma de quien entrega</div></div>`;
}
export function corteDiaHTML(fecha) {
  const td = totales(st().all('ventas').filter((v) => v.fecha === fecha));
  const gastos = st().all('gastos').filter((g) => g.fecha === fecha); const tg = r2(gastos.reduce((a, g) => a + g.monto, 0));
  const cajas = st().all('cajas').filter((x) => fechaDe(x.abre) === fecha);
  return `<div class="ticket">${encab('Corte del día', fmtFecha(fecha))}
    <table>${lin(`Ventas (${td.n})`, money(td.total), true)}${Object.entries(td.porMetodo).map(([m, v]) => lin(metodoNombre(m), money(v))).join('')}${td.comisiones ? lin('Comisión terminal', '−' + money(td.comisiones)) : ''}${td.descuentos ? lin('Descuentos', money(td.descuentos)) : ''}${td.canceladas.n ? lin(`Canceladas (${td.canceladas.n})`, money(td.canceladas.total)) : ''}</table><hr>
    <table>${Object.entries(td.porRubro).sort((a, b) => b[1] - a[1]).map(([k, v]) => lin(esc(k), money(v))).join('')}</table>
    ${Object.keys(td.porUsuario).length ? `<hr><table>${Object.entries(td.porUsuario).map(([k, v]) => lin(esc(k), money(v))).join('')}</table>` : ''}
    <hr><table>${gastos.map((g) => lin(esc(g.concepto), '−' + money(g.monto))).join('')}${lin('Gastos del día', '−' + money(tg), true)}${lin('Queda', money(td.total - tg - td.comisiones), true)}</table>
    ${cajas.length ? `<hr><table>${cajas.map((x) => { const r = resumenCaja(x); return lin(`Turno ${esc((userBy(x.usuarioId) || {}).nombre || '')} ${hhmm(x.abre)}–${x.cierra ? hhmm(x.cierra) : '…'}`, x.cierra && r.diferencia != null ? (r.diferencia === 0 ? 'cuadró' : (r.diferencia > 0 ? '+' : '−') + money(Math.abs(r.diferencia))) : 'abierto'); }).join('')}</table>` : ''}</div>`;
}
export function corteTexto(c) {
  const r = resumenCaja(c); const s = st().settings;
  return [`*Corte de caja · ${s.clinica}*`, `${fmtFecha(fechaDe(c.abre))} · ${hhmm(c.abre)}–${c.cierra ? hhmm(c.cierra) : 'en curso'} · ${(userBy(c.usuarioId) || {}).nombre || ''}`, '',
    `Ventas (${r.n}): *${money(r.total)}*`, ...Object.entries(r.porMetodo).map(([m, v]) => `• ${metodoNombre(m)}: ${money(v)}`), '',
    `Fondo: ${money(c.fondo)} · Entradas: ${money(r.entradas)} · Salidas: ${money(r.salidas)}`, `Efectivo esperado: *${money(r.esperado)}*`,
    ...(c.cierra ? [`Efectivo contado: ${money(c.contado)}`, r.diferencia === 0 ? '✅ La caja cuadró' : r.diferencia > 0 ? `⬆️ Sobrante: ${money(r.diferencia)}` : `⚠️ Faltante: ${money(-r.diferencia)}`] : []),
    ...(c.notas ? ['', `Notas: ${c.notas}`] : [])].join('\n');
}

// ───────── Reporte diario de ventas para el dueño (WhatsApp) ─────────
export function telDueno() {
  const s = st().settings; const t = String(s.telReporte || '').replace(/\D/g, '');
  if (t.length >= 10) return t.slice(-10);
  const d = st().all('users').find((u) => u.activo !== false && (u.esDueno || u.rol === 'admin') && String(u.telefono || '').replace(/\D/g, '').length >= 10);
  return d ? String(d.telefono).replace(/\D/g, '').slice(-10) : '';
}
export function reporteDiaTexto(fecha) {
  const s = st().settings; const ventas = st().all('ventas').filter((v) => v.fecha === fecha); const td = totales(ventas);
  const gastos = st().all('gastos').filter((g) => g.fecha === fecha); const tg = r2(gastos.reduce((a, g) => a + g.monto, 0));
  const cajas = st().all('cajas').filter((x) => fechaDe(x.abre) === fecha);
  const top = {}; ventas.filter((v) => !v.cancelada).forEach((v) => v.items.forEach((l) => { top[l.nombre] = (top[l.nombre] || 0) + l.q; }));
  const topL = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return [`📊 *Reporte de ventas · ${s.clinica}*`, fmtFecha(fecha), '',
    `💰 Ventas: *${money(td.total)}* (${td.n} venta${td.n === 1 ? '' : 's'})`,
    ...Object.entries(td.porMetodo).filter(([, v]) => v).map(([m, v]) => `   • ${metodoNombre(m)}: ${money(v)}`),
    ...(td.comisiones ? [`   • Comisión de terminal: −${money(td.comisiones)}`] : []),
    ...(td.descuentos ? [`🏷️ Descuentos: ${money(td.descuentos)}`] : []),
    ...(td.canceladas.n ? [`❌ Canceladas: ${td.canceladas.n} (${money(td.canceladas.total)})`] : []),
    `🧾 Gastos: ${money(tg)}`, `✅ Queda: *${money(td.total - tg - td.comisiones)}*`,
    ...(Object.keys(td.porRubro).length ? ['', '*Por categoría*', ...Object.entries(td.porRubro).sort((a, b) => b[1] - a[1]).map(([k, v]) => `   • ${k}: ${money(v)}`)] : []),
    ...(Object.keys(td.porUsuario).length > 1 ? ['', '*Por persona*', ...Object.entries(td.porUsuario).map(([k, v]) => `   • ${k}: ${money(v)}`)] : []),
    ...(topL.length ? ['', '*Lo más vendido*', ...topL.map(([k, n]) => `   • ${k} × ${n}`)] : []),
    ...(cajas.length ? ['', '*Turnos de caja*', ...cajas.map((x) => { const r = resumenCaja(x); return `   • ${(userBy(x.usuarioId) || {}).nombre || ''} ${hhmm(x.abre)}–${x.cierra ? hhmm(x.cierra) : 'abierto'}: ${x.cierra && r.diferencia != null ? (r.diferencia === 0 ? 'cuadró' : r.diferencia > 0 ? 'sobrante ' + money(r.diferencia) : 'faltante ' + money(-r.diferencia)) : 'sin cerrar'}`; })] : [])].join('\n');
}
export function waReporteDia(fecha) {
  const tel = telDueno(); const t = encodeURIComponent(reporteDiaTexto(fecha));
  return tel ? `https://wa.me/52${tel}?text=${t}` : `https://wa.me/?text=${t}`;
}
