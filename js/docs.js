// Documentos: ticket, receta, informe de hospitalización y reportes para el contador.
import { esc, money, fmtFecha, fmtMes, diffDays, hoy, download, csvCell, waLink } from './util.js';
import { st, ui, pac, pacTxt, userBy, lineTotal, jaulaNombre, ventasValidas, fill, img, metodoNombre } from './core.js';

const encabezado = (titulo, sub = '') => {
  const s = st().settings;
  return `<table class="plano"><tr>${s.logo ? `<td style="width:70px">${img(s.logo, 'Logo', 'logo')}</td>` : ''}<td><h1>${esc(s.clinica)}</h1><div class="muted">${esc(s.direccion || '')}${s.telefono ? ' · Tel. ' + esc(s.telefono) : ''}</div></td><td class="r"><b>${esc(titulo)}</b><br><span class="muted">${sub}</span></td></tr></table>`;
};

// ───────── Ticket ─────────
export function ticketHTML(v) {
  const p = pac(v.pacienteId); const u = userBy(v.usuarioId); const s = st().settings; const d = v.pagoDet || {};
  return `<div class="ticket">
    <div class="c">${s.logo ? img(s.logo, 'Logo', 'logo') + '<br>' : ''}<b>${esc(s.clinica)}</b><br>${esc(s.direccion || '')}${s.telefono ? '<br>Tel. ' + esc(s.telefono) : ''}</div><hr>
    Ticket <b>${v.id.slice(0, 8).toUpperCase()}</b><br>${fmtFecha(v.fecha)} ${esc(v.hora)}<br>Atendió: ${esc(u ? u.nombre : '')}${p ? '<br>Cliente: ' + esc(pacTxt(p)) : ''}<hr>
    <table>${v.items.map((l) => `<tr><td>${l.q} × ${esc(l.nombre)}${l.desc ? ` (−${l.desc}%)` : ''}</td><td class="r">${money(lineTotal(l))}</td></tr>`).join('')}</table><hr>
    <table><tr><td>Subtotal</td><td class="r">${money(v.subtotal)}</td></tr>${v.descuento ? `<tr><td>Descuentos</td><td class="r">−${money(v.descuento)}</td></tr>` : ''}<tr><td><b>TOTAL</b></td><td class="r"><b>${money(v.total)}</b></td></tr>
    <tr><td>Pago: ${esc(metodoNombre(v.pago))}</td><td class="r">${d.recibido ? money(d.recibido) : ''}</td></tr>${d.terminal ? `<tr><td colspan="2">${esc(d.terminal)}${d.tarjetaTipo ? ' · ' + esc(d.tarjetaTipo) : ''}</td></tr>` : ''}${v.pago === 'Efectivo' && d.recibido ? `<tr><td>Cambio</td><td class="r">${money(d.cambio || 0)}</td></tr>` : ''}${d.referencia ? `<tr><td colspan="2">Ref.: ${esc(d.referencia)}</td></tr>` : ''}${d.ultimos ? `<tr><td colspan="2">Tarjeta ****${esc(d.ultimos)}</td></tr>` : ''}</table>
    ${v.folioReceta ? `Receta folio ${esc(v.folioReceta)}<br>` : ''}${(v.premios || []).map((x) => `<b>${esc(x)}</b><br>`).join('')}
    ${v.cancelada ? '<hr><b>VENTA CANCELADA</b><br>' : ''}<hr><div class="c">IVA incluido · ¡Gracias por cuidar a tu peludito!</div></div>`;
}
export function ticketTexto(v) {
  const p = pac(v.pacienteId); const s = st().settings; const d = v.pagoDet || {};
  const lineas = v.items.map((l) => `${l.q} x ${l.nombre}${l.desc ? ` (-${l.desc}%)` : ''}: ${money(lineTotal(l))}`);
  return [fill(s.msgTicket, { clinica: s.clinica }), '', `*${s.clinica}*`, `Ticket ${v.id.slice(0, 8).toUpperCase()} · ${fmtFecha(v.fecha)} ${v.hora}`, p ? `Cliente: ${pacTxt(p)}` : '', '', ...lineas, '',
    v.descuento ? `Descuentos: -${money(v.descuento)}` : '', `*Total: ${money(v.total)}*`, `Pago: ${metodoNombre(v.pago)}${d.recibido && v.pago === 'Efectivo' ? ` ${money(d.recibido)} · Cambio ${money(d.cambio || 0)}` : ''}`,
    v.folioReceta ? `Receta folio ${v.folioReceta}` : '', ...(v.premios || []), '', '¡Gracias por cuidar a tu peludito!'].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}
