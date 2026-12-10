// Planes de vacunación y desparasitación.
// Plantilla (Ajustes de la clínica, la edita el MVZ):
//   { id, titulo, sub, tipo: 'vacuna' | 'desp', especie, dosis: [{ nombre, dias, repite }] }
//   dias = días después de la dosis anterior; repite = refuerzo cada N días (0 = no se repite)
// Plan del paciente (p.planes[tipo]):
//   { planId, titulo, dosis: [{ id, nombre, dias, desde, repite, fecha, aplicada }] }
//   desde = id de la dosis de la que se cuentan los días; al aplicar una dosis se recorren las siguientes.
import { esc, uid, hoy, addDays, diffDays, fmtFecha, waLink } from './util.js';
import { st, pac, fill, conUbicacion } from './core.js';

export const TIPOS_PLAN = { vacuna: 'Vacunación', desp: 'Desparasitación' };

export const PLANES_BASE = [
  { id: 'pl-cachorro', titulo: 'Cachorro', sub: 'Perro desde 6 semanas', tipo: 'vacuna', especie: 'Perro', dosis: [{ nombre: 'Parvovirus', dias: 0, repite: 0 }, { nombre: 'Séxtuple', dias: 21, repite: 0 }, { nombre: 'Séxtuple', dias: 21, repite: 365 }, { nombre: 'Antirrábica', dias: 21, repite: 365 }] },
  { id: 'pl-gatito', titulo: 'Gatito', sub: 'Gato desde 8 semanas', tipo: 'vacuna', especie: 'Gato', dosis: [{ nombre: 'Triple felina', dias: 0, repite: 0 }, { nombre: 'Triple felina', dias: 21, repite: 365 }, { nombre: 'Antirrábica', dias: 21, repite: 365 }] },
  { id: 'pl-perro-adulto', titulo: 'Perro adulto', sub: 'Refuerzos cada año', tipo: 'vacuna', especie: 'Perro', dosis: [{ nombre: 'Séxtuple', dias: 0, repite: 365 }, { nombre: 'Antirrábica', dias: 0, repite: 365 }] },
  { id: 'pl-gato-adulto', titulo: 'Gato adulto', sub: 'Refuerzos cada año', tipo: 'vacuna', especie: 'Gato', dosis: [{ nombre: 'Triple felina', dias: 0, repite: 365 }, { nombre: 'Antirrábica', dias: 0, repite: 365 }] },
  { id: 'pl-desp-cachorro', titulo: 'Desparasitación cachorro', sub: 'Cachorros y gatitos', tipo: 'desp', especie: '', dosis: [{ nombre: 'Desparasitación', dias: 0, repite: 0 }, { nombre: 'Desparasitación', dias: 15, repite: 0 }, { nombre: 'Desparasitación', dias: 15, repite: 0 }, { nombre: 'Desparasitación', dias: 30, repite: 90 }] },
  { id: 'pl-desp-adulto', titulo: 'Desparasitación adulto', sub: 'Cada 3 meses', tipo: 'desp', especie: '', dosis: [{ nombre: 'Desparasitación', dias: 0, repite: 90 }] }
];

export const plantillas = () => { const p = st().settings.planes; return Array.isArray(p) && p.length && p[0].dosis && !Array.isArray(p[0].dosis[0]) ? p : PLANES_BASE; };

// ───────── Nombres ─────────
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\bvacuna\b|\bvac\.?\b|\baplicacion\b/g, '').replace(/[^a-z0-9]/g, '');
export const tipoDe = (nombre) => (/despar|antiparasit/i.test(String(nombre || '')) ? 'desp' : 'vacuna');
// La dosis del plan "Rabia" coincide con "Vacuna Rabia" pero no con "Séxtuple + Rabia"
const coincide = (aplicada, dosis) => { const a = norm(aplicada); const d = norm(dosis); return !!a && !!d && (a === d || a.includes(d)); };

