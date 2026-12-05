// Utilidades generales de PatitaVet
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const money = (n) => { const v = Number(n || 0); return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hoy = () => isoDate(new Date());
export const ahoraHora = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDate(d); };
export const diffDays = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 86400000);
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fmtFecha = (iso) => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MESES[m - 1]} ${y}`; };
export const fmtMes = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MESES_L[m - 1]} ${y}`; };
export const fmtFechaLarga = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

export async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const pinHash = (userId, pin) => sha256(`patitavet:${userId}:${pin}`);

export const initials = (nombre) => String(nombre || '?').replace(/^(Dra?\.|Sra?\.|Lic\.)\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

// Teléfono a enlace de WhatsApp (México por defecto)
export function waLink(tel, texto) {
  let d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 10) d = '52' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(texto || '')}`;
}

export function download(nombre, contenido, tipo) {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo || 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export const csvCell = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

// Patita estilo sticker (contorno + relleno)
const TOES = '<ellipse cx="26" cy="41" rx="7.5" ry="9.5" transform="rotate(-25 26 41)"/><ellipse cx="40" cy="26" rx="7.5" ry="9.5" transform="rotate(-8 40 26)"/><ellipse cx="60" cy="26" rx="7.5" ry="9.5" transform="rotate(8 60 26)"/><ellipse cx="74" cy="41" rx="7.5" ry="9.5" transform="rotate(25 74 41)"/><path d="M50 50 C62 50 73 62 73 71 C73 79 64 80 50 77 C36 80 27 79 27 71 C27 62 38 50 50 50Z"/>';
const VAR = { '#0F766E': 'var(--teal)', '#115E59': 'var(--teal-d)', '#E6F4F1': 'var(--teal-l)', '#CCFBF1': 'var(--teal-xl)', '#F2F8F5': 'var(--bg)', '#CFE3DC': 'var(--line)' };
const RING = { ...VAR, '#FFFFFF': 'var(--card)' };
export function patita(tone = '#0F766E', ring = '#FFFFFF', size = 32, cls = '') {
  const t = VAR[tone] || tone; const r = RING[ring] || ring;
  return `<svg class="patita ${cls}" width="${size}" height="${size}" viewBox="4 2 92 92" aria-hidden="true" focusable="false"><g style="fill:${t};stroke:${t}" stroke-width="16" stroke-linejoin="round">${TOES}</g><g style="fill:${r};stroke:${r}" stroke-width="7" stroke-linejoin="round">${TOES}</g><g style="fill:${t}">${TOES}</g></svg>`;
}

export const icon = {
  menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  download: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  wa: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1.2-1.2 2 1-.4 1.7c-3.6.3-8.2-4.3-7.9-7.9L10.1 7l1 2z"/></svg>',
  print: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V3h10v6M7 18H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/></svg>',
  camera: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  word: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M9 11l1.5 6L12 13l1.5 4L15 11"/></svg>',
  plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  logout: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>'
};

// Mezcla dos colores hex (t = 0 → a, t = 1 → b)
export function mezclar(a, b, t) {
  const p = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const x = p(a); const y = p(b);
  return '#' + x.map((v, i) => Math.round(v * (1 - t) + y[i] * t).toString(16).padStart(2, '0')).join('');
}

// Reduce una foto a máx. `max` px y la convierte a JPEG (pesa ~100 KB)
export async function comprimirImagen(file, max = 1200, calidad = 0.8) {
  if (!file || !file.type.startsWith('image/')) throw new Error('El archivo no es una imagen.');
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch (e) { throw new Error('No se pudo leer la imagen. Usa una foto JPG o PNG.'); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', calidad);
}

// Almacén de imágenes en el navegador (IndexedDB: aguanta mucho más que localStorage)
export const idb = {
  _db: null,
  abrir() {
    if (this._db) return this._db;
    this._db = new Promise((res, rej) => {
      const r = indexedDB.open('patitavet-imagenes', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('imgs');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return this._db;
  },
  async _tx(modo, fn) { const db = await this.abrir(); return new Promise((res, rej) => { const t = db.transaction('imgs', modo); const s = t.objectStore('imgs'); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); },
  get(k) { return this._tx('readonly', (s) => s.get(k)); },
  set(k, v) { return this._tx('readwrite', (s) => s.put(v, k)); },
  del(k) { return this._tx('readwrite', (s) => s.delete(k)); },
  async todo() {
    const db = await this.abrir();
    return new Promise((res, rej) => {
      const out = {}; const t = db.transaction('imgs', 'readonly'); const r = t.objectStore('imgs').openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error);
    });
  }
};
