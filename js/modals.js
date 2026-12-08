// Ventanas ampliadas: pacientes, consulta, cobro, ventas, productos, hospital y más.
import { esc, money, hoy, addDays, diffDays, fmtFecha, waLink, patita, icon } from './util.js';
import {
  st, ui, hasEst, esDueno, isAdmin, esVet, canAccess, pac, pacTxt, userBy, byHora, lineTotal, precioFinal, CATS, jaulaNombre, ROLES,
  img, avatar, avatarPac, chip, toggleBtn, pacOptions, field, pickImg, openModal, telInput, METODOS, metodoNombre, terminales, serviciosVisibles,
  totalCobro, descEfectivo, rubros, enHorario, datosTransfer, datosTransferTexto
} from './core.js';
import { ticketWA } from './docs.js';
import { waTarjeta } from './tarjeta.js';
import { planPacienteHTML, tipoDe, ajustarLineaPlan, plantillas, TIPOS_PLAN, siguiente } from './planes.js';

// ───────── Paciente ─────────
export function modalPaciente(id) {
  openModal(() => {
    const p = pac(id); if (!p) return '<p>Paciente no encontrado.</p>';
    const hist = st().all('historial').filter((x) => x.pacienteId === id).sort((a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || '')));
    const vacs = st().all('vacunas').filter((x) => x.pacienteId === id).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const progs = st().all('fidelidad').filter((f) => f.activo);
    const link = waLink(p.telefono, `Hola ${p.dueno}, te escribimos de ${st().settings.clinica} sobre ${p.mascota}.`);
    const enSala = st().all('turnos').some((t) => t.pacienteId === id && t.estado !== 'terminado');
    return `<div class="m-head">${avatarPac(p, 'xl teal')}<div><h2>${esc(p.mascota)}</h2><p class="muted">${esc(p.especie)}${p.raza ? ' · ' + esc(p.raza) : ''}${p.sexo ? ' · ' + esc(p.sexo) : ''}${p.edad ? ' · ' + esc(p.edad) : ''}${p.peso ? ' · ' + esc(p.peso) + ' kg' : ''}</p></div><button class="btn sm ghost" data-action="editarPaciente" data-id="${p.id}">Editar datos</button></div>
      <div class="grid g2">
        <div class="box"><small class="lbl">Dueño</small><strong>${esc(p.dueno)}</strong><small class="block">${p.telefono ? 'WhatsApp ' + esc(p.telefono) : 'Sin teléfono'}</small><small class="block">${esc(p.correo || 'Sin correo')}</small>${link ? `<a class="btn sm wa self-start" href="${link}" target="_blank" rel="noopener">${icon.wa} Escribir</a>` : ''}</div>
        <div class="box"><small class="lbl">Alergias y notas</small><strong>${esc(p.alergias || 'Sin alergias registradas')}</strong><small class="block muted">${esc(p.notas || '')}</small></div>
      </div>
      <div class="box row"><div class="grow"><strong>Enviar promociones por WhatsApp</strong><small class="muted block">Aceptó el aviso de privacidad al registrarse.</small></div>${toggleBtn(!!p.promos, 'togglePromo', { id: p.id }, 'Sí', 'No')}</div>
      ${progs.length ? `<div class="box stack sm"><small class="lbl">Tarjetas de fidelidad</small>${progs.map((f) => { const n = (p.sellos || {})[f.id] || 0; return `<div><div class="row"><strong class="grow">${esc(f.nombre)} · ${Math.min(n, f.sellos)} de ${f.sellos}</strong>${n >= f.sellos ? `<button class="btn sm warm" data-action="canjear" data-id="${p.id}" data-f="${f.id}">Canjear: ${esc(f.premio)}</button>` : ''}</div><div class="sellos">${Array.from({ length: f.sellos }, (_, i) => patita(i < n ? 'var(--teal)' : 'var(--teal-xl, #CFE3DC)', '#F2F8F5', 26)).join('')}</div><div class="row wrap">${waTarjeta(p, f) ? `<a class="btn sm wa" href="${waTarjeta(p, f)}" target="_blank" rel="noopener">${icon.wa} Enviar por WhatsApp</a>` : '<span class="hint">Agrega su WhatsApp para enviarle la tarjeta.</span>'}<button type="button" class="btn sm ghost" data-action="tarjetaImagen" data-id="${p.id}" data-f="${f.id}">Imagen de la tarjeta</button></div></div>`; }).join('')}</div>` : ''}
      <div class="row wrap">
        ${canAccess('consulta') && !enSala ? `<button class="btn warm" data-action="aConsulta" data-pac="${p.id}">Pasar a consulta</button>` : enSala ? '<span class="badge warm">En sala de espera</span>' : ''}
        ${canAccess('agenda') ? `<button class="btn" data-action="nuevaCita" data-pac="${p.id}">Agendar cita</button>` : ''}
        ${canAccess('venta') ? `<button class="btn ghost" data-action="venderA" data-id="${p.id}">Venderle algo</button>` : ''}
        ${canAccess('receta') ? `<button class="btn ghost" data-action="recetaA" data-id="${p.id}">Receta</button>` : ''}
        ${canAccess('estetica') ? `<button class="btn ghost" data-action="nuevoEstetica" data-pac="${p.id}">Estética</button>` : ''}
        ${canAccess('hospital') ? `<button class="btn ghost" data-action="internar" data-pac="${p.id}">Internar</button>` : ''}
      </div>
      <div class="grid g2">
        <div class="stack sm"><h3>Historial</h3>
          ${esVet() ? `<form data-form="nota" data-id="${p.id}" class="stack sm"><div class="row"><select class="input w-auto" name="tipo"><option>Nota</option><option>Consulta</option><option>Cirugía</option><option>Estudio</option></select><input class="input" type="date" name="fecha" value="${hoy()}" aria-label="Fecha"></div><textarea class="input" name="nota" rows="2" placeholder="Hallazgos, estudios, tratamiento…" required></textarea>${pickImg('nota', 'Agregar fotos', '', true)}<button class="btn sm" type="submit">Agregar al historial</button></form>` : ''}
          ${hist.length ? hist.slice(0, 10).map((x) => `<div class="hist"><small class="lbl">${fmtFecha(x.fecha)} · ${esc(x.tipo)} · ${esc((userBy(x.usuarioId) || {}).nombre || '')}</small><p>${esc(x.nota)}</p>${(x.imagenes || []).length ? `<div class="thumbs">${x.imagenes.map((iid) => `<button data-action="verFoto" data-id="${iid}" aria-label="Ver foto">${img(iid, 'Foto del historial')}</button>`).join('')}</div>` : ''}</div>`).join('') : '<p class="hint">Sin historial todavía.</p>'}</div>
        <div class="stack sm"><h3>Vacunas y desparasitación</h3>
          ${planPacienteHTML(p, 'vacuna', esVet())}${planPacienteHTML(p, 'desp', esVet())}
          ${esVet() ? formAplicacionHTML(p) : ''}
          ${vacs.length ? vacs.map((v) => `<div class="hist"><strong>${esc(v.vacuna)}</strong>${(v.tipo || tipoDe(v.vacuna)) === 'desp' ? ' <span class="badge warm">Desparasitación</span>' : ''}<small class="block muted">Aplicada ${fmtFecha(v.fecha)}${v.proxima ? ' · próxima ' + (v.proxNombre && v.proxNombre !== v.vacuna ? esc(v.proxNombre) + ' ' : '') + fmtFecha(v.proxima) : ''}${v.lote ? ' · lote ' + esc(v.lote) : ''}</small></div>`).join('') : '<p class="hint">Sin vacunas registradas.</p>'}</div>
      </div>
      ${isAdmin() ? `<button class="link danger-t self-start" data-action="borrarPaciente" data-id="${p.id}">Eliminar paciente</button>` : ''}`;
  }, 'wide');
}