export const ticketWA = (v, tel) => waLink(tel, ticketTexto(v));

// ───────── Receta ─────────
export function recetaHTML(r) {
  const p = pac(r.pacienteId); const u = userBy(r.usuarioId) || {};
  const tit = r.grupo === 'I' ? 'Receta médica cuantificada' : 'Receta médica';
  const hoja = (copia) => `<div class="rx">${encabezado(tit, `Folio ${r.folio} · ${fmtFecha(r.fecha)}${copia ? '<br><b>' + copia + '</b>' : ''}`)}
    <p>MVZ: <b>${esc(u.nombre || '')}</b> · Cédula profesional: <b>${esc(u.cedula || '________')}</b></p>
    <p>Paciente: <b>${esc(p ? p.mascota : '')}</b> · ${esc(p ? p.especie : '')}${p && p.raza ? ' · ' + esc(p.raza) : ''}${p && p.edad ? ' · ' + esc(p.edad) : ''}${p && p.peso ? ' · ' + esc(p.peso) + ' kg' : ''}<br>Propietario: ${esc(p ? p.dueno : '')}</p>
    <div class="cuerpo"><p><b>Rx</b> ${esc(r.medicamento)}${r.presentacion ? ' · ' + esc(r.presentacion) : ''}</p><p>Cantidad: <b>${esc(r.cantidad)}</b>${r.duracion ? ' · Duración: ' + esc(r.duracion) : ''}</p><p>Indicaciones: ${esc(r.indicaciones)}</p></div>
    <table class="plano"><tr><td>Grupo ${r.grupo} · NOM-064-ZOO-2000</td><td class="r"><br>______________________<br>Firma del MVZ</td></tr></table></div>`;
  return `<div class="doc">${r.grupo === 'I' ? hoja('ORIGINAL') + '<div class="salto"></div>' + hoja('COPIA') : hoja('')}</div>`;
}

