// Documentos: ticket, receta, informe de hospitalización y reportes para el contador.
import { esc, money, fmtFecha, fmtMes, diffDays, hoy, addDays, download, csvCell, waLink } from './util.js';
import { st, ui, pac, pacTxt, userBy, lineTotal, jaulaNombre, ventasValidas, fill, img, metodoNombre, conUbicacion } from './core.js';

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
    <table><tr><td>Subtotal</td><td class="r">${money(v.subtotal)}</td></tr>${v.descuento ? `<tr><td>Descuentos${v.descEfectivo ? ` (incl. ${v.descEfectivoPct}% pago en efectivo)` : ''}</td><td class="r">−${money(v.descuento)}</td></tr>` : ''}<tr><td><b>TOTAL</b></td><td class="r"><b>${money(v.total)}</b></td></tr>
    <tr><td>Pago: ${esc(metodoNombre(v.pago))}</td><td class="r">${d.recibido ? money(d.recibido) : ''}</td></tr>${d.terminal ? `<tr><td colspan="2">${esc(d.terminal)}${d.tarjetaTipo ? ' · ' + esc(d.tarjetaTipo) : ''}</td></tr>` : ''}${v.pago === 'Efectivo' && d.recibido ? `<tr><td>Cambio</td><td class="r">${money(d.cambio || 0)}</td></tr>` : ''}${d.referencia ? `<tr><td colspan="2">Ref.: ${esc(d.referencia)}</td></tr>` : ''}${d.ultimos ? `<tr><td colspan="2">Tarjeta ****${esc(d.ultimos)}</td></tr>` : ''}</table>
    ${v.folioReceta ? `Receta folio ${esc(v.folioReceta)}<br>` : ''}${(v.premios || []).map((x) => `<b>${esc(x)}</b><br>`).join('')}
    ${v.cancelada ? '<hr><b>VENTA CANCELADA</b><br>' : ''}<hr><div class="c">IVA incluido · ¡Gracias por cuidar a tu peludito!${horarioTexto() ? '<br>' + esc(horarioTexto()) : ''}${st().settings.mapa ? '<br>Ubicación: ' + esc(st().settings.mapa.replace(/^https?:\/\//, '')) : ''}</div></div>`;
}
export function ticketTexto(v) {
  const p = pac(v.pacienteId); const s = st().settings; const d = v.pagoDet || {};
  const lineas = v.items.map((l) => `${l.q} x ${l.nombre}${l.desc ? ` (-${l.desc}%)` : ''}: ${money(lineTotal(l))}`);
  return [fill(s.msgTicket, { clinica: s.clinica }), '', `*${s.clinica}*`, `Ticket ${v.id.slice(0, 8).toUpperCase()} · ${fmtFecha(v.fecha)} ${v.hora}`, p ? `Cliente: ${pacTxt(p)}` : '', '', ...lineas, '',
    v.descuento ? `Descuentos: -${money(v.descuento)}` : '', `*Total: ${money(v.total)}*`, `Pago: ${metodoNombre(v.pago)}${d.recibido && v.pago === 'Efectivo' ? ` ${money(d.recibido)} · Cambio ${money(d.cambio || 0)}` : ''}`,
    v.folioReceta ? `Receta folio ${v.folioReceta}` : '', ...(v.premios || []), ...(p ? st().all('fidelidad').filter((f) => f.activo && ((p.sellos || {})[f.id] || 0) > 0).map((f) => { const n = Math.min(p.sellos[f.id], f.sellos); return `🐾 Tarjeta ${f.nombre}: ${'🐾'.repeat(n)}${'⚪'.repeat(f.sellos - n)} ${n} de ${f.sellos}${n >= f.sellos ? ' · ¡premio listo!' : ''}`; }) : []), '', '¡Gracias por cuidar a tu peludito!'].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}
export const ticketWA = (v, tel) => waLink(tel, conUbicacion(ticketTexto(v)));

// ───────── Receta ─────────
// Horario en texto corto: "Lun a Sáb 09:00–18:00 · Dom 09:00–17:00"
export function horarioTexto() {
  const h = st().settings.horario || []; if (!h.length) return '';
  const ab = (d) => d.slice(0, 3);
  const grupos = [];
  h.forEach(([dia, a, c, cerrado]) => { const k = cerrado ? 'Cerrado' : `${a}–${c}`; const g = grupos[grupos.length - 1]; if (g && g.k === k) g.fin = dia; else grupos.push({ k, ini: dia, fin: dia }); });
  const base = grupos.map((g) => `${ab(g.ini)}${g.fin !== g.ini ? ' a ' + ab(g.fin) : ''} ${g.k}`).join(' · ');
  const nota = String(st().settings.horarioNota || '').trim();
  return nota ? `${base} · ${nota}` : base;
}
const PATA = (c, o = 1) => `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g fill="${c}" opacity="${o}"><ellipse cx="50" cy="66" rx="26" ry="21"/><ellipse cx="21" cy="40" rx="10" ry="13"/><ellipse cx="39" cy="24" rx="10" ry="13"/><ellipse cx="61" cy="24" rx="10" ry="13"/><ellipse cx="79" cy="40" rx="10" ry="13"/></g></svg>`;
// Hoja de receta con la imagen de la clínica: encabezado con logo, MVZ, cédula y "Veterinaria …"
function hojaReceta({ titulo, folio = '', fecha = '', copia = '', mvz = '', cedula = '', paciente = null, cuerpo = '', grupo = '' }) {
  const s = st().settings; const c = (s.tema && s.tema.color) || '#0F766E';
  const lin = (et, val = '') => `<div class="rxv-campo"><span>${et}</span><b>${val || '&nbsp;'}</b></div>`;
  return `<div class="rxv" style="--rx:${c}">
    <div class="rxv-marca">${PATA(c, 0.06)}</div>
    <div class="rxv-head"><div class="rxv-logo">${s.logo ? img(s.logo, 'Logo', 'logo') : `<span class="rxv-pata">${PATA('#FFFFFF')}</span>`}</div>
      <div class="rxv-tit"><div class="rxv-clinica">${esc(s.clinica)}</div><div class="rxv-mvz">${esc(mvz) || '&nbsp;'}</div><div class="rxv-ced">${cedula ? 'Cédula profesional ' + esc(cedula) : 'Cédula profesional ______________'}</div></div>
      <div class="rxv-folio"><b>${esc(titulo)}</b>${folio ? `<br>Folio <b>${esc(String(folio))}</b>` : '<br>Folio ________'}${copia ? `<br><b>${esc(copia)}</b>` : ''}</div></div>
    <div class="rxv-datos">${lin('Fecha', fecha)}${lin('Paciente', paciente ? esc(paciente.mascota) : '')}${lin('Especie / raza', paciente ? esc(paciente.especie || '') + (paciente.raza ? ' · ' + esc(paciente.raza) : '') : '')}${lin('Edad', paciente ? esc(paciente.edad || '') : '')}${lin('Peso', paciente && paciente.peso ? esc(paciente.peso) + ' kg' : '')}${lin('Propietario', paciente ? esc(paciente.dueno || '') : '')}</div>
    <div class="rxv-cuerpo"><div class="rxv-rx">Rx</div>${cuerpo || '<div class="rxv-lineas">' + '<i></i>'.repeat(9) + '</div>'}</div>
    <div class="rxv-pie"><div class="rxv-firma">__________________________<br>Firma del MVZ</div><div class="rxv-info">${grupo ? `Grupo ${esc(grupo)} · NOM-064-ZOO-2000<br>` : ''}${esc(s.direccion || '')}${s.telefono ? (s.direccion ? ' · ' : '') + 'Tel. ' + esc(s.telefono) : ''}${horarioTexto() ? '<br>' + esc(horarioTexto()) : ''}${s.mapa ? '<br>Ubicación: ' + esc(s.mapa.replace(/^https?:\/\//, '')) : ''}</div></div>
  </div>`;
}
export function recetaHTML(r) {
  const p = pac(r.pacienteId); const u = userBy(r.usuarioId) || {}; const s = st().settings;
  const mvz = u.cedula ? u.nombre : (s.mvz || u.nombre || ''); const ced = u.cedula || s.cedulaMvz || '';
  const tit = r.grupo === 'I' ? 'Receta cuantificada' : 'Receta médica';
  const cuerpo = `<p class="rxv-med"><b>${esc(r.medicamento)}</b>${r.presentacion ? ' · ' + esc(r.presentacion) : ''}</p><p>Cantidad: <b>${esc(r.cantidad)}</b>${r.duracion ? ' · Duración: <b>' + esc(r.duracion) + '</b>' : ''}</p><p>Indicaciones: ${esc(r.indicaciones)}</p>`;
  const hoja = (copia) => hojaReceta({ titulo: tit, folio: r.folio, fecha: fmtFecha(r.fecha), copia, mvz, cedula: ced, paciente: p, cuerpo, grupo: r.grupo });
  return `<div class="doc">${r.grupo === 'I' ? hoja('ORIGINAL') + '<div class="salto"></div>' + hoja('COPIA') : hoja('')}</div>`;
}
// Recetario en blanco para imprimir y llenar a mano (2 por hoja carta, con línea de corte)
export function recetarioBlancoHTML() {
  const s = st().settings;
  const h = () => hojaReceta({ titulo: 'Receta médica', mvz: s.mvz || '', cedula: s.cedulaMvz || '' });
  return `<div class="doc recetario">${h()}<div class="corte">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>${h()}</div>`;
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
// Periodo elegido en Contabilidad: hoy, ayer, semana, mes o rango de fechas
export const PERIODOS_CONTA = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['semana', 'Esta semana'], ['mes', 'Mes'], ['rango', 'Otras fechas']];
export function contaRango() {
  const h = hoy(); const per = ui.contaPer || 'mes';
  if (per === 'hoy') return { desde: h, hasta: h, etiqueta: 'Hoy · ' + fmtFecha(h), clave: h };
  if (per === 'ayer') { const a = addDays(h, -1); return { desde: a, hasta: a, etiqueta: 'Ayer · ' + fmtFecha(a), clave: a }; }
  if (per === 'semana') { const dow = (new Date(h + 'T12:00:00').getDay() + 6) % 7; const l = addDays(h, -dow); return { desde: l, hasta: h, etiqueta: `Semana · ${fmtFecha(l)} al ${fmtFecha(h)}`, clave: `${l}_a_${h}` }; }
  if (per === 'rango') {
    let d = ui.contaDesde || h; let a = ui.contaHasta || h; if (a < d) [d, a] = [a, d];
    return { desde: d, hasta: a, etiqueta: d === a ? fmtFecha(d) : `${fmtFecha(d)} al ${fmtFecha(a)}`, clave: d === a ? d : `${d}_a_${a}` };
  }
  return { desde: ui.mes + '-01', hasta: ui.mes + '-31', etiqueta: fmtMes(ui.mes), clave: ui.mes };
}
export function datosPeriodo() { const r = contaRango(); return { ...datosRango(r.desde, r.hasta), ...r }; }
// Totales por día dentro del periodo (más reciente primero)
export function porDia(d) {
  const dias = {};
  d.movs.forEach((m) => { const x = dias[m.fecha] || (dias[m.fecha] = { fecha: m.fecha, ingresos: 0, egresos: 0, n: 0 }); if (m.tipo === 'Egreso') x.egresos += m.monto; else { x.ingresos += m.monto; x.n++; } });
  return Object.values(dias).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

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
  const d = datosPeriodo(); const s = st().settings;
  const egresos = [['Fecha', 'Concepto', 'Categoría', 'Monto']].concat(d.movs.filter((m) => m.tipo === 'Egreso').map((m) => [m.fecha, m.concepto, m.categoria, r2(m.monto)]));
  const resumen = [['Concepto', 'Monto'], ['Clínica: ' + s.clinica, ''], ['Periodo: ' + d.etiqueta, ''], ['Ingresos totales', r2(d.ingresos)], ...Object.entries(d.rubros).map(([k, v]) => ['  Ingresos · ' + k, r2(v)]), ['Egresos totales', r2(d.egresos)], ...Object.entries(d.cats).map(([k, v]) => ['  Egresos · ' + k, r2(v)]), ['Utilidad', r2(d.ingresos - d.egresos)], ...Object.entries(d.pagos).map(([k, v]) => ['Cobrado en ' + k, r2(v)])];
  const base = `contabilidad_${d.clave}_${s.clinica.replace(/[^\wÁÉÍÓÚáéíóúÑñ]+/g, '_')}`;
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