export function modalPacienteForm(id) {
  const p = id ? pac(id) : { mascota: '', especie: 'Perro', raza: '', sexo: '', edad: '', peso: '', alergias: '', dueno: '', telefono: '', correo: '', promos: true, notas: '' };
  const vets = st().all('users').filter((u) => u.activo !== false && (u.rol === 'vet' || (u.rol === 'admin' && u.cedula)));
  openModal(() => `<h2>${id ? 'Editar paciente' : 'Bienvenido a la manada'}</h2>
    <form data-form="paciente" data-id="${id || ''}" class="stack">
      <h3>Mascota</h3>
      ${field('Foto', pickImg('foto', 'Tomar o elegir foto', p.foto))}
      <div class="grid g2">${field('Nombre de la mascota *', `<input class="input" name="mascota" required value="${esc(p.mascota)}">`)}${field('Especie', `<select class="input" name="especie">${['Perro', 'Gato', 'Ave', 'Conejo', 'Roedor', 'Reptil', 'Otro'].map((e) => `<option ${p.especie === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
      ${field('Raza', `<input class="input" name="raza" value="${esc(p.raza)}">`)}${field('Sexo', `<select class="input" name="sexo"><option value="">—</option>${['Macho', 'Hembra'].map((e) => `<option ${p.sexo === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
      ${field('Edad', `<input class="input" name="edad" placeholder="Ej. 3 años" value="${esc(p.edad)}">`)}${field('Peso (kg)', `<input class="input" name="peso" inputmode="decimal" value="${esc(p.peso)}">`)}</div>
      ${field('Alergias', `<input class="input" name="alergias" value="${esc(p.alergias)}">`)}
      <h3>Dueño</h3>
      <div class="grid g2">${field('Nombre del dueño *', `<input class="input" name="dueno" required value="${esc(p.dueno)}">`)}${field('WhatsApp (10 dígitos)', telInput('telefono', p.telefono))}
      ${field('Correo', `<input class="input" name="correo" type="email" value="${esc(p.correo)}">`)}</div>
      ${field('Notas', `<textarea class="input" name="notas" rows="2">${esc(p.notas)}</textarea>`)}
      <label class="check"><input type="checkbox" name="promos" ${p.promos ? 'checked' : ''}><span>Acepta recibir promociones por WhatsApp. Se le informó el aviso de privacidad de ${esc(st().settings.clinica)}.</span></label>
      ${!id && canAccess('consulta') ? `<div class="box stack sm"><label class="check"><input type="checkbox" name="aConsulta" checked><span><b>Pasa a consulta ahora</b>: el veterinario lo verá en su sala de espera con estos datos.</span></label>
        <div class="grid g2">${field('Motivo de la consulta', '<input class="input" name="motivo" placeholder="Ej. Vómito desde ayer">')}${field('Veterinario', `<select class="input" name="vetId"><option value="">El que esté libre</option>${vets.map((v) => `<option value="${v.id}">${esc(v.nombre)}</option>`).join('')}</select>`)}</div></div>` : ''}
      <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn warm" type="submit">Guardar paciente</button></div>
    </form>`, 'wide');
}

// Mandar a un paciente ya registrado a la sala de espera
export function modalTurno(pacId, tipo = 'Consulta', motivo = '') {
  const vets = st().all('users').filter((u) => u.activo !== false && (u.rol === 'vet' || (u.rol === 'admin' && u.cedula)));
  openModal(() => `<h2>Pasar a consulta</h2><form data-form="turno" class="stack">
    ${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(pacId || '')}</select>`)}
    ${field('Tipo de visita', `<select class="input" name="tipo">${['Consulta', 'Seguimiento', 'Vacunación', 'Urgencia'].map((x) => `<option ${x === tipo ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
    ${field('Motivo', `<input class="input" name="motivo" value="${esc(motivo === 'Consulta' ? '' : motivo)}" placeholder="Ej. Revisión, vacuna, cojea de una pata">`)}
    ${field('Veterinario', `<select class="input" name="vetId"><option value="">El que esté libre</option>${vets.map((v) => `<option value="${v.id}">${esc(v.nombre)}</option>`).join('')}</select>`)}
    <button class="btn warm" type="submit">Mandar a sala de espera</button></form>`);
}

// ───────── Consulta del veterinario ─────────
export function modalConsulta(turnoId) {
  const t = st().get('turnos', turnoId); const p = pac(t.pacienteId);
  const c = t.borrador || {};
  const activos = st().all('servicios').filter((x) => x.activo !== false);
  const base = (t.tipo === 'Seguimiento' && activos.find((x) => x.id === 's-revision')) || (t.tipo === 'Urgencia' && activos.find((x) => x.rubro === 'Consultas' && /urgenc/i.test(x.nombre)))
    || activos.find((x) => x.rubro === 'Consultas' && enHorario(x, t.llegada ? new Date(t.llegada) : new Date())) || activos.find((x) => x.id === 's-consulta') || activos.find((x) => x.rubro === 'Consultas');
  ui.cons = { turnoId, panel: '', q: '', lineas: c.lineas ? c.lineas.map((l) => ({ ...l })) : base ? [lineaDe('servicio', base, t.pacienteId)] : [] };
  const seg = p.seguimiento || {};
  openModal(() => `<div class="m-head">${avatarPac(p, 'xl teal')}<div><h2>Consulta · ${esc(p.mascota)}</h2><p class="muted"><span class="badge ${t.tipo === 'Seguimiento' ? 'teal' : 'warm'}">${esc(t.tipo || 'Consulta')}</span> Llegó ${new Date(t.llegada).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })} · registró ${esc((userBy(t.creadoPor) || {}).nombre || 'recepción')}</p></div></div>
    <form data-form="consulta" data-id="${t.id}" class="stack">
      <div class="grid g340">
        <div class="stack sm"><h3>Datos del paciente <small class="muted">(puedes corregirlos)</small></h3>
          <div class="grid g2">${field('Mascota', `<input class="input" name="mascota" required value="${esc(p.mascota)}">`)}${field('Especie', `<select class="input" name="especie">${['Perro', 'Gato', 'Ave', 'Conejo', 'Roedor', 'Reptil', 'Otro'].map((e) => `<option ${p.especie === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
          ${field('Raza', `<input class="input" name="raza" value="${esc(p.raza || '')}">`)}${field('Sexo', `<select class="input" name="sexo"><option value="">—</option>${['Macho', 'Hembra'].map((e) => `<option ${p.sexo === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
          ${field('Edad', `<input class="input" name="edad" value="${esc(p.edad || '')}">`)}${field('Dueño', `<input class="input" name="dueno" required value="${esc(p.dueno)}">`)}
          ${field('WhatsApp (10 dígitos)', telInput('telefono', p.telefono))}${field('Alergias', `<input class="input" name="alergias" value="${esc(p.alergias || '')}">`)}</div>
        </div>
        <div class="stack sm"><h3>Exploración</h3>
          ${field('Motivo de consulta', `<input class="input" name="motivo" value="${esc(c.motivo ?? t.motivo ?? '')}">`)}
          <div class="grid g4">${field('Peso (kg)', `<input class="input" name="peso" inputmode="decimal" value="${esc(c.peso ?? p.peso ?? '')}">`)}${field('Temp. °C', `<input class="input" name="temp" inputmode="decimal" value="${esc(c.temp || '')}">`)}${field('FC', `<input class="input" name="fc" inputmode="numeric" value="${esc(c.fc || '')}">`)}${field('FR', `<input class="input" name="fr" inputmode="numeric" value="${esc(c.fr || '')}">`)}</div>
          ${field('Hallazgos', `<textarea class="input" name="hallazgos" rows="2">${esc(c.hallazgos || '')}</textarea>`)}
        </div>
      </div>
      <div class="grid g2">${field('Diagnóstico', `<textarea class="input" name="diagnostico" rows="2">${esc(c.diagnostico || '')}</textarea>`)}${field('Tratamiento e indicaciones', `<textarea class="input" name="tratamiento" rows="2">${esc(c.tratamiento || '')}</textarea>`)}</div>
      ${field('Fotos o estudios (radiografías, heridas, análisis)', pickImg('consulta', 'Agregar fotos', '', true))}
      <div class="box stack sm"><div class="row wrap"><small class="lbl grow">Servicios, vacunas y productos para cobrar</small></div><div id="part-cargos">${cargosHTML()}</div></div>
      <div class="box stack sm"><label class="check"><input type="checkbox" name="seguimiento" ${c.seguimiento || seg.fecha ? 'checked' : ''}><span><b>Requiere seguimiento</b>: aparecerá en Recepción › Seguimiento.</span></label>
        <div class="grid g2">${field('Fecha de revisión', `<input class="input" type="date" name="segFecha" value="${esc(c.segFecha || (seg.fecha && seg.fecha >= hoy() ? seg.fecha : addDays(hoy(), 7)))}">`)}${field('Motivo del seguimiento', `<input class="input" name="segMotivo" value="${esc(c.segMotivo || seg.motivo || '')}" placeholder="Ej. Revisar herida, control de peso">`)}</div>
        <label class="check"><input type="checkbox" name="segCita" checked><span>Agendar la cita de revisión</span></label></div>
      <label class="check"><input type="checkbox" name="receta"><span>Hacer receta al terminar</span></label>
      <div class="row end"><button class="btn ghost" type="button" data-action="guardarBorrador" data-id="${t.id}">Guardar y seguir después</button><button class="btn" type="submit">Terminar consulta</button></div>
    </form>`, 'wide');
}
// Línea de cobro a partir de un servicio o producto
export function lineaDe(tipo, x, pacienteId) {
  const l = tipo === 'producto'
    ? { key: 'p-' + x.id, tipo, refId: x.id, nombre: x.nombre, precio: precioFinal(x), q: 1, desc: 0, rubro: 'Productos', cat: x.cat, grupo: x.grupo || '' }
    : { key: 's-' + x.id, tipo, refId: x.id, nombre: x.nombre, precio: x.precio, q: 1, desc: 0, rubro: x.rubro, ...(x.variable ? { variable: true } : {}), ...(x.porKg ? { porKg: Number(x.porKg), kg: '' } : {}) };
  if (tipo === 'servicio' && x.rubro === 'Vacunas') { l.vacuna = true; l.proxima = addDays(hoy(), /parvo|cachorro|puppy/i.test(x.nombre) ? 21 : 365); l.agendar = st().settings.planAgendar !== false; }
  else if (x.desparasitante || tipoDe(x.nombre) === 'desp') { l.desp = true; l.proxima = addDays(hoy(), 90); l.agendar = st().settings.planAgendar !== false; }
  return pacienteId ? ajustarLineaPlan(l, pacienteId) : l;
}
export function cargosHTML() {
  const c = ui.cons; if (!c) return '';
  const tiene = (tipo, id) => c.lineas.some((l) => l.tipo === tipo && l.refId === id);
  const consultas = st().all('servicios').filter((s) => s.activo !== false && s.rubro === 'Consultas');
  const vacunas = st().all('servicios').filter((s) => s.activo !== false && s.rubro === 'Vacunas');
  const total = c.lineas.reduce((a, l) => a + lineTotal(l), 0);
  return `<div class="chips">${consultas.map((s) => `<button type="button" class="chip ${tiene('servicio', s.id) ? 'on' : ''}" data-action="consToggle" data-tipo="servicio" data-id="${s.id}" aria-pressed="${tiene('servicio', s.id)}">${esc(s.nombre)} · ${money(s.precio)}</button>`).join('')}</div>
    <div class="row wrap"><button type="button" class="btn ${c.panel === 'vac' ? '' : 'ghost'}" data-action="consPanel" data-p="vac" aria-expanded="${c.panel === 'vac'}">${patita(c.panel === 'vac' ? '#FFFFFF' : '#0F766E', c.panel === 'vac' ? '#0F766E' : '#FFFFFF', 22)} Vacunación</button><button type="button" class="btn ${c.panel === 'mas' ? '' : 'ghost'}" data-action="consPanel" data-p="mas" aria-expanded="${c.panel === 'mas'}">${icon.plus} Agregar servicio o producto</button></div>
    ${c.panel === 'vac' ? `<div class="sub-panel zoom-sm">${vacunas.length ? vacunas.map((v) => `<div class="row"><span class="grow"><strong>${esc(v.nombre)}</strong></span><b class="teal-t">${money(v.precio)}</b><button type="button" class="btn sm ${tiene('servicio', v.id) ? 'warm' : ''}" data-action="consToggle" data-tipo="servicio" data-id="${v.id}">${tiene('servicio', v.id) ? 'Quitar' : 'Aplicar'}</button></div>`).join('') : '<p class="hint">No hay vacunas en el catálogo. Agrégalas en Venta › Servicios y precios con el rubro “Vacunas”.</p>'}</div>` : ''}
    ${c.panel === 'mas' ? `<div class="sub-panel zoom-sm"><label class="search">${icon.search}<input type="search" data-cons-q placeholder="Busca servicio o producto" value="${esc(c.q)}" aria-label="Buscar servicio o producto"></label><div id="part-consmas">${consMasHTML()}</div></div>` : ''}
    ${c.lineas.length ? `<div class="stack sm">${c.lineas.map((l, i) => `<div class="cons-linea"><div class="row"><span class="grow"><strong>${esc(l.nombre)}</strong><small class="muted block">${l.vacuna ? 'Vacuna' : l.desp ? 'Desparasitación' : l.tipo === 'producto' ? 'Producto' : 'Servicio'} · ${money(l.precio)}</small></span><button type="button" class="link sm" data-action="editarPrecioLinea" data-k="${'cons:' + i}">Precio</button><button type="button" class="round" data-action="consQ" data-i="${i}" data-d="-1" aria-label="Quitar uno">−</button><b class="qty">${l.q}</b><button type="button" class="round" data-action="consQ" data-i="${i}" data-d="1" aria-label="Agregar uno">+</button></div>
      ${lineaPrecioHTML(l, 'cons:' + i)}
      ${l.vacuna || l.desp ? `<div class="row wrap"><label class="field"><span>${l.enPlan ? `Siguiente del plan${l.proxNombre ? ': ' + esc(l.proxNombre) : ''}` : 'Próxima aplicación'}</span><input class="input w-auto" type="date" value="${esc(l.proxima || '')}" data-cons-prox="${i}"></label><label class="check"><input type="checkbox" ${l.agendar ? 'checked' : ''} data-cons-agendar="${i}"><span>Agendar cita</span></label></div>` : ''}</div>`).join('')}
      <div class="sum total"><span>Total a cobrar en caja</span><b>${money(total)}</b></div></div>` : '<p class="hint">Sin cargos: no se mandará nada a caja.</p>'}`;
}
export function consMasHTML() {
  const q = (ui.cons.q || '').trim().toLowerCase();
  const srv = serviciosVisibles().filter((s) => s.rubro !== 'Vacunas' && (!q || s.nombre.toLowerCase().includes(q)));
  const prods = st().all('productos').filter((p) => p.activo !== false && p.stock > 0 && (!q || p.nombre.toLowerCase().includes(q)));
  const fila = (tipo, x, sub) => `<div class="row"><span class="grow"><strong>${esc(x.nombre)}</strong><small class="muted block">${sub}</small></span><b>${money(tipo === 'producto' ? precioFinal(x) : x.precio)}</b><button type="button" class="btn sm" data-action="consAdd" data-tipo="${tipo}" data-id="${x.id}">Agregar</button></div>`;
  const out = srv.slice(0, 8).map((s) => fila('servicio', s, 'Servicio · ' + s.rubro)).concat(prods.slice(0, 8).map((p) => fila('producto', p, `${p.cat} · ${p.stock} en existencia`)));
  return out.length ? `<div class="stack sm">${out.join('')}</div>` : '<p class="hint">Sin resultados.</p>';
}

// ───────── Cita ─────────
export function modalCita(citaId, pacId, preset = {}) {
  const c = citaId ? st().get('citas', citaId) : { pacienteId: pacId || '', fecha: preset.fecha || (ui.agendaFecha < hoy() ? hoy() : ui.agendaFecha), hora: '10:00', tipo: preset.tipo || 'Consulta', motivo: preset.motivo || '' };
  const tipos = ['Consulta', 'Seguimiento', 'Vacuna', 'Cirugía', 'Otro'].concat(hasEst() ? ['Estética'] : []);
  openModal(() => `<h2>${citaId ? 'Editar cita' : 'Nueva cita'}</h2><form data-form="cita" data-id="${citaId || ''}" class="stack">
    ${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(c.pacienteId)}</select>`)}
    <div class="grid g2">${field('Fecha', `<input class="input" type="date" name="fecha" value="${c.fecha}" required>`)}${field('Hora', `<input class="input" type="time" name="hora" value="${c.hora}" required>`)}</div>
    ${field('Tipo', `<select class="input" name="tipo">${tipos.map((t) => `<option ${c.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    ${field('Motivo', `<input class="input" name="motivo" value="${esc(c.motivo)}" required placeholder="Ej. Revisión de oído">`)}
    <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar cita</button></div></form>`);
}

// ───────── Productos y servicios ─────────
export function modalProducto(id) {
  openModal(() => {
    const p = st().get('productos', id);
    return `<div class="prod-hero">${p.foto ? img(p.foto, p.nombre) : patita('#0F766E', '#E6F4F1', 96)}</div><h2>${esc(p.nombre)}</h2><p class="muted">${esc(p.cat)} · ${p.stock} en existencia${p.grupo ? ' · Grupo ' + p.grupo : ''}</p>
      <div class="row"><b class="price">${money(precioFinal(p))}</b>${p.desc ? `<span class="muted">Precio de lista ${money(p.precio)}</span>` : ''}</div>
      ${isAdmin() || ui.user.rol === 'cajero' ? `<small class="lbl">Descuento manual en este producto</small><div class="chips">${[0, 5, 10, 15, 20].map((v) => chip(v ? v + '%' : 'Sin', 'setDescProd', { id: p.id, v }, (p.desc || 0) === v)).join('')}</div>` : ''}
      <div class="row end">${isAdmin() ? `<button class="btn ghost" data-action="editarProducto" data-id="${p.id}">Editar</button>` : ''}<button class="btn" data-action="addCart" data-tipo="producto" data-id="${p.id}" data-close="1" ${p.stock <= 0 ? 'disabled' : ''}>Agregar a la canasta</button></div>`;
  });
}
export function modalProductoForm(id) {
  const p = id ? st().get('productos', id) : { nombre: '', cat: 'Alimento', precio: '', costo: '', stock: 0, minimo: 2, grupo: '', desc: 0, activo: true };
  openModal(() => `<h2>${id ? 'Editar producto' : 'Nuevo producto'}</h2><form data-form="producto" data-id="${id || ''}" class="stack">
    ${field('Foto del producto', pickImg('foto', 'Tomar o elegir foto', p.foto))}
    ${field('Nombre', `<input class="input" name="nombre" required value="${esc(p.nombre)}">`)}
    <div class="grid g2">${field('Categoría', `<select class="input" name="cat">${CATS.map((c) => `<option ${p.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}${field('Receta (NOM-064)', `<select class="input" name="grupo"><option value="">Venta libre</option><option value="I" ${p.grupo === 'I' ? 'selected' : ''}>Grupo I · cuantificada</option><option value="II" ${p.grupo === 'II' ? 'selected' : ''}>Grupo II · simple</option></select>`)}
    ${field('Precio de venta', `<input class="input" type="number" step="0.01" min="0" name="precio" required value="${p.precio}">`)}${field('Costo', `<input class="input" type="number" step="0.01" min="0" name="costo" value="${p.costo}">`)}
    ${field('Existencia', `<input class="input" type="number" min="0" name="stock" required value="${p.stock}">`)}${field('Mínimo (alerta)', `<input class="input" type="number" min="0" name="minimo" value="${p.minimo}">`)}
    ${field('Descuento %', `<input class="input" type="number" min="0" max="90" name="desc" value="${p.desc || 0}">`)}</div>
    <label class="check"><input type="checkbox" name="activo" ${p.activo !== false ? 'checked' : ''}><span>Producto activo (se muestra en Venta)</span></label>
    <label class="check"><input type="checkbox" name="desparasitante" ${p.desparasitante ? 'checked' : ''}><span>Es desparasitante: al venderlo o aplicarlo cuenta en el plan de desparasitación del paciente</span></label>
    <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`);
}
export function modalServicioForm(id) {
  const s = id ? st().get('servicios', id) : { nombre: '', precio: '', rubro: 'Consultas', activo: true };
  const lista = rubros().filter((r) => (r !== 'Estética' || ['estetica', 'plus'].includes(st().settings.edicion)) && (r !== 'Hospital' || ['hospital', 'plus'].includes(st().settings.edicion)));
  openModal(() => `<h2>${id ? 'Editar servicio' : 'Nuevo servicio'}</h2><form data-form="servicio" data-id="${id || ''}" class="stack">
    ${field('Nombre', `<input class="input" name="nombre" required value="${esc(s.nombre)}">`)}
    <div class="grid g2">${field('Precio', `<input class="input" type="number" step="0.01" min="0" name="precio" required value="${s.precio}">`)}${field('Categoría', `<input class="input" name="rubro" list="lista-rubros" required value="${esc(s.rubro || '')}" placeholder="Ej. Consultas"><datalist id="lista-rubros">${lista.map((r) => `<option value="${esc(r)}">`).join('')}</datalist>`)}</div>
    <label class="check"><input type="checkbox" name="variable" ${s.variable ? 'checked' : ''}><span><b>Precio variable</b>: se escribe el precio al cobrar (curaciones, cirugías…)</span></label>
    ${field('Precio por kilo de peso (opcional)', `<input class="input" type="number" step="0.01" min="0" name="porKg" value="${s.porKg || ''}" placeholder="Ej. 50: al cobrar se pide el peso y se multiplica">`)}
    <div class="grid g2">${field('Horario: desde (opcional)', `<input class="input" type="time" name="horaDesde" value="${esc(s.horaDesde || '')}">`)}${field('Hasta', `<input class="input" type="time" name="horaHasta" value="${esc(s.horaHasta || '')}">`)}</div>
    <p class="hint">Si es una consulta con horario, la app la elige sola al atender según la hora.</p>
    <label class="check"><input type="checkbox" name="activo" ${s.activo !== false ? 'checked' : ''}><span>Servicio activo</span></label>
    <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`);
}

// ───────── Hospital ─────────
export function modalInternado(id) {
  openModal(() => {
    const i = st().get('internados', id); if (!i) return '';
    const p = pac(i.pacienteId);
    const hechas = new Map(i.aplicaciones.filter((a) => a.fecha === hoy()).map((a) => [a.tratId, a]));
    const ult = i.signos[i.signos.length - 1];
    const reporte = `Hola ${p ? p.dueno : ''}, reporte de ${p ? p.mascota : ''} (${st().settings.clinica}): ${ult ? [ult.temp && `temperatura ${ult.temp} °C`, ult.fc && `FC ${ult.fc}`, ult.fr && `FR ${ult.fr}`].filter(Boolean).join(', ') + '. ' + (ult.nota || '') : 'sigue en observación.'} Va mejorando paso a pasito.`;
    const link = p && waLink(p.telefono, reporte);
    return `<div class="m-head">${avatarPac(p, 'xl warm')}<div><h2>${esc(p ? p.mascota : '')} · ${esc(jaulaNombre(i.jaulaId))}</h2><p class="muted">${esc(p ? p.especie + ' · ' + p.dueno : '')} · ingresó ${fmtFecha(i.ingreso)} (día ${diffDays(hoy(), i.ingreso) + 1})</p></div><button class="btn sm ghost" data-action="informe" data-id="${i.id}">${icon.print} Informe</button></div>
      <div class="box"><small class="lbl">Motivo / diagnóstico</small><strong>${esc(i.motivo)}</strong></div>
      <h3>Hoja de tratamiento de hoy</h3>
      ${i.tratamientos.slice().sort(byHora).map((t) => { const a = hechas.get(t.id); return `<div class="row trat"><b class="hora">${esc(t.hora)}</b><span class="grow">${esc(t.descripcion)}${a ? `<small class="muted block">Aplicado ${esc(a.hora)} por ${esc((userBy(a.usuarioId) || {}).nombre || '')}</small>` : ''}</span>${toggleBtn(!!a, 'aplicarTrat', { id: i.id, t: t.id }, 'Aplicado', 'Pendiente')}<button class="btn sm ghost" data-action="borrarTrat" data-id="${i.id}" data-t="${t.id}" aria-label="Quitar tratamiento">✕</button></div>`; }).join('') || '<p class="hint">Sin tratamientos. Agrega el primero.</p>'}
      <form data-form="trat" data-id="${i.id}" class="row wrap"><input class="input w-auto" type="time" name="hora" required value="08:00" aria-label="Hora"><input class="input grow" name="descripcion" placeholder="Medicamento y dosis" required aria-label="Tratamiento"><button class="btn sm" type="submit">Agregar</button></form>
      <h3>Signos vitales</h3>
      ${i.signos.slice(-4).reverse().map((s) => `<div class="hist"><small class="lbl">${fmtFecha(s.fecha)} ${esc(s.hora)}</small><p>${esc([s.temp && `Temp ${s.temp} °C`, s.fc && `FC ${s.fc}`, s.fr && `FR ${s.fr}`, s.nota].filter(Boolean).join(' · '))}</p></div>`).join('') || '<p class="hint">Sin registros.</p>'}
      <form data-form="signos" data-id="${i.id}" class="row wrap"><input class="input xs2" name="temp" placeholder="Temp °C" inputmode="decimal" required aria-label="Temperatura"><input class="input xs2" name="fc" placeholder="FC" inputmode="numeric" aria-label="Frecuencia cardiaca"><input class="input xs2" name="fr" placeholder="FR" inputmode="numeric" aria-label="Frecuencia respiratoria"><input class="input grow" name="nota" placeholder="Nota" aria-label="Nota"><button class="btn sm" type="submit">Registrar</button></form>
      <div class="row wrap end">${link ? `<a class="btn wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Reporte al dueño</a>` : ''}<button class="btn warm" data-action="darAlta" data-id="${i.id}">Dar de alta</button></div>`;
  }, 'wide');
}

export function modalCambiarPin(forzado) {
  openModal(() => `<h2>${forzado ? 'Crea tu PIN personal' : 'Cambiar mi PIN'}</h2>${forzado ? '<p class="muted">Por seguridad cambia el PIN de ejemplo antes de empezar.</p>' : ''}
    <form data-form="pin" class="stack">${forzado ? '' : field('PIN actual', '<input class="input" type="password" inputmode="numeric" name="actual" required autocomplete="current-password">')}
    ${field('PIN nuevo (4 a 6 números)', '<input class="input" type="password" inputmode="numeric" name="nuevo" pattern="[0-9]{4,6}" required autocomplete="new-password">')}
    ${field('Confirma el PIN', '<input class="input" type="password" inputmode="numeric" name="conf" pattern="[0-9]{4,6}" required autocomplete="new-password">')}
    <button class="btn" type="submit">Guardar PIN</button></form>`);
  if (forzado) ui.modal.locked = true;
}

// ───────── Cobro ─────────
export const totalCanasta = () => ui.cart.reduce((a, l) => a + lineTotal(l), 0);
export function modalCobro() {
  const total = totalCanasta();
  ui.cobro = ui.cobro || { metodo: METODOS.includes(ui.pago) ? ui.pago : 'Efectivo', recibido: '', referencia: '', ultimos: '', folio: '', terminal: terminales()[0].id, tarjetaTipo: 'Débito' };
  const conReceta = ui.cart.some((l) => l.grupo === 'I' || l.grupo === 'II');
  openModal(() => {
    const c = ui.cobro;
    const te = totalCobro(total, 'Efectivo');
    const sugeridos = [...new Set([te, Math.ceil(te / 50) * 50, Math.ceil(te / 100) * 100, 200, 500, 1000].filter((v) => v >= te))].sort((a, b) => a - b).slice(0, 5);
    const totalPago = totalCobro(total, c.metodo);
    return `<h2>Cobrar</h2>
      <div class="pay-total"><span>Total a cobrar</span><b>${money(totalPago)}</b></div>
      ${totalPago < total ? `<p class="hint ok-t">Pago en efectivo: ${descEfectivo()}% de descuento (−${money(total - totalPago)}). Precio normal ${money(total)}.</p>` : descEfectivo() && c.metodo !== 'Efectivo' ? `<p class="hint">En efectivo pagaría ${money(totalCobro(total, 'Efectivo'))} (${descEfectivo()}% de descuento).</p>` : ''}
      <div class="chips g3c">${METODOS.map((m) => chip(metodoNombre(m), 'cobroMetodo', { m }, c.metodo === m)).join('')}</div>
      ${c.metodo === 'Efectivo' ? `
        ${field('¿Con cuánto paga?', `<input class="input big" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(c.recibido)}" data-cobro="recibido" placeholder="${te.toFixed(2)}">`)}
        <div class="quickcash">${sugeridos.map((v) => `<button class="chip" data-action="cobroRapido" data-v="${v}">${v === te ? 'Exacto' : money(v)}</button>`).join('')}</div>
        <div id="part-cambio">${cambioHTML()}</div>` : ''}
      ${c.metodo === 'Terminal' ? (() => { const ts = terminales(); const term = ts.find((x) => x.id === c.terminal) || ts[0]; return `
        ${ts.length > 1 ? `<div class="chips">${ts.map((x) => chip(x.nombre, 'cobroTerminal', { id: x.id }, term.id === x.id)).join('')}</div>` : `<p class="muted">${esc(term.nombre)}</p>`}
        <div class="chips">${['Débito', 'Crédito'].map((x) => chip(x, 'cobroTarjeta', { v: x }, c.tarjetaTipo === x)).join('')}</div>
        <div class="grid g2">${field('Últimos 4 dígitos', `<input class="input" inputmode="numeric" maxlength="4" value="${esc(c.ultimos)}" data-cobro="ultimos" data-solo-num="4">`)}${field('Número de autorización', `<input class="input" value="${esc(c.referencia)}" data-cobro="referencia">`)}</div>
        <p class="hint">Cobra ${money(totalPago)} en la terminal. Comisión aproximada: ${money(total * (Number(term.comision) || 0) / 100)} (${term.comision}%).</p>`; })() : ''}
      ${c.metodo === 'Transferencia' ? `${datosTransfer() ? `<div class="box stack sm transfer-box"><small class="lbl">Datos para transferir</small><pre class="msg-prev">${esc(datosTransferTexto())}</pre>
          <div class="row wrap">${field('WhatsApp del cliente', `<input class="input" inputmode="numeric" maxlength="10" data-solo-num="10" data-cobro="waTel" value="${esc(c.waTel ?? ((pac(ui.ventaCliente) || {}).telefono || ''))}" placeholder="10 dígitos">`)}</div>
          <div class="row wrap"><button type="button" class="btn sm wa" data-action="enviarTransfer">${icon.wa} Enviar datos por WhatsApp</button><button type="button" class="btn sm ghost" data-action="copiarTransfer">Copiar datos</button></div></div>`
        : isAdmin() ? '<p class="hint">Agrega el número de tarjeta en Administración › Cobro por transferencia para enviarlo por WhatsApp.</p>' : ''}
        ${field('Referencia o clave de rastreo', `<input class="input" value="${esc(c.referencia)}" data-cobro="referencia">`)}
        ${field('Comprobante de la transferencia', pickImg('comprobante', 'Foto del comprobante'))}
        <p class="hint">El comprobante queda guardado en la venta. Después solo el dueño lo puede cambiar.</p>` : ''}
      ${conReceta ? field('Folio de receta (NOM-064) *', `<input class="input" value="${esc(c.folio)}" data-cobro="folio" placeholder="Obligatorio por llevar medicamento con receta">`) : ''}
      <div class="row end"><button class="btn ghost" data-action="closeModal">Volver</button><button class="btn warm big" data-action="confirmarCobro" style="width:auto;flex:1">Confirmar cobro</button></div>`;
  });
}
export function cambioHTML() {
  const total = totalCobro(totalCanasta(), 'Efectivo'); const r = Number(ui.cobro.recibido);
  if (!ui.cobro.recibido) return `<div class="cambio"><span>Cambio</span><b>${money(0)}</b></div>`;
  return r >= total ? `<div class="cambio"><span>Cambio a entregar</span><b>${money(r - total)}</b></div>` : `<div class="cambio falta"><span>Faltan</span><b>${money(total - r)}</b></div>`;
}
export function modalResultadoVenta(v) {
  const p = pac(v.pacienteId); const d = v.pagoDet || {};
  openModal(() => `<h2>¡Venta registrada, cola feliz!</h2>
    <div class="resumen-pago">
      <div class="big"><small>Total</small><b>${money(v.total)}</b></div>
      <div><small>Forma de pago</small><b>${esc(metodoNombre(v.pago))}</b></div>
      ${v.pago === 'Efectivo' ? `<div><small>Recibido</small><b>${money(d.recibido || v.total)}</b></div><div class="big"><small>Cambio</small><b>${money(d.cambio || 0)}</b></div>` : ''}
      ${d.referencia ? `<div><small>Referencia</small><b style="font-size:16px">${esc(d.referencia)}</b></div>` : ''}
      ${d.ultimos ? `<div><small>Tarjeta${d.tarjetaTipo ? ' ' + esc(d.tarjetaTipo.toLowerCase()) : ''}</small><b>****${esc(d.ultimos)}</b></div>` : ''}
      ${d.terminal ? `<div><small>Terminal</small><b style="font-size:16px">${esc(d.terminal)}</b></div>` : ''}
      <div><small>Ticket</small><b style="font-size:16px">${v.id.slice(0, 8).toUpperCase()}</b></div>
      ${v.descuento ? `<div><small>Descuentos</small><b class="warm-t">${money(v.descuento)}</b></div>` : ''}
    </div>
    ${d.comprobante ? `<div class="row"><span class="avatar lg">${img(d.comprobante, 'Comprobante')}</span><small class="muted">Comprobante guardado</small></div>` : v.pago === 'Transferencia' ? '<div class="alert">Venta por transferencia sin comprobante: el dueño puede agregarlo en Ventas.</div>' : ''}
    ${(v.premios || []).map((x) => `<div class="alert">${esc(x)}</div>`).join('')}
    ${v.items.filter((l) => l.vacuna && l.proxima).map((l) => `<div class="row wrap box"><span class="grow"><b>${esc(l.nombre)}</b><small class="muted block">Siguiente aplicación: ${fmtFecha(l.proxima)}</small></span>${l.agendada ? '<span class="badge teal">Ya agendada</span>' : `<button class="btn sm" data-action="nuevaCita" data-pac="${v.pacienteId}" data-fecha="${l.proxima}" data-tipo="Vacuna" data-motivo="${esc('Refuerzo: ' + l.nombre)}">Agendar próxima vacuna</button>`}</div>`).join('')}
    <div class="box stack sm"><small class="lbl">Enviar ticket por WhatsApp</small>
      ${p && p.telefono ? `<a class="btn wa self-start" href="${ticketWA(v, p.telefono)}" target="_blank" rel="noopener">${icon.wa} Enviar a ${esc(p.dueno)} (${esc(p.telefono)})</a>` : `<form data-form="waTicket" data-id="${v.id}" class="row wrap"><span class="grow">${telInput('tel', '', true).replace('placeholder="10 dígitos"', 'placeholder="WhatsApp del cliente (10 dígitos)" aria-label="WhatsApp del cliente"')}</span><button class="btn wa" type="submit">${icon.wa} Enviar</button></form>`}
    </div>
    <div class="row end"><button class="btn ghost" data-action="previewTicket" data-id="${v.id}">${icon.print} Ver e imprimir ticket</button><button class="btn" data-action="closeModal">Nueva venta</button></div>`);
}

// ───────── Detalle de venta (dueño) ─────────
export function modalVenta(id) {
  openModal(() => {
    const v = st().get('ventas', id); if (!v) return '<p>Venta no encontrada.</p>';
    const p = pac(v.pacienteId); const d = v.pagoDet || {}; const u = userBy(v.usuarioId);
    return `<div class="m-head"><div><h2>Ticket ${v.id.slice(0, 8).toUpperCase()}</h2><p class="muted">${fmtFecha(v.fecha)} ${esc(v.hora)} · atendió ${esc(u ? u.nombre : '')} · ${esc(pacTxt(p))}</p></div>${v.cancelada ? '<span class="badge red">Cancelada</span>' : ''}</div>
      ${v.cancelada ? `<div class="alert">Cancelada el ${fmtFecha(v.cancelada.fecha)} por ${esc((userBy(v.cancelada.usuarioId) || {}).nombre || '')}: ${esc(v.cancelada.motivo)}</div>` : ''}
      <div class="table-wrap"><table><thead><tr><th>Concepto</th><th>Rubro</th><th class="r">Cant.</th><th class="r">Precio</th><th class="r">Desc.</th><th class="r">Importe</th></tr></thead><tbody>
        ${v.items.map((l) => `<tr><td><strong>${esc(l.nombre)}</strong></td><td>${esc(l.rubro)}</td><td class="r">${l.q}</td><td class="r">${money(l.precio)}</td><td class="r">${l.desc ? l.desc + '%' : '—'}</td><td class="r"><b>${money(lineTotal(l))}</b></td></tr>`).join('')}
      </tbody></table></div>
      <div class="resumen-pago">
        <div><small>Subtotal</small><b>${money(v.subtotal)}</b></div><div><small>Descuentos</small><b class="warm-t">${money(v.descuento || 0)}</b></div><div class="big"><small>Total</small><b>${money(v.total)}</b></div>
        <div><small>Forma de pago</small><b>${esc(metodoNombre(v.pago))}</b></div>
        ${d.terminal ? `<div><small>Terminal</small><b style="font-size:16px">${esc(d.terminal)}${d.tarjetaTipo ? ' · ' + esc(d.tarjetaTipo) : ''}</b></div>` : ''}${d.comision ? `<div><small>Comisión terminal</small><b class="warm-t">${money(d.comision)}</b></div>` : ''}
        ${v.pago === 'Efectivo' && d.recibido ? `<div><small>Recibido</small><b>${money(d.recibido)}</b></div><div><small>Cambio</small><b>${money(d.cambio || 0)}</b></div>` : ''}
        ${d.referencia ? `<div><small>Referencia</small><b style="font-size:16px">${esc(d.referencia)}</b></div>` : ''}${d.ultimos ? `<div><small>Tarjeta</small><b>****${esc(d.ultimos)}</b></div>` : ''}${v.folioReceta ? `<div><small>Receta</small><b style="font-size:16px">Folio ${esc(v.folioReceta)}</b></div>` : ''}
      </div>
      ${v.pago === 'Transferencia' ? `<div class="box stack sm"><small class="lbl">Comprobante de transferencia</small>
        ${d.comprobante ? `<button class="self-start" style="border:none;background:none;padding:0" data-action="verFoto" data-id="${d.comprobante}" aria-label="Ver comprobante ampliado"><span class="avatar xl" style="border-radius:16px">${img(d.comprobante, 'Comprobante')}</span></button>` : '<p class="hint">Sin comprobante.</p>'}
        ${esDueno() ? `${pickImg('comprobanteVenta', d.comprobante ? 'Cambiar comprobante' : 'Agregar comprobante')}${d.comprobante ? `<button class="link sm danger-t self-start" data-action="quitarComprobante" data-id="${v.id}">Quitar comprobante</button>` : ''}` : '<small class="muted">Solo el dueño puede cambiar el comprobante.</small>'}
      </div>` : ''}
      <div class="row wrap end">
        ${p && p.telefono ? `<a class="btn wa" href="${ticketWA(v, p.telefono)}" target="_blank" rel="noopener">${icon.wa} Reenviar ticket</a>` : `<form data-form="waTicket" data-id="${v.id}" class="row">${telInput('tel', '', true).replace('placeholder="10 dígitos"', 'placeholder="WhatsApp (10 dígitos)" aria-label="WhatsApp del cliente"')}<button class="btn wa" type="submit">${icon.wa}</button></form>`}
        <button class="btn ghost" data-action="previewTicket" data-id="${v.id}">${icon.print} Ticket</button>
        ${esDueno() && !v.cancelada ? `<button class="btn danger" data-action="cancelarVenta" data-id="${v.id}">Cancelar venta</button>` : ''}
      </div>`;
  }, 'wide');
}

export function modalPerfil() {
  openModal(() => `<div class="m-head">${avatar((ui.user.nombre || '?')[0], 'xl')}<div><h2>${esc(ui.user.nombre)}</h2><p class="muted">${esc(ROLES[ui.user.rol])}${isAdmin() ? ' · acceso administrativo' : ''}</p></div></div>
    <div class="stack"><button class="btn ghost" data-action="cambiarPin">Cambiar mi PIN</button><button class="btn ghost" data-action="go" data-id="ajustes">Ajustes y ayuda</button><button class="btn" data-action="logout">${icon.logout} Cambiar de usuario / salir</button></div>`);
}

// Precio editable de una línea (canasta o consulta): precio libre o por kilo
export function lineaPrecioHTML(l, k) {
  const abierto = l.variable || l.porKg || ui.editPrecio === k;
  if (!abierto) return '';
  return `<div class="row wrap linea-precio">${l.porKg ? `<label class="field"><span>Peso (kg) × ${money(l.porKg)}</span><input class="input w-auto" type="number" step="0.1" min="0" inputmode="decimal" value="${esc(l.kg || '')}" data-linea-kg="${k}" placeholder="kg"></label>` : ''}
    <label class="field"><span>${l.variable ? 'Precio (variable)' : 'Precio'}</span><input class="input w-auto" type="number" step="0.01" min="0" inputmode="decimal" value="${l.precio}" data-linea-precio="${k}"></label></div>`;
}

// Registrar una vacuna o desparasitación aplicada (en el expediente o desde Vacunas)
export function formAplicacionHTML(p, pre = {}) {
  const nombres = [...new Set(st().all('servicios').filter((x) => x.rubro === 'Vacunas' && x.activo !== false).map((x) => x.nombre.replace(/^Vacuna\s+/i, ''))
    .concat(plantillas().flatMap((pl) => pl.dosis.map((d) => d.nombre)), ['Desparasitación']))];
  const tipo = pre.tipo || 'vacuna';
  return `<form data-form="vacuna" data-id="${p.id}" ${pre.close ? 'data-close="1"' : ''} class="stack sm">
    <div class="grid g2">${field('Tipo', `<select class="input" name="tipo">${Object.entries(TIPOS_PLAN).map(([k, n]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}${field('Producto o vacuna', `<input class="input" name="vacuna" list="dl-vacunas" required value="${esc(pre.nombre || '')}" placeholder="Ej. Séxtuple, Desparasitación"><datalist id="dl-vacunas">${nombres.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`)}</div>
    <div class="grid g2">${field('Aplicada', `<input class="input" type="date" name="fecha" value="${hoy()}" required>`)}${field('Próxima (si no tiene plan)', `<input class="input" type="date" name="proxima" value="${pre.proxima || ''}">`)}</div>
    <input class="input" name="lote" placeholder="Lote (opcional)" aria-label="Lote">
    <label class="check"><input type="checkbox" name="agendar" ${st().settings.planAgendar !== false ? 'checked' : ''}><span>Agendar la siguiente dosis</span></label>
    <p class="hint">Si el paciente tiene plan, la siguiente fecha se calcula sola y las demás dosis se recorren.</p>
    <button class="btn sm" type="submit">Registrar aplicación</button></form>`;
}

// Asignar un plan al paciente
export function modalAsignarPlan(pid, tipo) {
  const p = pac(pid);
  const pls = plantillas().filter((pl) => (pl.tipo || 'vacuna') === tipo).sort((a, b) => (b.especie === p.especie) - (a.especie === p.especie));
  openModal(() => `<h2>Plan de ${TIPOS_PLAN[tipo].toLowerCase()}</h2><p class="muted">${esc(p.mascota)} · ${esc(p.especie || '')}${p.edad ? ' · ' + esc(p.edad) : ''}</p>
    ${pls.length ? `<form data-form="asignarPlan" data-id="${p.id}" data-tipo="${tipo}" class="stack">
      ${field('Plan', `<select class="input" name="plan">${pls.map((pl) => `<option value="${esc(pl.id)}">${esc(pl.titulo)}${pl.especie ? ' (' + esc(pl.especie) + ')' : ''} · ${pl.dosis.length} dosis</option>`).join('')}</select>`)}
      ${field('Fecha de la primera dosis', `<input class="input" type="date" name="inicio" value="${hoy()}" required>`)}
      <label class="check"><input type="checkbox" name="agendar" ${st().settings.planAgendar !== false ? 'checked' : ''}><span>Agendar la primera dosis pendiente</span></label>
      <p class="hint">Después puedes mover fechas, quitar o agregar dosis desde “Editar”.</p>
      <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Asignar plan</button></div></form>` : `<p class="hint">No hay planes de ${TIPOS_PLAN[tipo].toLowerCase()}. Créalos en Vacunas.</p>`}`);
}

// Editor de filas de dosis (plan del paciente o plantilla). ui.planEd = { modo, id, tipo, titulo, ..., dosis: [...] }
function filasDosisHTML(ed) {
  const pac_ = ed.modo === 'paciente';
  return `<div class="dosis-ed">${ed.dosis.map((d, k) => `<div class="dosis-fila ${d.aplicada ? 'hecha' : ''}" data-k="${k}">
      <input class="input" data-ed="nombre" value="${esc(d.nombre)}" placeholder="Vacuna o producto" aria-label="Dosis ${k + 1}">
      ${pac_ ? `<label class="field"><span>Fecha</span><input class="input" type="date" data-ed="fecha" value="${esc(d.fecha || '')}"></label><label class="field"><span>Aplicada</span><input class="input" type="date" data-ed="aplicada" value="${esc(d.aplicada || '')}"></label>`
        : `<label class="field"><span>${k === 0 ? 'Día' : 'Días después'}</span><input class="input" type="number" min="0" data-ed="dias" value="${Number(d.dias) || 0}"></label>`}
      <label class="field"><span>Refuerzo cada (días)</span><input class="input" type="number" min="0" data-ed="repite" value="${Number(d.repite) || 0}"></label>
      <button type="button" class="round" data-action="planQuitarDosis" data-k="${k}" aria-label="Quitar dosis">×</button></div>`).join('')}</div>
    <button type="button" class="btn sm ghost self-start" data-action="planAgregarDosis">+ Agregar dosis</button>`;
}
export function leerFilasPlan() {
  const ed = ui.planEd; if (!ed) return;
  document.querySelectorAll('.dosis-fila').forEach((row) => { const d = ed.dosis[Number(row.dataset.k)]; if (!d) return; row.querySelectorAll('[data-ed]').forEach((inp) => { const k = inp.dataset.ed; d[k] = ['dias', 'repite'].includes(k) ? Number(inp.value) || 0 : inp.value; }); });
  ['titulo', 'sub', 'especie', 'tipo'].forEach((k) => { const el = document.querySelector(`[data-ed-top="${k}"]`); if (el) ed[k] = el.value; });
}
export function modalPlanPaciente(pid, tipo) {
  const p = pac(pid); const pl = p.planes[tipo];
  ui.planEd = { modo: 'paciente', id: pid, tipo, titulo: pl.titulo, dosis: JSON.parse(JSON.stringify(pl.dosis)).sort((a, b) => ((a.aplicada || a.fecha) || '').localeCompare((b.aplicada || b.fecha) || '')) };
  openModal(() => `<h2>${esc(TIPOS_PLAN[tipo])} · ${esc(p.mascota)}</h2><p class="muted">Plan ${esc(ui.planEd.titulo)}. Cambia fechas, marca dosis aplicadas o agrega refuerzos.</p>
    <form data-form="planPaciente" class="stack">${filasDosisHTML(ui.planEd)}
      <p class="hint">Al guardar se mueven las citas pendientes de estas dosis a su nueva fecha.</p>
      <div class="row end"><button class="link danger-t" type="button" data-action="quitarPlanPac">Quitar plan</button><span class="grow"></span><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`, 'wide');
}
export function modalPlantilla(id) {
  const base = id ? plantillas().find((x) => x.id === id) : { titulo: '', sub: '', tipo: 'vacuna', especie: '', dosis: [{ nombre: '', dias: 0, repite: 0 }] };
  ui.planEd = { modo: 'plantilla', id: id || '', ...JSON.parse(JSON.stringify(base)) };
  openModal(() => { const ed = ui.planEd; return `<h2>${id ? 'Editar plan' : 'Nuevo plan'}</h2>
    <form data-form="plantilla" class="stack">
      <div class="grid g2">${field('Nombre del plan', `<input class="input" data-ed-top="titulo" name="titulo" required value="${esc(ed.titulo)}" placeholder="Ej. Cachorro">`)}${field('Descripción', `<input class="input" data-ed-top="sub" value="${esc(ed.sub || '')}" placeholder="Ej. Perro desde 6 semanas">`)}</div>
      <div class="grid g2">${field('Tipo', `<select class="input" data-ed-top="tipo">${Object.entries(TIPOS_PLAN).map(([k, n]) => `<option value="${k}" ${ed.tipo === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}${field('Especie', `<select class="input" data-ed-top="especie">${['', 'Perro', 'Gato', 'Ave', 'Otro'].map((e) => `<option value="${e}" ${ed.especie === e ? 'selected' : ''}>${e || 'Todas'}</option>`).join('')}</select>`)}</div>
      ${filasDosisHTML(ed)}
      <p class="hint">“Días después” se cuenta desde la dosis anterior. “Refuerzo” repite esa dosis cada cierto tiempo (365 = cada año, 90 = cada 3 meses). Los pacientes que ya tienen este plan no cambian.</p>
      <div class="row end">${id ? '<button class="link danger-t" type="button" data-action="borrarPlantilla">Eliminar plan</button>' : ''}<span class="grow"></span><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar plan</button></div></form>`; }, 'wide');
}
