// Importar inventario desde Excel (.xlsx) o CSV, sin librerías externas.
import { esc, money, download } from './util.js';
import { st, CATS } from './core.js';

// ───────── Lectura de archivos ─────────
async function inflar(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}
// Lee un .zip (xlsx) y devuelve { nombre: Uint8Array }
async function leerZip(buf) {
  const u8 = new Uint8Array(buf); const dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('El archivo no es un Excel válido (.xlsx).');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder(); const out = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true); const tam = dv.getUint32(p + 20, true);
    const ln = dv.getUint16(p + 28, true); const le = dv.getUint16(p + 30, true); const lc = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true); const nombre = dec.decode(u8.subarray(p + 46, p + 46 + ln));
    const ini = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    const datos = u8.subarray(ini, ini + tam);
    if (/^xl\/(sharedStrings|workbook|worksheets\/sheet\d+|_rels\/workbook)\.xml(\.rels)?$/.test(nombre) || nombre === 'xl/_rels/workbook.xml.rels') out[nombre] = metodo === 0 ? datos : metodo === 8 ? await inflar(datos) : null;
    p += 46 + ln + le + lc;
  }
  return out;
}
const xml = (bytes) => new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml');
const colIdx = (ref) => { const m = /^([A-Z]+)/.exec(ref || ''); let n = 0; if (!m) return -1; for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
async function filasXlsx(buf) {
  const z = await leerZip(buf);
  const compartidas = z['xl/sharedStrings.xml'] ? [...xml(z['xl/sharedStrings.xml']).getElementsByTagName('si')].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent).join('')) : [];
  // primera hoja según el libro
  let ruta = 'xl/worksheets/sheet1.xml';
  try {
    const wb = xml(z['xl/workbook.xml']); const hoja = wb.getElementsByTagName('sheet')[0];
    const rid = hoja && (hoja.getAttribute('r:id') || hoja.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const rels = xml(z['xl/_rels/workbook.xml.rels']); const r = [...rels.getElementsByTagName('Relationship')].find((x) => x.getAttribute('Id') === rid);
    if (r) { const t = r.getAttribute('Target').replace(/^\/?(xl\/)?/, ''); ruta = 'xl/' + t; }
  } catch (e) { /* hoja 1 */ }
  const hoja = z[ruta] || z[Object.keys(z).find((k) => /worksheets\/sheet\d+\.xml$/.test(k))];
  if (!hoja) throw new Error('No encontré ninguna hoja en el Excel.');
  const filas = [];
  for (const row of xml(hoja).getElementsByTagName('row')) {
    const f = [];
    for (const c of row.getElementsByTagName('c')) {
      const i = colIdx(c.getAttribute('r')); const t = c.getAttribute('t'); const v = c.getElementsByTagName('v')[0];
      let val = '';
      if (t === 's') val = compartidas[Number(v && v.textContent)] ?? '';
      else if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map((x) => x.textContent).join('');
      else if (t === 'b') val = v && v.textContent === '1' ? 'sí' : 'no';
      else val = v ? v.textContent : '';
      f[i >= 0 ? i : f.length] = val;
    }
    filas.push(Array.from(f, (x) => (x == null ? '' : String(x))));
  }
  return filas;
}
function filasCsv(texto) {
  texto = texto.replace(/^﻿/, '');
  const sep = (texto.split('\n')[0].match(/;/g) || []).length > (texto.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const filas = []; let f = []; let c = ''; let q = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (q) { if (ch === '"') { if (texto[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { f.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && texto[i + 1] === '\n') i++; f.push(c); filas.push(f); f = []; c = ''; }
    else c += ch;
  }
  if (c || f.length) { f.push(c); filas.push(f); }
  return filas;
}
export async function leerTabla(file) {
  if (/\.xls$/i.test(file.name)) throw new Error('Guarda el archivo como “Libro de Excel (.xlsx)” o CSV e inténtalo de nuevo.');
  const buf = await file.arrayBuffer();
  const esZip = new Uint8Array(buf.slice(0, 2))[0] === 0x50;
  return esZip ? filasXlsx(buf) : filasCsv(new TextDecoder('utf-8').decode(buf));
}

// ───────── Interpretar columnas ─────────
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const COLUMNAS = {
  clave: ['clave', 'id', 'codigointerno'],
  foto: ['foto', 'numerofoto', 'nofoto', 'numfoto', 'imagen', 'numero', 'no', 'num'],
  nombre: ['nombre', 'producto', 'descripcion', 'articulo'],
  cat: ['categoria', 'cat', 'tipo', 'departamento'],
  precio: ['precio', 'precioventa', 'preciodeventa', 'pventa', 'venta', 'precioalpublico'],
  costo: ['costo', 'preciocompra', 'preciodecompra', 'compra'],
  stock: ['existencia', 'existencias', 'stock', 'cantidad', 'inventario', 'piezas'],
  minimo: ['minimo', 'stockminimo', 'alerta', 'minimoparaalerta'],
  desp: ['desparasitante', 'esdesparasitante', 'desparasitacion']
};
const numero = (v) => { const s = String(v ?? '').replace(/[$\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, ''); if (s === '') return null; const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const siNo = (v) => { const s = norm(v); if (!s) return null; return ['si', 's', 'x', '1', 'true', 'verdadero', 'yes'].includes(s); };
const catDe = (v) => { const s = norm(v); if (!s) return null; return CATS.find((c) => norm(c) === s) || CATS.find((c) => norm(c).startsWith(s) || s.startsWith(norm(c))) || (/medic|farm|antib|vacun|despar|vitam/.test(s) ? 'Farmacia' : /alim|croq|lata|comida|snack|premio/.test(s) ? 'Alimento' : /sham|jab|higien|arena|limp|pulg/.test(s) ? 'Higiene' : /jug/.test(s) ? 'Juguetes' : /acces|collar|corre|plato|cama|ropa/.test(s) ? 'Accesorios' : ''); };

// Devuelve { filas: [{ n, accion, producto, cambios, error, aviso }], resumen }
export function analizar(tabla) {
  const k = tabla.findIndex((f) => f.some((c) => Object.values(COLUMNAS).flat().includes(norm(c))));
  if (k < 0) throw new Error('No encontré los encabezados. La primera fila debe decir Nombre, Precio, Existencia… (descarga la plantilla).');
  const enc = tabla[k].map(norm); const col = {};
  Object.entries(COLUMNAS).forEach(([campo, alias]) => { const i = enc.findIndex((h) => alias.includes(h)); if (i >= 0) col[campo] = i; });
  if (col.nombre == null && col.clave == null && col.foto == null) throw new Error('Falta la columna “Nombre”.');
  const prods = st().all('productos'); const porId = new Map(prods.map((p) => [p.id, p])); const porNombre = new Map(prods.map((p) => [norm(p.nombre), p]));
  const vistos = new Set(); const filas = [];
  tabla.slice(k + 1).forEach((f, j) => {
    const v = (c) => (col[c] != null ? String(f[col[c]] ?? '').trim() : '');
    if (!f.some((x) => String(x || '').trim())) return;
    const r = { n: k + j + 2, cambios: {} };
    const nombre = v('nombre'); const clave = v('clave'); const fotoN = v('foto').replace(/\D/g, '');
    let p = (clave && porId.get(clave)) || (fotoN && porId.get('inv-' + fotoN.padStart(3, '0'))) || (nombre && porNombre.get(norm(nombre))) || null;
    if (nombre) r.cambios.nombre = nombre;
    for (const c of ['precio', 'costo', 'stock', 'minimo']) { const x = numero(v(c)); if (x === null) continue; if (Number.isNaN(x) || x < 0) { r.error = `${c === 'stock' ? 'Existencia' : c[0].toUpperCase() + c.slice(1)} no es un número válido: “${v(c)}”`; } else r.cambios[c] = c === 'stock' || c === 'minimo' ? Math.round(x) : Math.round(x * 100) / 100; }
    const cat = v('cat'); if (cat) { const c = catDe(cat); if (c) r.cambios.cat = c; else { r.cambios.cat = 'Farmacia'; r.aviso = `Categoría “${cat}” no existe; quedará en Farmacia`; } }
    const d = siNo(v('desp')); if (d !== null) r.cambios.desparasitante = d;
    if (p && vistos.has(p.id)) r.error = r.error || 'Producto repetido en el archivo';
    if (!p && !nombre) r.error = r.error || 'Fila sin nombre';
    if (!p && fotoN && !porId.get('inv-' + fotoN.padStart(3, '0'))) r.aviso = r.aviso || `No hay foto ${fotoN}; se creará sin foto`;
    r.producto = p; r.accion = r.error ? 'error' : p ? 'actualizar' : 'nuevo';
    if (p) vistos.add(p.id);
    if (r.accion === 'actualizar' && !Object.keys(r.cambios).some((c) => r.cambios[c] !== (c === 'desparasitante' ? !!p[c] : p[c]))) r.accion = 'igual';
    filas.push(r);
  });
  const cuenta = (a) => filas.filter((x) => x.accion === a).length;
  return { filas, resumen: { nuevo: cuenta('nuevo'), actualizar: cuenta('actualizar'), igual: cuenta('igual'), error: cuenta('error') }, columnas: Object.keys(col) };
}

export async function aplicar(res, uid) {
  let hechos = 0;
  for (const r of res.filas) {
    if (r.accion === 'nuevo') {
      await st().put('productos', { id: uid(), nombre: r.cambios.nombre, cat: r.cambios.cat || 'Farmacia', grupo: '', precio: r.cambios.precio || 0, costo: r.cambios.costo || 0, stock: r.cambios.stock || 0, minimo: r.cambios.minimo || 0, desc: 0, activo: true, ...(r.cambios.desparasitante ? { desparasitante: true } : {}) });
      hechos++;
    } else if (r.accion === 'actualizar') {
      await st().put('productos', { ...r.producto, ...r.cambios }); hechos++;
    }
  }
  return hechos;
}

// Plantilla: CSV con los productos actuales (incluye los pendientes con su número de foto)
export function descargarPlantilla() {
  const cel = (x) => { const s = String(x ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const filas = [['Clave', 'Foto', 'Nombre', 'Categoría', 'Precio', 'Costo', 'Existencia', 'Mínimo', 'Desparasitante']];
  st().all('productos').sort((a, b) => a.id.localeCompare(b.id)).forEach((p) => {
    const m = /^inv-(\d+)$/.exec(p.id);
    filas.push([p.id, m ? m[1] : '', p.nombre, p.cat, p.precio, p.costo || 0, p.stock, p.minimo || 0, p.desparasitante ? 'sí' : 'no']);
  });
  if (filas.length === 1) filas.push(['', '', 'Croquetas adulto 2 kg', 'Alimento', '289', '200', '10', '3', 'no']);
  download('inventario_plantilla.csv', '﻿' + filas.map((f) => f.map(cel).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}

export function vistaPreviaHTML(res, archivo) {
  const { resumen: s, filas } = res;
  const etiqueta = { nuevo: '<span class="badge ok">Nuevo</span>', actualizar: '<span class="badge teal">Actualiza</span>', igual: '<span class="badge">Sin cambios</span>', error: '<span class="badge danger">Error</span>' };
  const muestra = filas.filter((r) => r.accion !== 'igual').slice(0, 80);
  return `<h2>Importar inventario</h2><p class="muted">${esc(archivo)} · ${filas.length} filas</p>
    <div class="grid g4 kpis-imp">${[['Nuevos', s.nuevo], ['Se actualizan', s.actualizar], ['Sin cambios', s.igual], ['Con error', s.error]].map(([t, n]) => `<div class="box"><small class="lbl">${t}</small><b>${n}</b></div>`).join('')}</div>
    ${s.error ? '<p class="hint danger-t">Las filas con error no se importan. Corrígelas en el archivo y vuelve a cargarlo, o importa el resto.</p>' : ''}
    <div class="table-wrap imp-tabla"><table><thead><tr><th>Fila</th><th></th><th>Producto</th><th>Cambios</th></tr></thead><tbody>
    ${muestra.map((r) => `<tr><td>${r.n}</td><td>${etiqueta[r.accion]}</td><td><strong>${esc(r.cambios.nombre || (r.producto && r.producto.nombre) || '—')}</strong>${r.error ? `<small class="block danger-t">${esc(r.error)}</small>` : ''}${r.aviso ? `<small class="block warm-t">${esc(r.aviso)}</small>` : ''}</td><td><small>${[r.cambios.precio != null && 'Precio ' + money(r.cambios.precio), r.cambios.costo != null && 'Costo ' + money(r.cambios.costo), r.cambios.stock != null && 'Existencia ' + r.cambios.stock, r.cambios.minimo != null && 'Mín. ' + r.cambios.minimo, r.cambios.cat, r.cambios.desparasitante && 'Desparasitante'].filter(Boolean).join(' · ')}</small></td></tr>`).join('')}
    </tbody></table></div>${filas.filter((r) => r.accion !== 'igual').length > 80 ? `<p class="hint">Mostrando 80 de ${filas.filter((r) => r.accion !== 'igual').length}.</p>` : ''}
    <p class="hint">Las celdas vacías no borran lo que ya tiene el producto. La existencia se reemplaza por la del archivo.</p>
    <div class="row end"><button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn" data-action="confirmarImport" ${s.nuevo + s.actualizar ? '' : 'disabled'}>Importar ${s.nuevo + s.actualizar} productos</button></div>`;
}
