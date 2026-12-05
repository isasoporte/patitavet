// Ventanas ampliadas: pacientes, consulta, cobro, ventas, productos, hospital y más.
import { esc, money, hoy, addDays, diffDays, fmtFecha, waLink, patita, icon } from './util.js';
import {
  st, ui, hasEst, esDueno, isAdmin, esVet, canAccess, pac, pacTxt, userBy, byHora, lineTotal, precioFinal, CATS, jaulaNombre, ROLES,
  img, avatar, avatarPac, chip, toggleBtn, pacOptions, field, pickImg, openModal
} from './core.js';
import { ticketWA } from './docs.js';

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
      ${progs.length ? `<div class="box stack sm"><small class="lbl">Tarjetas de fidelidad</small>${progs.map((f) => { const n = (p.sellos || {})[f.id] || 0; return `<div><div class="row"><strong class="grow">${esc(f.nombre)} · ${Math.min(n, f.sellos)} de ${f.sellos}</strong>${n >= f.sellos ? `<button class="btn sm warm" data-action="canjear" data-id="${p.id}" data-f="${f.id}">Canjear: ${esc(f.premio)}</button>` : ''}</div><div class="sellos">${Array.from({ length: f.sellos }, (_, i) => patita(i < n ? '#0F766E' : '#CFE3DC', '#F2F8F5', 26)).join('')}</div></div>`; }).join('')}</div>` : ''}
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
        <div class="stack sm"><h3>Vacunas</h3>
          ${esVet() ? `<form data-form="vacuna" data-id="${p.id}" class="stack sm"><input class="input" name="vacuna" list="dl-vacunas" placeholder="Vacuna" required aria-label="Vacuna"><datalist id="dl-vacunas"><option>Antirrábica</option><option>Polivalente</option><option>Parvovirus</option><option>Triple felina</option><option>Leucemia felina</option><option>Bordetella</option><option>Desparasitación</option></datalist><div class="grid g2">${field('Aplicada', `<input class="input" type="date" name="fecha" value="${hoy()}" required>`)}${field('Próxima', `<input class="input" type="date" name="proxima" value="${addDays(hoy(), 365)}">`)}</div><input class="input" name="lote" placeholder="Lote (opcional)" aria-label="Lote"><button class="btn sm" type="submit">Registrar vacuna</button></form>` : ''}
          ${vacs.length ? vacs.map((v) => `<div class="hist"><strong>${esc(v.vacuna)}</strong><small class="block muted">Aplicada ${fmtFecha(v.fecha)}${v.proxima ? ' · próxima ' + fmtFecha(v.proxima) : ''}${v.lote ? ' · lote ' + esc(v.lote) : ''}</small></div>`).join('') : '<p class="hint">Sin vacunas registradas.</p>'}</div>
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
      <div class="grid g2">${field('Nombre del dueño *', `<input class="input" name="dueno" required value="${esc(p.dueno)}">`)}${field('WhatsApp (10 dígitos)', `<input class="input" name="telefono" type="tel" inputmode="tel" value="${esc(p.telefono)}">`)}
      ${field('Correo', `<input class="input" name="correo" type="email" value="${esc(p.correo)}">`)}</div>
      ${field('Notas', `<textarea class="input" name="notas" rows="2">${esc(p.notas)}</textarea>`)}
      <label class="check"><input type="checkbox" name="promos" ${p.promos ? 'checked' : ''}><span>Acepta recibir promociones por WhatsApp. Se le informó el aviso de privacidad de ${esc(st().settings.clinica)}.</span></label>
      ${!id && canAccess('consulta') ? `<div class="box stack sm"><label class="check"><input type="checkbox" name="aConsulta" checked><span><b>Pasa a consulta ahora</b>: el veterinario lo verá en su sala de espera con estos datos.</span></label>
        <div class="grid g2">${field('Motivo de la consulta', '<input class="input" name="motivo" placeholder="Ej. Vómito desde ayer">')}${field('Veterinario', `<select class="input" name="vetId"><option value="">El que esté libre</option>${vets.map((v) => `<option value="${v.id}">${esc(v.nombre)}</option>`).join('')}</select>`)}</div></div>` : ''}
      <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn warm" type="submit">Guardar paciente</button></div>
    </form>`, 'wide');
}

// Mandar a un paciente ya registrado a la sala de espera
export function modalTurno(pacId) {
  const vets = st().all('users').filter((u) => u.activo !== false && (u.rol === 'vet' || (u.rol === 'admin' && u.cedula)));
  openModal(() => `<h2>Pasar a consulta</h2><form data-form="turno" class="stack">
    ${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(pacId || '')}</select>`)}
    ${field('Motivo', '<input class="input" name="motivo" placeholder="Ej. Revisión, vacuna, cojea de una pata">')}
    ${field('Veterinario', `<select class="input" name="vetId"><option value="">El que esté libre</option>${vets.map((v) => `<option value="${v.id}">${esc(v.nombre)}</option>`).join('')}</select>`)}
    <button class="btn warm" type="submit">Mandar a sala de espera</button></form>`);
}

