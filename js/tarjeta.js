// Enviar la tarjeta de fidelidad al cliente: texto para WhatsApp e imagen para compartir.
import { waLink } from './util.js';
import { st, pac, tema, conUbicacion } from './core.js';

export function textoTarjeta(p, f) {
  const n = Math.min((p.sellos || {})[f.id] || 0, f.sellos); const faltan = f.sellos - n;
  const fila = '🐾'.repeat(n) + '⚪'.repeat(faltan);
  return conUbicacion([`¡Hola ${p.dueno || ''}! 🐶🐱`.replace(' !', '!'), `Esta es la tarjeta de *${f.nombre}* de *${p.mascota}* en ${st().settings.clinica}:`, '', fila, `*${n} de ${f.sellos} patitas*`, '',
    faltan ? `Te ${faltan === 1 ? 'falta 1 patita' : `faltan ${faltan} patitas`} para: *${f.premio}*` : `🎉 ¡Ya tiene su premio! *${f.premio}*. Pídelo en tu próxima visita.`].join('\n'));
}
export const waTarjeta = (p, f) => (p.telefono ? waLink(p.telefono, textoTarjeta(p, f)) : '');

function pata(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  const e = (cx, cy, rx, ry) => { ctx.beginPath(); ctx.ellipse(x + cx * r, y + cy * r, rx * r, ry * r, 0, 0, Math.PI * 2); ctx.fill(); };
  e(0, 0.32, 0.52, 0.42); e(-0.58, -0.2, 0.2, 0.26); e(-0.22, -0.52, 0.2, 0.26); e(0.22, -0.52, 0.2, 0.26); e(0.58, -0.2, 0.2, 0.26);
}
const cargar = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); if (/^https?:/.test(src) && !src.startsWith(location.origin)) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

// Imagen 1080×680 con el color de la clínica
export async function imagenTarjeta(p, f, logoSrc) {
  try { return await dibujar(p, f, logoSrc); } catch (e) { return dibujar(p, f, ''); } // si el logo no se puede usar, sin logo
}
async function dibujar(p, f, logoSrc) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 680; const x = c.getContext('2d');
  const t = tema(); const color = t.color || '#0F766E'; const acento = t.acento || '#F59E0B';
  const font = (w, s) => `${w} ${s}px ${t.fuente ? `"${t.fuente}", ` : ''}system-ui, sans-serif`;
  // fondo
  x.fillStyle = color; x.beginPath(); x.roundRect(0, 0, 1080, 680, 48); x.fill();
  x.globalAlpha = 0.08; pata(x, 900, 520, 230, '#FFFFFF'); x.globalAlpha = 1;
  // logo
  const logo = await cargar(logoSrc);
  if (logo) { x.save(); x.beginPath(); x.arc(110, 110, 62, 0, Math.PI * 2); x.fillStyle = '#FFFFFF'; x.fill(); x.clip(); const s = Math.min(124 / logo.width, 124 / logo.height); x.drawImage(logo, 110 - logo.width * s / 2, 110 - logo.height * s / 2, logo.width * s, logo.height * s); x.restore(); }
  const tx = logo ? 196 : 60;
  x.fillStyle = '#FFFFFF'; x.font = font(800, 46); x.fillText(st().settings.clinica || 'Veterinaria', tx, 100, 1080 - tx - 60);
  x.globalAlpha = 0.85; x.font = font(600, 28); x.fillText(`Tarjeta de fidelidad · ${f.nombre}`, tx, 145, 1080 - tx - 60); x.globalAlpha = 1;
  x.font = font(800, 54); x.fillText(p.mascota, 60, 250, 960);
  // patitas
  const n = Math.min((p.sellos || {})[f.id] || 0, f.sellos); const tot = f.sellos;
  const porFila = tot <= 6 ? tot : Math.ceil(tot / 2); const filas = Math.ceil(tot / porFila);
  const paso = Math.min(150, 960 / porFila); const r = Math.min(56, paso * 0.4); const y0 = filas === 1 ? 380 : 340;
  for (let i = 0; i < tot; i++) {
    const col = i % porFila; const fil = Math.floor(i / porFila);
    const cx = 60 + paso / 2 + col * paso; const cy = y0 + fil * (r * 2.4);
    x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.arc(cx, cy, r * 1.05, 0, Math.PI * 2); x.fill();
    if (i < n) pata(x, cx, cy, r * 0.8, i === tot - 1 ? acento : '#FFFFFF');
    else if (i === tot - 1) { x.font = `${Math.round(r * 0.9)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🎁', cx, cy + 2); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; }
  }
  // premio
  const faltan = tot - n;
  x.fillStyle = '#FFFFFF'; x.font = font(700, 32);
  x.fillText(faltan ? `${n} de ${tot} · Te ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`} para: ${f.premio}` : `¡Premio listo! ${f.premio}`, 60, 620, 960);
  return new Promise((ok, mal) => { try { c.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/png'); } catch (e) { mal(e); } });
}

export async function compartirTarjeta(p, f, logoSrc) {
  const blob = await imagenTarjeta(p, f, logoSrc);
  const archivo = new File([blob], `Tarjeta ${p.mascota} ${f.nombre}.png`.replace(/[^\w .-]/g, ''), { type: 'image/png' });
  const texto = textoTarjeta(p, f);
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) { await navigator.share({ files: [archivo], text: texto }); return 'compartida'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = archivo.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'descargada';
}
