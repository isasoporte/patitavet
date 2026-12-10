// Conector a Supabase: misma interfaz que el modo local.
// Guarda cada registro como documento JSON en la tabla "registros" (ver supabase/schema.sql),
// recibe cambios en tiempo real y guarda en cola lo que no se pudo enviar por falta de internet.
import { pinHash, uid } from './util.js';

const OUTBOX = 'patitavet:outbox';

export class SupabaseStore {
  constructor(cfg, deps) {
    this.cfg = cfg; this.deps = deps; this.modo = 'supabase';
    this.db = null; this.sb = null; this.clinica = null; this.imgCache = new Map();
  }

  async init() {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    this.sb = createClient(this.cfg.SUPABASE_URL, this.cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true } });
    let { data: { session } } = await this.sb.auth.getSession();
    if (!session) session = await this._pantallaAcceso();
    await this._cargar();
    this._tiempoReal();
    window.addEventListener('online', () => this._vaciarCola());
    this._vaciarCola();
  }

  // Mensualidad: fecha de vencimiento, días de gracia y datos para pagar a ISA Soporte
  async _leerLicencia() {
    try {
      const [{ data: lic }, { data: pago }] = await Promise.all([this.sb.rpc('mi_licencia'), this.sb.from('soporte_pago').select('datos').eq('id', 1).maybeSingle()]);
      const l = Array.isArray(lic) ? lic[0] : lic;
      this.licencia = l ? { nombre: l.nombre, vence: l.licencia_vence || '', gracia: Number(l.dias_gracia) || 0, mensualidad: Number(l.mensualidad) || 0, activa: l.activa !== false, pago: (pago && pago.datos) || {} } : null;
    } catch (e) { this.licencia = null; }
  }
  _pantallaSuspendida() {
    const l = this.licencia; const p = l.pago || {};
    const fecha = l.vence ? new Date(l.vence + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const clabe = String(p.clabe || '').replace(/(\d{3})(\d{3})(\d{11})(\d)/, '$1 $2 $3 $4');
    document.getElementById('app').innerHTML = `<div class="login"><div class="login-card zoom stack">
      <h1>PatitaVet</h1><div class="alert">El servicio de <b>${l.nombre}</b> está suspendido${fecha ? ` desde el vencimiento del ${fecha}` : ''}.</div>
      <p>Tus datos están guardados y seguros. En cuanto se registre tu pago vuelves a entrar con todo como lo dejaste.</p>
      ${p.clabe ? `<div class="box stack sm"><small class="lbl">Paga tu mensualidad${l.mensualidad ? ` de $${l.mensualidad.toLocaleString('es-MX')}` : ''} por transferencia</small><b>CLABE ${clabe}</b>${p.titular ? `<span>A nombre de ${p.titular}</span>` : ''}${p.banco ? `<span>${p.banco}</span>` : ''}</div>` : ''}
      <p class="hint">Envía tu comprobante a ISA Soporte${p.whatsapp ? ` por WhatsApp al ${p.whatsapp}` : ''}.</p>
      <button class="btn big" onclick="location.reload()">Ya pagué, volver a intentar</button></div></div>`;
    return new Promise(() => {}); // se queda en esta pantalla
  }

  // Inicio de sesión de la cuenta de la clínica (una vez por dispositivo).
  _pantallaAcceso(error) {
    return new Promise((resolve) => {
      const app = document.getElementById('app');
      app.innerHTML = `<div class="login"><form class="login-card zoom" id="sb-login">
        <h1>PatitaVet</h1><p class="muted">Entra con la cuenta de tu veterinaria. Solo se pide una vez en este equipo.</p>
        ${error ? `<div class="alert">${error}</div>` : ''}
        <label class="field"><span>Correo</span><input class="input" type="email" name="email" required autocomplete="username"></label>
        <label class="field"><span>Contraseña</span><input class="input" type="password" name="password" required autocomplete="current-password"></label>
        <button class="btn big" type="submit">Entrar</button>
        ${/^(patitavet\.isasoporte\.com|localhost|127\.0\.0\.1)$/.test(location.hostname) ? '<p class="hint" style="text-align:center">¿Vienes a probar la app? <a href="/?demo" class="link">Entrar al demo sin correo</a></p>' : ''}</form></div>`;
      document.getElementById('sb-login').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        const { data, error: err } = await this.sb.auth.signInWithPassword({ email: f.email, password: f.password });
        if (err) return resolve(this._pantallaAcceso('Correo o contraseña incorrectos.'));
        resolve(data.session);
      });
    });
  }

  async _cargar() {
    const { data: mem, error: e1 } = await this.sb.from('miembros').select('clinica_id, clinicas(id, nombre, edicion, activa, licencia_vence)').limit(1);
    if (e1) throw new Error('No se pudo leer la licencia: ' + e1.message);
    await this._leerLicencia();
    if (!mem || !mem.length || !mem[0].clinicas) {
      if (this.licencia && this.licencia.nombre) return this._pantallaSuspendida();
      throw new Error('Esta cuenta no tiene una veterinaria asignada o la licencia está suspendida. Contacta a ISA Soporte.');
    }
    this.clinica = mem[0].clinicas;
    const filas = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await this.sb.from('registros').select('coleccion, id, data').eq('clinica_id', this.clinica.id).range(desde, desde + 999);
      if (error) throw new Error('No se pudieron cargar los datos: ' + error.message);
      filas.push(...data);
      if (data.length < 1000) break;
    }
    const db = this.deps.vacia();
    filas.forEach((r) => {
      if (r.coleccion === 'settings') db.settings = { ...db.settings, ...r.data };
      else if (db[r.coleccion]) db[r.coleccion].push(r.data);
    });
    this.db = db;
    if (!db.users.length) {
      // Clínica nueva: se crea el usuario Dueño con PIN 1234 (se pide cambiarlo al entrar).
      db.settings.clinica = this.clinica.nombre;
      const dueno = { id: 'u-dueno', nombre: 'Dueño', rol: 'admin', pinHash: await pinHash('u-dueno', '1234'), adminAccess: true, cedula: '', activo: true, cambiarPin: true, esDueno: true };
      await this.put('users', dueno);
      await this.setSettings({ clinica: this.clinica.nombre });
    }
    this.db.settings.tema = { ...this.deps.SETTINGS_BASE.tema, ...(this.db.settings.tema || {}) };
    this.db.settings.fondo = { ...this.deps.SETTINGS_BASE.fondo, ...(this.db.settings.fondo || {}) };
    // La versión la controla la licencia, no la clínica.
    this.db.settings.edicion = this.clinica.edicion;
  }

  _tiempoReal() {
    this.sb.channel('registros-' + this.clinica.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'registros', filter: `clinica_id=eq.${this.clinica.id}` }, (p) => {
        const r = p.new && p.new.coleccion ? p.new : p.old;
        if (!r || !r.coleccion) return;
        if (r.coleccion === 'settings') { if (p.new && p.new.data) this.db.settings = { ...this.db.settings, ...p.new.data, edicion: this.clinica.edicion }; }
        else if (this.db[r.coleccion]) {
          const arr = this.db[r.coleccion];
          const i = arr.findIndex((x) => x.id === r.id);
          if (p.eventType === 'DELETE') { if (i >= 0) arr.splice(i, 1); }
          else if (i >= 0) arr[i] = p.new.data; else arr.push(p.new.data);
        }
        window.dispatchEvent(new CustomEvent('patitavet:remote'));
      })
      .subscribe();
  }

  // Cola local para cuando no hay internet
  _cola() { try { return JSON.parse(localStorage.getItem(OUTBOX) || '[]'); } catch (e) { return []; } }
  _guardarCola(c) { localStorage.setItem(OUTBOX, JSON.stringify(c)); }
  async _enviar(op) {
    if (op.tipo === 'del') {
      const { error } = await this.sb.from('registros').delete().match({ clinica_id: this.clinica.id, coleccion: op.col, id: op.id });
      if (error) throw error;
    } else {
      const { error } = await this.sb.from('registros').upsert({ clinica_id: this.clinica.id, coleccion: op.col, id: op.id, data: op.data, actualizado: new Date().toISOString() });
      if (error) throw error;
    }
  }
  async _op(op) {
    try { await this._enviar(op); }
    catch (e) {
      const c = this._cola(); c.push(op); this._guardarCola(c);
      window.dispatchEvent(new CustomEvent('patitavet:offline'));
    }
  }
  async _vaciarCola() {
    const c = this._cola(); if (!c.length) return;
    const pendientes = [];
    for (const op of c) { try { await this._enviar(op); } catch (e) { pendientes.push(op); } }
    this._guardarCola(pendientes);
  }

  get settings() { return this.db.settings; }
  all(col) { return this.db[col]; }
  get(col, id) { return this.db[col].find((r) => r.id === id); }
  async put(col, rec) {
    rec.actualizado = new Date().toISOString();
    const arr = this.db[col]; const i = arr.findIndex((r) => r.id === rec.id);
    if (i >= 0) arr[i] = rec; else arr.push(rec);
    await this._op({ tipo: 'put', col, id: rec.id, data: rec });
    return rec;
  }
  async putMany(col, recs) { for (const r of recs) await this.put(col, r); }
  async del(col, id) { this.db[col] = this.db[col].filter((r) => r.id !== id); await this._op({ tipo: 'del', col, id }); }
  async setSettings(patch) {
    const { edicion, ...resto } = patch; // la versión no se cambia desde la app
    this.db.settings = { ...this.db.settings, ...resto };
    const { edicion: _e, ...guardar } = this.db.settings;
    await this._op({ tipo: 'put', col: 'settings', id: 'main', data: guardar });
  }
  // Imágenes en Supabase Storage (bucket "imagenes", una carpeta por clínica)
  _ruta(id) { return `${this.clinica.id}/${id}.jpg`; }
  async guardarImagen(dataUrl) {
    const id = 'img-' + uid();
    const blob = await (await fetch(dataUrl)).blob();
    const { error } = await this.sb.storage.from('imagenes').upload(this._ruta(id), blob, { contentType: 'image/jpeg', upsert: true });
    if (error) throw new Error('No se pudo subir la imagen: ' + error.message);
    this.imgCache.set(id, dataUrl);
    return id;
  }
  async imagen(id) {
    if (!id) return null;
    if (this.imgCache.has(id)) return this.imgCache.get(id);
    const { data, error } = await this.sb.storage.from('imagenes').createSignedUrl(this._ruta(id), 3600);
    if (error) return null;
    this.imgCache.set(id, data.signedUrl);
    return data.signedUrl;
  }
  async borrarImagen(id) { if (!id) return; this.imgCache.delete(id); await this.sb.storage.from('imagenes').remove([this._ruta(id)]); }
  async exportar() { return JSON.stringify({ app: 'PatitaVet', version: this.cfg.VERSION, fecha: new Date().toISOString(), datos: this.db }, null, 2); }
  async importar(texto) {
    const j = JSON.parse(texto); const datos = j.datos || j;
    if (!datos.settings || !Array.isArray(datos.users)) throw new Error('El archivo no es un respaldo de PatitaVet.');
    for (const col of this.deps.COLECCIONES) for (const r of (datos[col] || [])) await this.put(col, r);
    await this.setSettings(datos.settings);
  }
  async borrarEjemplos(dueno) {
    for (const col of this.deps.COLECCIONES) for (const r of [...this.db[col]]) if (!(col === 'users' && r.id === dueno.id)) await this.del(col, r.id);
    await this.setSettings({ folioReceta: 1 });
  }
}