// ───────── Informe de hospitalización ─────────
export function informeHTML(i) {
  const p = pac(i.pacienteId) || {}; const fin = i.alta || hoy();
  const dias = Math.max(1, diffDays(fin, i.ingreso) + 1);
  const trat = i.tratamientos.slice().sort((a, b) => a.hora.localeCompare(b.hora));
  const apl = i.aplicaciones.slice().sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const nombreT = (id) => (i.tratamientos.find((t) => t.id === id) || { descripcion: 'Tratamiento retirado' }).descripcion;
  return `<div class="doc">${encabezado('Informe de hospitalización', `Emitido ${fmtFecha(hoy())}`)}
    <h2>Paciente</h2>
    <table><tr><th>Mascota</th><td>${esc(p.mascota || '')}</td><th>Especie / raza</th><td>${esc(p.especie || '')}${p.raza ? ' · ' + esc(p.raza) : ''}</td></tr>
    <tr><th>Edad / sexo</th><td>${esc(p.edad || '—')}${p.sexo ? ' · ' + esc(p.sexo) : ''}</td><th>Peso</th><td>${p.peso ? esc(p.peso) + ' kg' : '—'}</td></tr>
    <tr><th>Propietario</th><td>${esc(p.dueno || '')}</td><th>Teléfono</th><td>${esc(p.telefono || '—')}</td></tr>
    <tr><th>Alergias</th><td colspan="3">${esc(p.alergias || 'Sin alergias registradas')}</td></tr></table>
    <h2>Estancia</h2>
    <table><tr><th>Ingreso</th><td>${fmtFecha(i.ingreso)}</td><th>${i.alta ? 'Alta' : 'Estado'}</th><td>${i.alta ? fmtFecha(i.alta) : 'Internado'}</td></tr>
    <tr><th>Días</th><td>${dias}</td><th>Jaula</th><td>${esc(jaulaNombre(i.jaulaId))}</td></tr>
    <tr><th>Motivo / diagnóstico</th><td colspan="3">${esc(i.motivo)}</td></tr>${i.notaAlta ? `<tr><th>Indicaciones de alta</th><td colspan="3">${esc(i.notaAlta)}</td></tr>` : ''}</table>
    <h2>Plan de tratamiento</h2>
    ${trat.length ? `<table><tr><th>Hora</th><th>Medicamento / indicación</th></tr>${trat.map((t) => `<tr><td>${esc(t.hora)}</td><td>${esc(t.descripcion)}</td></tr>`).join('')}</table>` : '<p class="muted">Sin tratamientos registrados.</p>'}
    <h2>Aplicaciones registradas</h2>
    ${apl.length ? `<table><tr><th>Fecha</th><th>Hora</th><th>Tratamiento</th><th>Aplicó</th></tr>${apl.map((a) => `<tr><td>${fmtFecha(a.fecha)}</td><td>${esc(a.hora)}</td><td>${esc(nombreT(a.tratId))}</td><td>${esc((userBy(a.usuarioId) || {}).nombre || '')}</td></tr>`).join('')}</table>` : '<p class="muted">Sin aplicaciones registradas.</p>'}
    <h2>Signos vitales</h2>
    ${i.signos.length ? `<table><tr><th>Fecha</th><th>Hora</th><th>Temp. °C</th><th>FC</th><th>FR</th><th>Nota</th></tr>${i.signos.map((s) => `<tr><td>${fmtFecha(s.fecha)}</td><td>${esc(s.hora)}</td><td>${esc(s.temp)}</td><td>${esc(s.fc)}</td><td>${esc(s.fr)}</td><td>${esc(s.nota)}</td></tr>`).join('')}</table>` : '<p class="muted">Sin registros.</p>'}
    <br><table class="plano"><tr><td></td><td class="r"><br><br>______________________<br>Médico veterinario responsable</td></tr></table></div>`;
}

// ───────── Contabilidad ─────────
export function datosRango(desde, hasta) {
  const enRango = (f) => f >= desde && f <= hasta;
  const ventas = ventasValidas().filter((v) => enRango(v.fecha));
  const gastos = st().all('gastos').filter((g) => enRango(g.fecha));
  const rubros = {}; const pagos = {}; const cats = {};
  ventas.forEach((v) => { v.items.forEach((l) => { rubros[l.rubro] = (rubros[l.rubro] || 0) + lineTotal(l); }); pagos[v.pago] = (pagos[v.pago] || 0) + v.total; });
  gastos.forEach((g) => { cats[g.categoria] = (cats[g.categoria] || 0) + Number(g.monto); });
  const conComision = ventas.filter((v) => (v.pagoDet || {}).comision > 0);
  const comisiones = conComision.reduce((a, v) => a + v.pagoDet.comision, 0);
  if (comisiones) cats['Comisiones de terminal'] = comisiones;
  const ingresos = ventas.reduce((a, v) => a + v.total, 0);
  const egresos = gastos.reduce((a, g) => a + Number(g.monto), 0) + comisiones;
  const movs = [
    ...ventas.map((v) => ({ fecha: v.fecha, hora: v.hora, concepto: `Venta ${v.id.slice(0, 6).toUpperCase()} · ${pacTxt(pac(v.pacienteId))}`, tipo: 'Ingreso', categoria: [...new Set(v.items.map((l) => l.rubro))].join(', '), pago: v.pago, monto: v.total, id: v.id, kind: 'venta' })),
    ...gastos.map((g) => ({ fecha: g.fecha, hora: '', concepto: g.concepto, tipo: 'Egreso', categoria: g.categoria, pago: '', monto: Number(g.monto), id: g.id, kind: 'gasto' })),
    ...conComision.map((v) => ({ fecha: v.fecha, hora: v.hora, concepto: `Comisión ${v.pagoDet.terminal || 'terminal'} · ticket ${v.id.slice(0, 6).toUpperCase()}`, tipo: 'Egreso', categoria: 'Comisiones de terminal', pago: '', monto: v.pagoDet.comision, id: v.id, kind: 'comision' }))
  ].sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  return { ventas, gastos, rubros, pagos, ingresos, egresos, cats, movs };
}
export const datosMes = (mes) => datosRango(mes + '-01', mes + '-31');

