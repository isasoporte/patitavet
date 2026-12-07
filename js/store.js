// Capa de datos. Misma interfaz para modo local y Supabase.
import { CONFIG } from './config.js';
import { semilla } from './seed.js';
import { idb, uid } from './util.js';

export const COLECCIONES = ['users', 'pacientes', 'historial', 'vacunas', 'citas', 'productos', 'servicios', 'ventas', 'gastos', 'recetas', 'estetica', 'jaulas', 'internados', 'fidelidad', 'turnos', 'cobros'];
const LS_KEY = 'patitavet:v1';

export const SETTINGS_BASE = {
  clinica: 'Mi Veterinaria',
  telefono: '',
  direccion: '',
  edicion: 'plus',
  logo: '',
  tema: { color: '#0F766E', fuente: 'Nunito', tamano: 'normal', interfaz: 'lateral', modo: 'claro' },
  fondo: { img: '', ajuste: 'cover', x: 50, y: 50, zoom: 100, blur: 0, velo: 70 },
  terminales: [{ id: 't-1', nombre: 'Terminal bancaria', comision: 3.5 }],
  tour: true,
  horario: [['Lunes', '09:00', '18:00', false], ['Martes', '09:00', '18:00', false], ['Miércoles', '09:00', '18:00', false], ['Jueves', '09:00', '18:00', false], ['Viernes', '09:00', '18:00', false], ['Sábado', '09:00', '14:00', false], ['Domingo', '', '', true]],
  descEfectivo: 0,
  mvz: '',
  cedulaMvz: '',
  folioReceta: 1,
  recordatorios: { a7: true, a1: true, dia: true, tarde: true },
  msgVacuna: '¡Guau! Hola {dueno}, a {mascota} le toca su vacuna {vacuna} el {fecha}. ¿Le apartamos su lugarcito? Responde SÍ y lo agendamos. — {clinica}',
  msgCita: 'Hola {dueno}, te recordamos la cita de {mascota} el {fecha} a las {hora} en {clinica}. ¡Te esperamos, colita feliz!',
  msgTicket: '¡Gracias por tu compra en {clinica}! Aquí está tu ticket:',
  msgListo: '¡Hola {dueno}! {mascota} ya está bañadito y guapísimo, listo para volver a casa. — {clinica}',
  campana: '¡Miau! Este mes tu peludito tiene 10% en croquetas. Muestra este mensaje en caja. — {clinica}',
  planesVacuna: [
    { id: 'cachorro', titulo: 'Cachorro', sub: 'Perro, 6 a 16 semanas', dosis: [['6 semanas', 'Parvovirus'], ['8 semanas', 'Polivalente (moquillo, hepatitis, parvo)'], ['12 semanas', 'Refuerzo polivalente'], ['16 semanas', 'Antirrábica']] },
    { id: 'gatito', titulo: 'Gatito', sub: 'Gato, 8 a 16 semanas', dosis: [['8 semanas', 'Triple felina'], ['12 semanas', 'Refuerzo triple felina'], ['16 semanas', 'Antirrábica']] },
    { id: 'adulto', titulo: 'Adulto', sub: 'Refuerzos cada año', dosis: [['Cada año', 'Refuerzo polivalente o triple felina'], ['Cada año', 'Antirrábica'], ['Cada 3 meses', 'Desparasitación']] }
  ]
};

function vacia() {
  const db = { settings: structuredClone(SETTINGS_BASE) };
  COLECCIONES.forEach((c) => { db[c] = []; });
  return db;
}

class LocalStore {
  constructor() { this.db = null; this.modo = 'local'; this.imgCache = new Map(); }
  async init() {
    let raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) { raw = null; }
    if (raw) {
      try { this.db = JSON.parse(raw); } catch (e) { this.db = null; }
    }
    if (!this.db) { this.db = await semilla(vacia()); this._persist(); }
    COLECCIONES.forEach((c) => { if (!Array.isArray(this.db[c])) this.db[c] = []; });
    this.db.settings = { ...structuredClone(SETTINGS_BASE), ...(this.db.settings || {}) };
    this.db.settings.tema = { ...SETTINGS_BASE.tema, ...(this.db.settings.tema || {}) };
    this.db.settings.fondo = { ...SETTINGS_BASE.fondo, ...(this.db.settings.fondo || {}) };
    // Si la app está abierta en otra pestaña, se toman sus cambios para no pisarlos.
    window.addEventListener('storage', (e) => {
      if (e.key !== LS_KEY || !e.newValue) return;
      try { this.db = JSON.parse(e.newValue); window.dispatchEvent(new CustomEvent('patitavet:remote')); } catch (err) { /* ignorar */ }
    });
  }
  _persist() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(this.db)); }
    catch (e) { throw new Error('No hay espacio en este navegador. Exporta un respaldo y conecta Supabase.'); }
  }
  get settings() { return this.db.settings; }
  all(col) { return this.db[col]; }
  get(col, id) { return this.db[col].find((r) => r.id === id); }
  async put(col, rec) {
    const arr = this.db[col];
    const i = arr.findIndex((r) => r.id === rec.id);
    rec.actualizado = new Date().toISOString();
    if (i >= 0) arr[i] = rec; else arr.push(rec);
    this._persist();
    return rec;
  }
  async putMany(col, recs) { for (const r of recs) { const arr = this.db[col]; const i = arr.findIndex((x) => x.id === r.id); r.actualizado = new Date().toISOString(); if (i >= 0) arr[i] = r; else arr.push(r); } this._persist(); }
  async del(col, id) { this.db[col] = this.db[col].filter((r) => r.id !== id); this._persist(); }
  async setSettings(patch) { this.db.settings = { ...this.db.settings, ...patch }; this._persist(); }
  // Imágenes (fotos, comprobantes, logo) en IndexedDB
  async guardarImagen(dataUrl) { const id = 'img-' + uid(); await idb.set(id, dataUrl); this.imgCache.set(id, dataUrl); return id; }
  async imagen(id) { if (!id) return null; if (this.imgCache.has(id)) return this.imgCache.get(id); const v = await idb.get(id); if (v) this.imgCache.set(id, v); return v || null; }
  async borrarImagen(id) { if (!id) return; this.imgCache.delete(id); await idb.del(id); }
  async exportar() { const imagenes = await idb.todo().catch(() => ({})); return JSON.stringify({ app: 'PatitaVet', version: CONFIG.VERSION, fecha: new Date().toISOString(), datos: this.db, imagenes }, null, 2); }
  async importar(texto) {
    const j = JSON.parse(texto);
    const datos = j.datos || j;
    if (!datos.settings || !Array.isArray(datos.users)) throw new Error('El archivo no es un respaldo de PatitaVet.');
    for (const [k, v] of Object.entries(j.imagenes || {})) await idb.set(k, v);
    this.db = datos;
    COLECCIONES.forEach((c) => { if (!Array.isArray(this.db[c])) this.db[c] = []; });
    this._persist();
  }
  async borrarEjemplos(dueno) {
    const settings = this.db.settings;
    this.db = vacia();
    this.db.settings = { ...settings, folioReceta: 1 };
    this.db.users = [dueno];
    this._persist();
  }
}

export async function crearStore() {
  if (CONFIG.MODO === 'supabase' && CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY) {
    const { SupabaseStore } = await import('./supabase-adapter.js');
    const s = new SupabaseStore(CONFIG, { vacia, semilla, COLECCIONES, SETTINGS_BASE });
    await s.init();
    return s;
  }
  const s = new LocalStore();
  await s.init();
  return s;
}