// ───────── Consulta del veterinario ─────────
export function modalConsulta(turnoId) {
  const t = st().get('turnos', turnoId); const p = pac(t.pacienteId);
  const srv = st().all('servicios').filter((s) => s.activo !== false && s.rubro === 'Consultas');
  const c = t.borrador || {};
  openModal(() => `<div class="m-head">${avatarPac(p, 'xl teal')}<div><h2>Consulta · ${esc(p.mascota)}</h2><p class="muted">Llegó ${new Date(t.llegada).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })} · registró ${esc((userBy(t.creadoPor) || {}).nombre || 'recepción')}</p></div></div>
    <form data-form="consulta" data-id="${t.id}" class="stack">
      <div class="grid g340">
        <div class="stack sm"><h3>Datos del paciente <small class="muted">(puedes corregirlos)</small></h3>
          <div class="grid g2">${field('Mascota', `<input class="input" name="mascota" required value="${esc(p.mascota)}">`)}${field('Especie', `<select class="input" name="especie">${['Perro', 'Gato', 'Ave', 'Conejo', 'Roedor', 'Reptil', 'Otro'].map((e) => `<option ${p.especie === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
          ${field('Raza', `<input class="input" name="raza" value="${esc(p.raza || '')}">`)}${field('Sexo', `<select class="input" name="sexo"><option value="">—</option>${['Macho', 'Hembra'].map((e) => `<option ${p.sexo === e ? 'selected' : ''}>${e}</option>`).join('')}</select>`)}
          ${field('Edad', `<input class="input" name="edad" value="${esc(p.edad || '')}">`)}${field('Dueño', `<input class="input" name="dueno" required value="${esc(p.dueno)}">`)}
          ${field('WhatsApp', `<input class="input" name="telefono" type="tel" value="${esc(p.telefono || '')}">`)}${field('Alergias', `<input class="input" name="alergias" value="${esc(p.alergias || '')}">`)}</div>
        </div>
        <div class="stack sm"><h3>Exploración</h3>
          ${field('Motivo de consulta', `<input class="input" name="motivo" value="${esc(c.motivo ?? t.motivo ?? '')}">`)}
          <div class="grid g4">${field('Peso (kg)', `<input class="input" name="peso" inputmode="decimal" value="${esc(c.peso ?? p.peso ?? '')}">`)}${field('Temp. °C', `<input class="input" name="temp" inputmode="decimal" value="${esc(c.temp || '')}">`)}${field('FC', `<input class="input" name="fc" inputmode="numeric" value="${esc(c.fc || '')}">`)}${field('FR', `<input class="input" name="fr" inputmode="numeric" value="${esc(c.fr || '')}">`)}</div>
          ${field('Hallazgos', `<textarea class="input" name="hallazgos" rows="2">${esc(c.hallazgos || '')}</textarea>`)}
        </div>
      </div>
      <div class="grid g2">${field('Diagnóstico', `<textarea class="input" name="diagnostico" rows="2">${esc(c.diagnostico || '')}</textarea>`)}${field('Tratamiento e indicaciones', `<textarea class="input" name="tratamiento" rows="2">${esc(c.tratamiento || '')}</textarea>`)}</div>
      ${field('Fotos o estudios (radiografías, heridas, análisis)', pickImg('consulta', 'Agregar fotos', '', true))}
      <div class="box stack sm"><small class="lbl">Cobrar en caja</small>
        <div class="chips">${srv.map((s, i) => `<label class="chip chk" style="display:inline-flex;align-items:center;gap:8px"><input type="checkbox" name="srv" value="${s.id}" ${i === 0 ? 'checked' : ''} style="accent-color:var(--teal)">${esc(s.nombre)} · ${money(s.precio)}</label>`).join('')}</div>
        <small class="muted">Se manda a caja como “Por cobrar”; la cajera lo carga con un toque.</small></div>
      <label class="check"><input type="checkbox" name="receta"><span>Hacer receta al terminar</span></label>
      <div class="row end"><button class="btn ghost" type="button" data-action="guardarBorrador" data-id="${t.id}">Guardar y seguir después</button><button class="btn" type="submit">Terminar consulta</button></div>
    </form>`, 'wide');
}

// ───────── Cita ─────────
export function modalCita(citaId, pacId) {
  const c = citaId ? st().get('citas', citaId) : { pacienteId: pacId || '', fecha: ui.agendaFecha < hoy() ? hoy() : ui.agendaFecha, hora: '10:00', tipo: 'Consulta', motivo: '' };
  const tipos = ['Consulta', 'Vacuna', 'Cirugía', 'Otro'].concat(hasEst() ? ['Estética'] : []);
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
    <div class="row end"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`);
}
export function modalServicioForm(id) {
  const s = id ? st().get('servicios', id) : { nombre: '', precio: '', rubro: 'Consultas', activo: true };
  const rubros = ['Consultas'].concat(['estetica', 'plus'].includes(st().settings.edicion) ? ['Estética'] : [], ['hospital', 'plus'].includes(st().settings.edicion) ? ['Hospital'] : []);
  openModal(() => `<h2>${id ? 'Editar servicio' : 'Nuevo servicio'}</h2><form data-form="servicio" data-id="${id || ''}" class="stack">
    ${field('Nombre', `<input class="input" name="nombre" required value="${esc(s.nombre)}">`)}
    <div class="grid g2">${field('Precio', `<input class="input" type="number" step="0.01" min="0" name="precio" required value="${s.precio}">`)}${field('Rubro', `<select class="input" name="rubro">${rubros.map((r) => `<option ${s.rubro === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`)}</div>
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
  ui.cobro = ui.cobro || { metodo: ui.pago || 'Efectivo', recibido: '', referencia: '', ultimos: '', folio: '' };
  const conReceta = ui.cart.some((l) => l.grupo === 'I' || l.grupo === 'II');
  openModal(() => {
    const c = ui.cobro;
    const sugeridos = [...new Set([total, Math.ceil(total / 50) * 50, Math.ceil(total / 100) * 100, 200, 500, 1000].filter((v) => v >= total))].sort((a, b) => a - b).slice(0, 5);
    return `<h2>Cobrar</h2>
      <div class="pay-total"><span>Total a cobrar</span><b>${money(total)}</b></div>
      <div class="chips g3c">${['Efectivo', 'Tarjeta', 'Transferencia'].map((m) => chip(m, 'cobroMetodo', { m }, c.metodo === m)).join('')}</div>
      ${c.metodo === 'Efectivo' ? `
        ${field('¿Con cuánto paga?', `<input class="input big" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(c.recibido)}" data-cobro="recibido" placeholder="${total.toFixed(2)}">`)}
        <div class="quickcash">${sugeridos.map((v) => `<button class="chip" data-action="cobroRapido" data-v="${v}">${v === total ? 'Exacto' : money(v)}</button>`).join('')}</div>
        <div id="part-cambio">${cambioHTML()}</div>` : ''}
      ${c.metodo === 'Tarjeta' ? `<div class="grid g2">${field('Últimos 4 dígitos (opcional)', `<input class="input" inputmode="numeric" maxlength="4" value="${esc(c.ultimos)}" data-cobro="ultimos">`)}${field('Número de autorización (opcional)', `<input class="input" value="${esc(c.referencia)}" data-cobro="referencia">`)}</div>` : ''}
      ${c.metodo === 'Transferencia' ? `${field('Referencia o clave de rastreo', `<input class="input" value="${esc(c.referencia)}" data-cobro="referencia">`)}
        ${field('Comprobante de la transferencia', pickImg('comprobante', 'Foto del comprobante'))}
        <p class="hint">El comprobante queda guardado en la venta. Después solo el dueño lo puede cambiar.</p>` : ''}
      ${conReceta ? field('Folio de receta (NOM-064) *', `<input class="input" value="${esc(c.folio)}" data-cobro="folio" placeholder="Obligatorio por llevar medicamento con receta">`) : ''}
      <div class="row end"><button class="btn ghost" data-action="closeModal">Volver</button><button class="btn warm big" data-action="confirmarCobro" style="width:auto;flex:1">Confirmar cobro</button></div>`;
  });
}
export function cambioHTML() {
  const total = totalCanasta(); const r = Number(ui.cobro.recibido);
  if (!ui.cobro.recibido) return `<div class="cambio"><span>Cambio</span><b>${money(0)}</b></div>`;
  return r >= total ? `<div class="cambio"><span>Cambio a entregar</span><b>${money(r - total)}</b></div>` : `<div class="cambio falta"><span>Faltan</span><b>${money(total - r)}</b></div>`;
}
export function modalResultadoVenta(v) {
  const p = pac(v.pacienteId); const d = v.pagoDet || {};
  openModal(() => `<h2>¡Venta registrada, cola feliz!</h2>
    <div class="resumen-pago">
      <div class="big"><small>Total</small><b>${money(v.total)}</b></div>
      <div><small>Forma de pago</small><b>${esc(v.pago)}</b></div>
      ${v.pago === 'Efectivo' ? `<div><small>Recibido</small><b>${money(d.recibido || v.total)}</b></div><div class="big"><small>Cambio</small><b>${money(d.cambio || 0)}</b></div>` : ''}
      ${d.referencia ? `<div><small>Referencia</small><b style="font-size:16px">${esc(d.referencia)}</b></div>` : ''}
      ${d.ultimos ? `<div><small>Tarjeta</small><b>****${esc(d.ultimos)}</b></div>` : ''}
      <div><small>Ticket</small><b style="font-size:16px">${v.id.slice(0, 8).toUpperCase()}</b></div>
      ${v.descuento ? `<div><small>Descuentos</small><b class="warm-t">${money(v.descuento)}</b></div>` : ''}
    </div>
    ${d.comprobante ? `<div class="row"><span class="avatar lg">${img(d.comprobante, 'Comprobante')}</span><small class="muted">Comprobante guardado</small></div>` : v.pago === 'Transferencia' ? '<div class="alert">Venta por transferencia sin comprobante: el dueño puede agregarlo en Ventas.</div>' : ''}
    ${(v.premios || []).map((x) => `<div class="alert">${esc(x)}</div>`).join('')}
    <div class="box stack sm"><small class="lbl">Enviar ticket por WhatsApp</small>
      ${p && p.telefono ? `<a class="btn wa self-start" href="${ticketWA(v, p.telefono)}" target="_blank" rel="noopener">${icon.wa} Enviar a ${esc(p.dueno)} (${esc(p.telefono)})</a>` : `<form data-form="waTicket" data-id="${v.id}" class="row wrap"><input class="input grow" type="tel" inputmode="tel" name="tel" placeholder="WhatsApp del cliente (10 dígitos)" required aria-label="WhatsApp del cliente"><button class="btn wa" type="submit">${icon.wa} Enviar</button></form>`}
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
        <div><small>Forma de pago</small><b>${esc(v.pago)}</b></div>
        ${v.pago === 'Efectivo' && d.recibido ? `<div><small>Recibido</small><b>${money(d.recibido)}</b></div><div><small>Cambio</small><b>${money(d.cambio || 0)}</b></div>` : ''}
        ${d.referencia ? `<div><small>Referencia</small><b style="font-size:16px">${esc(d.referencia)}</b></div>` : ''}${d.ultimos ? `<div><small>Tarjeta</small><b>****${esc(d.ultimos)}</b></div>` : ''}${v.folioReceta ? `<div><small>Receta</small><b style="font-size:16px">Folio ${esc(v.folioReceta)}</b></div>` : ''}
      </div>
      ${v.pago === 'Transferencia' ? `<div class="box stack sm"><small class="lbl">Comprobante de transferencia</small>
        ${d.comprobante ? `<button class="self-start" style="border:none;background:none;padding:0" data-action="verFoto" data-id="${d.comprobante}" aria-label="Ver comprobante ampliado"><span class="avatar xl" style="border-radius:16px">${img(d.comprobante, 'Comprobante')}</span></button>` : '<p class="hint">Sin comprobante.</p>'}
        ${esDueno() ? `${pickImg('comprobanteVenta', d.comprobante ? 'Cambiar comprobante' : 'Agregar comprobante')}${d.comprobante ? `<button class="link sm danger-t self-start" data-action="quitarComprobante" data-id="${v.id}">Quitar comprobante</button>` : ''}` : '<small class="muted">Solo el dueño puede cambiar el comprobante.</small>'}
      </div>` : ''}
      <div class="row wrap end">
        ${p && p.telefono ? `<a class="btn wa" href="${ticketWA(v, p.telefono)}" target="_blank" rel="noopener">${icon.wa} Reenviar ticket</a>` : `<form data-form="waTicket" data-id="${v.id}" class="row"><input class="input" type="tel" name="tel" placeholder="WhatsApp" required aria-label="WhatsApp"><button class="btn wa" type="submit">${icon.wa}</button></form>`}
        <button class="btn ghost" data-action="previewTicket" data-id="${v.id}">${icon.print} Ticket</button>
        ${esDueno() && !v.cancelada ? `<button class="btn danger" data-action="cancelarVenta" data-id="${v.id}">Cancelar venta</button>` : ''}
      </div>`;
  }, 'wide');
}

export function modalPerfil() {
  openModal(() => `<div class="m-head">${avatar((ui.user.nombre || '?')[0], 'xl')}<div><h2>${esc(ui.user.nombre)}</h2><p class="muted">${esc(ROLES[ui.user.rol])}${isAdmin() ? ' · acceso administrativo' : ''}</p></div></div>
    <div class="stack"><button class="btn ghost" data-action="cambiarPin">Cambiar mi PIN</button><button class="btn" data-action="logout">${icon.logout} Cambiar de usuario / salir</button></div>`);
}