// ───────── Plan del paciente ─────────
const ancla = (pl, d) => pl.dosis.find((x) => x.id === d.desde);
export function recalcular(pl) {
  // en orden: cada dosis pendiente se cuenta desde la aplicación (o fecha) de su ancla
  for (let k = 0; k < pl.dosis.length; k++) {
    const d = pl.dosis[k]; if (d.aplicada || d.fija) continue;
    const a = ancla(pl, d); if (!a) continue;
    d.fecha = addDays(a.aplicada || a.fecha, Number(d.dias) || 0);
  }
  return pl;
}
export function crearPlan(plantilla, inicio = hoy()) {
  const pl = { planId: plantilla.id, titulo: plantilla.titulo, dosis: [] };
  plantilla.dosis.forEach((t, k) => { const prev = pl.dosis[k - 1]; pl.dosis.push({ id: uid(), nombre: t.nombre, dias: Number(t.dias) || 0, repite: Number(t.repite) || 0, desde: prev ? prev.id : '', fecha: prev ? addDays(prev.fecha, Number(t.dias) || 0) : inicio, aplicada: '' }); });
  return pl;
}
export const pendientes = (pl) => (pl ? pl.dosis.filter((d) => !d.aplicada).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')) : []);
export const siguiente = (pl) => pendientes(pl)[0] || null;

// Marca una aplicación en el plan y recorre las fechas. Devuelve { dosis, siguiente, movidas } o null si no corresponde.
export function aplicarEnPlan(pl, nombre, fecha, tipo) {
  if (!pl) return null;
  const pend = pendientes(pl);
  const d = pend.find((x) => coincide(nombre, x.nombre)) || (tipo === 'desp' ? pend[0] : null);
  if (!d) return null;
  const antes = Object.fromEntries(pl.dosis.map((x) => [x.id, x.fecha]));
  d.aplicada = fecha; d.fija = false;
  if (d.repite > 0 && !pl.dosis.some((x) => !x.aplicada && x.refuerzoDe === d.id)) pl.dosis.push({ id: uid(), nombre: d.nombre, dias: d.repite, repite: d.repite, desde: d.id, refuerzoDe: d.id, fecha: addDays(fecha, d.repite), aplicada: '' });
  // las dosis que no tienen ancla (primera) y siguen pendientes se quedan donde están
  recalcular(pl);
  const movidas = pl.dosis.filter((x) => !x.aplicada && antes[x.id] && antes[x.id] !== x.fecha);
  return { dosis: d, siguiente: siguiente(pl), movidas };
}

// ¿Esta línea de cobro (vacuna o desparasitante) entra en el plan del paciente? Ajusta su próxima fecha.
export function ajustarLineaPlan(l, pacienteId) {
  const p = pac(pacienteId); if (!p || !(l.vacuna || l.desp)) return l;
  const tipo = l.desp ? 'desp' : 'vacuna';
  const pl = p.planes && p.planes[tipo]; if (!pl) return l;
  const copia = JSON.parse(JSON.stringify(pl));
  const r = aplicarEnPlan(copia, l.nombre, hoy(), tipo);
  if (r) { l.enPlan = true; l.proxima = r.siguiente ? r.siguiente.fecha : ''; l.proxNombre = r.siguiente ? r.siguiente.nombre : ''; }
  return l;
}

// ───────── Recordatorios ─────────
// Siguiente dosis de cada plan + próximas fechas sueltas (pacientes sin plan de ese tipo)
export function proximasAplicaciones() {
  const out = [];
  const conPlan = new Set();
  st().all('pacientes').forEach((p) => {
    Object.entries(p.planes || {}).forEach(([tipo, pl]) => {
      if (!pl) return; conPlan.add(p.id + '|' + tipo);
      const s = siguiente(pl);
      if (s && s.fecha) out.push({ id: `plan:${p.id}:${tipo}`, pacienteId: p.id, vacuna: s.nombre, proxima: s.fecha, tipo, plan: pl.titulo, dosisId: s.id });
    });
  });
  const ult = {};
  st().all('vacunas').forEach((v) => {
    const k = v.pacienteId + '|' + norm(v.vacuna);
    if (!ult[k] || (v.fecha || '') > (ult[k].fecha || '')) ult[k] = v;
  });
  Object.values(ult).forEach((v) => {
    const tipo = v.tipo || tipoDe(v.vacuna);
    if (v.proxima && pac(v.pacienteId) && !conPlan.has(v.pacienteId + '|' + tipo)) out.push({ ...v, vacuna: v.proxNombre || v.vacuna, tipo });
  });
  // Citas de vacuna o desparasitación ya agendadas: la fecha de la cita manda sobre la calculada
  st().all('citas').filter((c) => c.tipo === 'Vacuna' && c.estado === 'Pendiente' && c.fecha && pac(c.pacienteId)).forEach((c) => {
    const tipo = /^desparasit/i.test(c.motivo || '') ? 'desp' : 'vacuna';
    const nombre = String(c.motivo || '').replace(/^(Vacuna|Desparasitación|Refuerzo)\s*:\s*/i, '').split(' · ')[0] || (tipo === 'desp' ? 'Desparasitación' : 'Vacuna');
    const k = out.findIndex((x) => x.pacienteId === c.pacienteId && x.tipo === tipo);
    if (k >= 0 && out[k].proxima === c.fecha) { out[k].citaId = c.id; return; }
    const item = { id: 'cita:' + c.id, citaId: c.id, pacienteId: c.pacienteId, vacuna: k >= 0 ? out[k].vacuna : nombre, proxima: c.fecha, tipo, cita: true };
    if (k >= 0 && !out[k].plan) out[k] = item; else out.push(item);
  });
  return out;
}

export function vacunasPendientes() {
  const r = st().settings.recordatorios || {};
  return proximasAplicaciones().map((v) => ({ ...v, dias: diffDays(v.proxima, hoy()) }))
    .filter((v) => (v.dias < 0 && r.tarde && v.dias >= -60) || (v.dias === 0 && r.dia) || (v.dias === 1 && (r.a1 || r.a7)) || (v.dias > 1 && v.dias <= 7 && r.a7))
    .sort((a, b) => a.dias - b.dias);
}
export function mensajeAviso(v) {
  const p = pac(v.pacienteId); const s = st().settings;
  const plantilla = v.tipo === 'desp' ? (s.msgDesp || MSG_DESP) : s.msgVacuna;
  return conUbicacion(fill(plantilla, { dueno: p.dueno, mascota: p.mascota, vacuna: v.vacuna, fecha: fmtFecha(v.proxima), clinica: s.clinica }));
}
export const MSG_DESP = '¡Hola {dueno}! A {mascota} le toca su desparasitación ({vacuna}) el {fecha}. ¿Le apartamos su lugar? Responde SÍ y lo agendamos. — {clinica}';

export function textoPlan(p, tipo) {
  const pl = p.planes && p.planes[tipo]; if (!pl) return '';
  const lineas = pl.dosis.slice().sort((a, b) => ((a.aplicada || a.fecha) || '').localeCompare((b.aplicada || b.fecha) || ''))
    .map((d) => (d.aplicada ? `✅ ${d.nombre}: aplicada el ${fmtFecha(d.aplicada)}` : `📅 ${d.nombre}: ${fmtFecha(d.fecha)}`));
  return [`Hola ${p.dueno}, este es el plan de ${TIPOS_PLAN[tipo].toLowerCase()} de ${p.mascota} en ${st().settings.clinica}:`, '', ...lineas, '', 'Te avisaremos antes de cada fecha. ¡Gracias por cuidarlo!'].join('\n');
}
export const waPlan = (p, tipo) => waLink(p.telefono, textoPlan(p, tipo));

// ───────── Vista en el expediente ─────────
export function planPacienteHTML(p, tipo, puedeEditar) {
  const pl = p.planes && p.planes[tipo];
  const nombre = TIPOS_PLAN[tipo];
  if (!pl) return puedeEditar ? `<button type="button" class="btn sm ghost self-start" data-action="asignarPlan" data-id="${p.id}" data-tipo="${tipo}">+ Plan de ${nombre.toLowerCase()}</button>` : '';
  const sig = siguiente(pl);
  const filas = pl.dosis.slice().sort((a, b) => ((a.aplicada || a.fecha) || '').localeCompare((b.aplicada || b.fecha) || '')).map((d) => {
    if (d.aplicada) return `<li class="ok"><span>✓</span><b>${esc(d.nombre)}</b><small>aplicada ${fmtFecha(d.aplicada)}</small></li>`;
    const dd = diffDays(d.fecha, hoy());
    return `<li class="${d === sig ? 'sig' : ''} ${dd < 0 ? 'tarde' : ''}"><span>○</span><b>${esc(d.nombre)}</b><small>${fmtFecha(d.fecha)}${dd < 0 ? ` · vencida hace ${-dd} d` : dd === 0 ? ' · hoy' : ''}</small></li>`;
  }).join('');
  const wa = waPlan(p, tipo);
  return `<div class="plan-pac"><div class="row"><strong class="grow">${esc(nombre)}: ${esc(pl.titulo)}</strong>${puedeEditar ? `<button type="button" class="link sm" data-action="editarPlanPac" data-id="${p.id}" data-tipo="${tipo}">Editar</button>` : ''}${wa ? `<a class="link sm" href="${wa}" target="_blank" rel="noopener">Enviar por WhatsApp</a>` : ''}</div><ul class="plan-lista">${filas}</ul></div>`;
}