function xmlEsc(s) { return String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])); }
function hojaXML(nombre, filas) {
  return `<Worksheet ss:Name="${xmlEsc(nombre)}"><Table>${filas.map((f, i) => `<Row>${f.map((c) => (typeof c === 'number' ? `<Cell${i === 0 ? ' ss:StyleID="h"' : ' ss:StyleID="m"'}><Data ss:Type="Number">${c}</Data></Cell>` : `<Cell${i === 0 ? ' ss:StyleID="h"' : ''}><Data ss:Type="String">${xmlEsc(c)}</Data></Cell>`)).join('')}</Row>`).join('')}</Table></Worksheet>`;
}
const r2 = (n) => Math.round(n * 100) / 100;
const filasDetalle = (ventas) => {
  const out = [['Fecha', 'Hora', 'Ticket', 'Cliente', 'Concepto', 'Rubro', 'Cantidad', 'Precio unitario', 'Descuento %', 'Importe', 'Forma de pago', 'Referencia', 'Atendió']];
  ventas.forEach((v) => v.items.forEach((l) => out.push([v.fecha, v.hora, v.id.slice(0, 8).toUpperCase(), pacTxt(pac(v.pacienteId)), l.nombre, l.rubro, l.q, r2(l.precio), l.desc || 0, r2(lineTotal(l)), v.pago, (v.pagoDet || {}).referencia || '', (userBy(v.usuarioId) || {}).nombre || ''])));
  return out;
};
export function exportarContador(formato) {
  const d = datosMes(ui.mes); const s = st().settings;
  const egresos = [['Fecha', 'Concepto', 'Categoría', 'Monto']].concat(d.movs.filter((m) => m.tipo === 'Egreso').map((m) => [m.fecha, m.concepto, m.categoria, r2(m.monto)]));
  const resumen = [['Concepto', 'Monto'], ['Clínica: ' + s.clinica, ''], ['Periodo: ' + fmtMes(ui.mes), ''], ['Ingresos totales', r2(d.ingresos)], ...Object.entries(d.rubros).map(([k, v]) => ['  Ingresos · ' + k, r2(v)]), ['Egresos totales', r2(d.egresos)], ...Object.entries(d.cats).map(([k, v]) => ['  Egresos · ' + k, r2(v)]), ['Utilidad', r2(d.ingresos - d.egresos)], ...Object.entries(d.pagos).map(([k, v]) => ['Cobrado en ' + k, r2(v)])];
  const base = `contabilidad_${ui.mes}_${s.clinica.replace(/[^\wÁÉÍÓÚáéíóúÑñ]+/g, '_')}`;
  if (formato === 'csv') {
    const filas = [['Fecha', 'Tipo', 'Concepto', 'Categoría o rubro', 'Forma de pago', 'Monto']].concat(d.movs.map((m) => [m.fecha, m.tipo, m.concepto, m.categoria, m.pago, r2(m.tipo === 'Egreso' ? -m.monto : m.monto)]));
    download(base + '.csv', '﻿' + filas.map((f) => f.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
    return base + '.csv';
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#CCFBF1" ss:Pattern="Solid"/></Style><Style ss:ID="m"><NumberFormat ss:Format="#,##0.00"/></Style></Styles>${hojaXML('Resumen', resumen)}${hojaXML('Ingresos detalle', filasDetalle(d.ventas))}${hojaXML('Egresos', egresos)}</Workbook>`;
  download(base + '.xls', xml, 'application/vnd.ms-excel');
  return base + '.xls';
}
export function exportarVentas(ventas, desde, hasta) {
  const filas = filasDetalle(ventas);
  const nombre = `ventas_${desde}_a_${hasta}.csv`;
  download(nombre, '﻿' + filas.map((f) => f.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  return nombre;
}
