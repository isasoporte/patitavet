import { CONFIG } from './config.js';
// Pantallas principales y partes que se refrescan solas.
import { esc, money, hoy, addDays, diffDays, fmtFecha, fmtMes, fmtFechaLarga, initials, waLink, patita, icon } from './util.js';
import {
  st, ui, EDICIONES, ROLES, SCREENS, ed, hasEst, hasHosp, esDueno, isAdmin, esVet, canAccess, pac, pacTxt, userBy, fill, byHora, lineTotal, precioFinal,
  serviciosVisibles, CATS, ETAPAS, jaulaNombre, internadosActivos, turnosHoy, cobrosPendientes, ventasValidas, estadoVac, proximaDosis, minutosDesde,
  img, avatar, avatarPac, chip, empty, toggleBtn, pacOptions, field, btnNuevoPaciente, pickImg, tema, PALETAS, TEMAS_MARCA, FUENTES, TAMANOS, INTERFACES, interfazActual,
  METODOS, metodoNombre, terminales, telInput, rubros, enHorario, descEfectivo, grupos4, datosTransfer, mensajeTransfer, MSG_TRANSFER, conUbicacion
} from './core.js';
import { lineaPrecioHTML } from './modals.js';
import { barraCajaHTML, cajaTabHTML } from './caja.js';
import { vacunasPendientes, mensajeAviso, plantillas, TIPOS_PLAN, MSG_DESP } from './planes.js';
import { FAQ, fondoUrlActual } from './extras.js';
import { datosMes, datosRango, datosPeriodo, porDia, PERIODOS_CONTA } from './docs.js';
import { SETTINGS_BASE } from './store.js';

const TINT = { Alimento: ['#FFEDD5', '#C2410C'], Higiene: ['#CCFBF1', '#0F766E'], Accesorios: ['#EDE9FE', '#7C3AED'], Juguetes: ['#FCE7F3', '#BE185D'], Farmacia: ['#E0F2FE', '#0369A1'] };

export const SCREEN_RENDER = {
  inicio() {
    const h = new Date().getHours();
    const saludo = h < 12 ? '¡Guau, buenos días' : h < 19 ? '¡Miau, buenas tardes' : '¡Buenas noches';
    const n = ui.user.nombre.split(' ');
    const nombre = /^Dra?\.$/.test(n[0]) ? ui.user.nombre : n[0];
    const citas = st().all('citas').filter((c) => c.fecha === hoy() && c.estado !== 'Cancelada').sort(byHora);
    const quick = [['consulta', 'Sala de espera', '#0369A1', 'go'], ['venta', 'Vender', '#C2410C', 'go'], ['agenda', 'Nueva cita', '#0F766E', 'nuevaCita'], ['receta', 'Receta', '#BE185D', 'go'], ['estetica', 'Estética', '#7C3AED', 'go'], ['hospital', 'Internados', '#B45309', 'go'], ['ventas', 'Ventas', '#115E59', 'go'], ['promos', 'Promociones', '#9D174D', 'go']]
      .filter((q) => canAccess(q[0])).slice(0, 5);
    const espera = canAccess('consulta') ? turnosHoy().filter((t) => t.estado !== 'terminado') : [];
    const vac = canAccess('vacunas') ? vacunasPendientes().slice(0, 4) : [];
    const bajo = canAccess('venta') ? st().all('productos').filter((p) => p.activo !== false && p.stock <= p.minimo) : [];
    const est = canAccess('estetica') ? st().all('estetica').filter((e) => !e.entregado) : [];
    const ints = canAccess('hospital') ? internadosActivos() : [];
    const porCobrar = canAccess('venta') ? cobrosPendientes() : [];
    return `<div class="stack">
      <div class="card hero"><div class="row wrap"><div class="grow"><h2>${saludo}, ${esc(nombre)}!</h2><p class="muted">${ui.user.rol === 'estilista' ? `Hay ${est.length} peludito${est.length === 1 ? '' : 's'} en estética.` : `Hoy te esperan ${citas.length} colita${citas.length === 1 ? '' : 's'} en agenda${espera.length ? ` y ${espera.length} en sala de espera` : ''}.`} Vamos paso a pasito.</p></div>${ui.user.rol === 'estilista' ? `<button class="btn-hero" data-action="nuevoEstetica"><span class="ico">${icon.plus}</span>Recibir mascota</button>` : btnNuevoPaciente()}</div></div>
      <div class="quick">${quick.map(([id, l, c, a]) => `<button class="qbtn lift" data-action="${a}" data-id="${id}">${patita(c, '#FFFFFF', 60)}<span>${l}</span></button>`).join('')}</div>
      <div class="grid g300">
        ${canAccess('consulta') ? `<div class="card"><div class="card-h"><h3>Sala de espera</h3><button class="link" data-action="go" data-id="consulta">Ver todo</button></div>
          ${espera.length ? espera.slice(0, 4).map((t) => { const p = pac(t.pacienteId); return `<button class="rowbtn lift" data-action="go" data-id="consulta">${avatarPac(p, 'teal')}<span class="grow"><strong>${esc(p ? p.mascota : '')}</strong><small>${esc(t.motivo)}</small></span><span class="tag ${t.estado === 'consulta' ? 'teal' : 'warm'}">${t.estado === 'consulta' ? 'En consulta' : minutosDesde(t.llegada) + ' min'}</span></button>`; }).join('') : empty('Nadie esperando. ¡Sala tranquila!')}</div>` : ''}
        ${porCobrar.length ? `<div class="card warm-card"><div class="card-h"><h3>Por cobrar</h3><button class="link" data-action="go" data-id="venta">Ir a caja</button></div>${porCobrar.slice(0, 4).map((c) => { const p = pac(c.pacienteId); return `<div class="mini"><strong>${esc(p ? p.mascota : '')} · ${money(c.items.reduce((a, l) => a + lineTotal(l), 0))}</strong><small>${esc(c.origen)} · ${esc((userBy(c.usuarioId) || {}).nombre || '')}</small></div>`; }).join('')}</div>` : ''}
        ${canAccess('agenda') ? `<div class="card"><div class="card-h"><h3>Citas de hoy</h3><button class="link" data-action="go" data-id="agenda">Ver agenda</button></div>
          ${citas.length ? citas.slice(0, 5).map((c) => { const p = pac(c.pacienteId); return `<button class="rowbtn lift" data-action="verPaciente" data-id="${c.pacienteId}">${avatarPac(p, 'warm')}<span class="grow"><strong>${esc(p ? p.mascota : 'Paciente')}</strong><small>${esc(c.motivo)}</small></span><span class="hora">${esc(c.hora)}</span></button>`; }).join('') : empty('Sin citas hoy. Buen momento para mandar recordatorios.')}
        </div>` : ''}
        ${canAccess('vacunas') ? `<div class="card warm-card"><div class="card-h"><h3>Vacunas por vencer</h3><button class="link" data-action="go" data-id="vacunas">Ver todas</button></div>
          ${vac.length ? vac.map((v) => { const p = pac(v.pacienteId); return `<div class="mini"><strong>${esc(p.mascota)} · ${esc(v.vacuna)}</strong><small>${estadoVac(v.dias)} · ${esc(p.dueno)}</small></div>`; }).join('') : empty('Todas las colitas al día.')}</div>` : ''}
        ${bajo.length ? `<div class="card"><div class="card-h"><h3>Se está acabando</h3><button class="link" data-action="goInventario">Inventario</button></div>${bajo.slice(0, 5).map((p) => `<div class="mini"><strong>${esc(p.nombre)}</strong><small class="danger-t">Quedan ${p.stock} (mínimo ${p.minimo})</small></div>`).join('')}</div>` : ''}
        ${canAccess('estetica') ? `<div class="card"><div class="card-h"><h3>Estética hoy</h3><button class="link" data-action="go" data-id="estetica">Ver tablero</button></div><div class="grid g2">${ETAPAS.map((nm, i) => `<div class="stat"><b>${est.filter((e) => e.etapa === i).length}</b><small>${nm}</small></div>`).join('')}</div></div>` : ''}
        ${canAccess('hospital') ? `<div class="card"><div class="card-h"><h3>Internados</h3><button class="link" data-action="go" data-id="hospital">Ver hospital</button></div>${ints.length ? ints.map((i) => { const p = pac(i.pacienteId); return `<button class="rowbtn lift" data-action="verInternado" data-id="${i.id}"><span class="grow"><strong>${esc(p ? p.mascota : '')} · ${esc(jaulaNombre(i.jaulaId))}</strong><small>${esc(i.motivo)} · próxima: ${esc(proximaDosis(i))}</small></span></button>`; }).join('') : empty('Sin internados. ¡Todos en casita!')}</div>` : ''}
      </div></div>`;
  },

  consulta() {
    const ts = turnosHoy();
    const col = (estado, titulo, vacio) => {
      const its = ts.filter((t) => t.estado === estado).sort((a, b) => a.llegada.localeCompare(b.llegada));
      return `<div class="col"><div class="col-h"><strong>${titulo}</strong><span class="badge">${its.length}</span></div>${its.length ? its.map(turnoCard).join('') : `<p class="hint center">${vacio}</p>`}</div>`;
    };
    return `<div class="stack">
      <div class="row wrap"><p class="muted grow">Recepción recibe al paciente (primera vez, seguimiento o ya conocido) y lo manda aquí; al veterinario le llega un aviso con sus datos.</p>${btnNuevoPaciente()}</div>
      <div class="kanban">${col('espera', 'En espera', 'Nadie esperando.')}${col('consulta', 'En consulta', 'Consultorio libre.')}${col('terminado', 'Atendidos hoy', 'Aún nadie.')}</div>
    </div>`;
  },

  venta() {
    const tabs = [['vender', 'Vender'], ['caja', 'Caja y corte'], ['inventario', 'Inventario'], ['servicios', 'Servicios y precios']];
    let body = '';
    if (ui.ventaTab === 'vender') {
      const cats = ['Todo', ...CATS, 'Servicios'];
      body = `${barraCajaHTML()}<div class="pos">
        <div class="pos-main">
          <label class="search">${icon.search}<input type="search" data-filter="prod" value="${esc(ui.filtros.prod)}" placeholder="Busca por nombre: croquetas, collar, shampoo…" aria-label="Buscar artículo por nombre"></label>
          <div class="chips">${cats.map((c) => chip(c, 'setCat', { c }, ui.cat === c)).join('')}</div>
          <div id="part-prod">${PARTS.prod()}</div>
        </div>
        <aside class="pos-cart card" id="part-cart">${PARTS.cart()}</aside>
      </div>`;
    } else if (ui.ventaTab === 'inventario') {
      const ps = st().all('productos').slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
      body = `<div class="card"><div class="card-h"><h3>Inventario</h3>${isAdmin() ? '<div class="row wrap"><button class="btn ghost sm" data-action="plantillaInventario">Descargar plantilla</button><label class="btn ghost sm">Importar desde Excel<input type="file" accept=".xlsx,.csv,text/csv" data-change="importarInventario" hidden></label><button class="btn" data-action="editarProducto">+ Nuevo producto</button></div>' : ''}</div>
        <div class="table-wrap"><table><thead><tr><th></th><th>Producto</th><th>Categoría</th><th>Precio</th><th>Desc.</th><th>Existencia</th><th>Receta</th><th></th></tr></thead><tbody>
        ${ps.map((p) => `<tr class="${p.activo === false ? 'off' : ''}"><td>${p.foto ? `<span class="avatar">${img(p.foto, '')}</span>` : ''}</td><td><strong>${esc(p.nombre)}</strong></td><td>${esc(p.cat)}</td><td>${money(p.precio)}</td><td>${p.desc ? p.desc + '%' : '—'}</td><td class="${p.stock <= p.minimo ? 'danger-t' : ''}"><b>${p.stock}</b> <small>(mín. ${p.minimo})</small></td><td>${p.grupo ? 'Grupo ' + p.grupo : 'Libre'}</td><td class="actions"><button class="btn sm ghost" data-action="entradaStock" data-id="${p.id}">+ Entrada</button>${isAdmin() ? `<button class="btn sm ghost" data-action="editarProducto" data-id="${p.id}">Editar</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    } else if (ui.ventaTab === 'caja') {
      body = cajaTabHTML();
    } else {
      body = `<div class="card"><div class="card-h"><h3>Servicios y precios</h3>${isAdmin() ? '<button class="btn" data-action="editarServicio">+ Nuevo servicio</button>' : ''}</div>
        <div class="table-wrap"><table><thead><tr><th>Servicio</th><th>Precio</th><th></th></tr></thead><tbody>
        ${rubros().map((r) => { const ss = serviciosVisibles().filter((s) => s.rubro === r).sort((a, b) => a.nombre.localeCompare(b.nombre)); return ss.length ? `<tr class="grupo"><th colspan="3">${esc(r)} <small class="muted">(${ss.length})</small></th></tr>` + ss.map((s) => `<tr><td><strong>${esc(s.nombre)}</strong>${s.variable ? ' <span class="badge warm">Precio variable</span>' : ''}${s.porKg ? ` <span class="badge">${money(s.porKg)} por kg</span>` : ''}${s.horaDesde ? ` <span class="badge teal">${esc(s.horaDesde)}–${esc(s.horaHasta)}</span>` : ''}</td><td>${s.variable && !s.precio ? '—' : money(s.precio)}${s.variable && s.precio ? ' <small class="muted">desde</small>' : ''}</td><td class="actions">${isAdmin() ? `<button class="btn sm ghost" data-action="editarServicio" data-id="${s.id}">Editar</button>` : ''}</td></tr>`).join('') : ''; }).join('')}
        </tbody></table></div></div>`;
    }
    return `<div class="stack"><div class="chips">${tabs.map(([id, l]) => chip(l, 'ventaTab', { id }, ui.ventaTab === id)).join('')}</div>${body}</div>`;
  },

  pacientes() {
    const ps = st().all('pacientes'); const si = ps.filter((p) => p.promos).length;
    return `<div class="stack">
      <div class="row wrap">
        <label class="search grow">${icon.search}<input type="search" data-filter="pac" value="${esc(ui.filtros.pac)}" placeholder="Busca mascota, dueño o teléfono" aria-label="Buscar paciente"></label>
        ${btnNuevoPaciente()}
      </div>
      <div class="row wrap"><span class="muted">Promociones:</span>${[['todos', `Todos (${ps.length})`], ['si', `Sí reciben (${si})`], ['no', `No reciben (${ps.length - si})`]].map(([k, l]) => chip(l, 'pacFiltro', { k }, ui.pacFiltro === k)).join('')}</div>
      <div id="part-pac">${PARTS.pac()}</div></div>`;
  },

  agenda() {
    const f = ui.agendaFecha;
    const citas = st().all('citas').filter((c) => c.fecha === f).sort(byHora);
    const prox = st().all('citas').filter((c) => c.fecha > hoy() && c.fecha <= addDays(hoy(), 7) && c.estado !== 'Cancelada').sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    return `<div class="stack">
      <div class="row wrap">
        <button class="btn ghost" data-action="agendaMover" data-d="-1" aria-label="Día anterior">←</button>
        <button class="btn ghost" data-action="agendaHoy">Hoy</button>
        <button class="btn ghost" data-action="agendaMover" data-d="1" aria-label="Día siguiente">→</button>
        <input type="date" class="input w-auto" value="${f}" data-change="agendaFecha" aria-label="Fecha">
        <strong class="grow cap">${fmtFechaLarga(f)}</strong>
        <button class="btn warm" data-action="nuevaCita">+ Nueva cita</button>
      </div>
      <div class="grid g-agenda">
        <div class="stack">${citas.length ? citas.map(citaRow).join('') : empty('No hay citas este día. ¡Agenda una sin perder la huella!')}</div>
        <div class="card"><h3>Próximos 7 días</h3>${prox.length ? prox.map((c) => { const p = pac(c.pacienteId); return `<div class="mini"><strong>${fmtFecha(c.fecha)} · ${esc(c.hora)}</strong><small>${esc(p ? p.mascota : '')} · ${esc(c.motivo)}</small></div>`; }).join('') : empty('Nada agendado todavía.')}
          <p class="hint">“Llegó” manda al paciente a la sala de espera del veterinario.</p></div>
      </div></div>`;
  },

  receta() {
    const rs = st().all('recetas').slice().sort((a, b) => b.folio - a.folio);
    const u = ui.user;
    return `<div class="grid g340">
      <form class="card stack" data-form="receta">
        <h3>Nueva receta · folio ${st().settings.folioReceta}</h3>
        ${!u.cedula && !st().settings.cedulaMvz ? '<div class="alert">Agrega la cédula profesional (en Usuarios o en Ajustes › Clínica y cobros) para que salga en la receta.</div>' : ''}
        ${field('Paciente', `<select class="input" name="pacienteId" required>${pacOptions(ui.recetaPac || '')}</select>`)}
        ${field('Grupo (NOM-064-ZOO)', `<select class="input" name="grupo"><option value="I">Grupo I · receta cuantificada (original y copia)</option><option value="II" selected>Grupo II · receta simple</option><option value="III">Grupo III · venta libre</option></select>`)}
        <div class="grid g2">${field('Medicamento', '<input class="input" name="medicamento" required>')}${field('Presentación', '<input class="input" name="presentacion" placeholder="Ej. frasco 50 ml">')}</div>
        <div class="grid g2">${field('Cantidad', '<input class="input" name="cantidad" required placeholder="Ej. 1 frasco">')}${field('Duración', '<input class="input" name="duracion" placeholder="Ej. 7 días">')}</div>
        ${field('Indicaciones', '<textarea class="input" name="indicaciones" rows="3" required placeholder="Dosis, vía, horario"></textarea>')}
        <button class="btn" type="submit">Guardar y ver receta</button>
        <button class="btn ghost" type="button" data-action="recetarioBlanco">${icon.print} Imprimir recetario en blanco</button>
      </form>
      <div class="card stack">
        <div class="card-h"><h3>Recetas emitidas</h3>${rs.length ? `<button class="btn sm ghost" data-action="exportRecetas">${icon.download} Libro (CSV)</button>` : ''}</div>
        ${rs.length ? `<div class="table-wrap"><table><thead><tr><th>Folio</th><th>Fecha</th><th>Paciente</th><th>Medicamento</th><th>Grupo</th><th></th></tr></thead><tbody>${rs.slice(0, 30).map((r) => { const p = pac(r.pacienteId); return `<tr><td>${r.folio}</td><td>${fmtFecha(r.fecha)}</td><td>${esc(p ? p.mascota : '')}</td><td>${esc(r.medicamento)}</td><td>${r.grupo}</td><td><button class="btn sm ghost" data-action="verReceta" data-id="${r.id}">Ver</button></td></tr>`; }).join('')}</tbody></table></div>` : empty('Aún no hay recetas.')}
        <p class="hint">Grupo I: bitácora de controlados con ${rs.filter((r) => r.grupo === 'I').length} receta(s). Guarda las copias firmadas.</p>
      </div></div>`;
  },

  vacunas() {
    const pend = vacunasPendientes();
    const r = st().settings.recordatorios || {};
    const pls = plantillas();
    const dosisTxt = (d, k) => (k === 0 ? 'Al iniciar' : d.dias ? `${d.dias} días después` : 'El mismo día') + (d.repite ? ` · refuerzo cada ${d.repite} días` : '');
    return `<div class="stack">
      <div class="grid g300">
        <div class="card stack"><div class="card-h"><h3>Próximas vacunas y desparasitaciones</h3><span class="badge">${pend.length}</span></div>
          ${pend.length ? pend.map((v) => { const p = pac(v.pacienteId); const link = waLink(p.telefono, mensajeAviso(v)); return `<div class="vac-row"><div class="grow"><strong>${esc(p.mascota)} · ${esc(v.vacuna)}</strong><small class="${v.dias < 0 ? 'danger-t' : ''}">${v.tipo === 'desp' && !/despar/i.test(v.vacuna) ? 'Desparasitación · ' : ''}${estadoVac(v.dias)} · ${esc(p.dueno)}${v.plan ? ' · plan ' + esc(v.plan) : ''}${v.cita || v.citaId ? ' · cita agendada' : ''}</small></div>${link ? `<a class="btn sm wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Avisar</a>` : '<span class="hint">Sin teléfono</span>'}${v.citaId ? '' : `<button class="btn sm ghost" data-action="nuevaCita" data-pac="${p.id}" data-fecha="${v.proxima < hoy() ? hoy() : v.proxima}" data-tipo="Vacuna" data-motivo="${esc((v.tipo === 'desp' ? 'Desparasitación: ' : 'Vacuna: ') + v.vacuna)}">Agendar</button>`}${esVet() ? `<button class="btn sm ghost" data-action="aplicarVacuna" data-id="${esc(v.id)}">Aplicada</button>` : ''}</div>`; }).join('') : empty('Ni un peludito con vacuna o desparasitación pendiente.')}
        </div>
        <div class="card stack"><h3>¿Cuándo avisar?</h3>
          ${[['a7', '7 días antes', 'Aviso con tiempo para apartar cita'], ['a1', '1 día antes', 'Confirmación: responde SÍ'], ['dia', 'El mismo día', 'Te esperamos, colita feliz'], ['tarde', 'Si ya se pasó', 'Seguimiento amable para reagendar']].map(([k, t, sub]) => `<div class="row"><div class="grow"><strong>${t}</strong><small class="muted block">${sub}</small></div>${toggleBtn(!!r[k], 'toggleRecord', { k })}</div>`).join('')}
          <div class="row"><div class="grow"><strong>Agendar sola la siguiente dosis</strong><small class="muted block">Al aplicar una vacuna o desparasitación se crea la cita de la siguiente</small></div>${toggleBtn(st().settings.planAgendar !== false, 'togglePlanAgendar', {})}</div>
          ${isAdmin() ? `<form data-form="msgVacuna" class="stack">${field('Mensaje de vacuna', `<textarea class="input" name="msg" rows="3">${esc(st().settings.msgVacuna)}</textarea>`)}${field('Mensaje de desparasitación', `<textarea class="input" name="msgDesp" rows="3">${esc(st().settings.msgDesp || MSG_DESP)}</textarea>`)}<p class="hint">Usa {dueno}, {mascota}, {vacuna}, {fecha} y {clinica}.</p><button class="btn sm" type="submit">Guardar mensajes</button></form>` : ''}
          <p class="hint">Cada aviso abre WhatsApp con el mensaje listo. El envío 100% automático necesita la API de WhatsApp Business.</p>
        </div>
      </div>
      <div class="card-h"><h3>Planes de vacunación y desparasitación</h3>${esVet() ? '<button class="btn sm" data-action="editarPlantilla">+ Nuevo plan</button>' : ''}</div>
      <div class="grid g300">${pls.map((pl) => `<div class="card stack sm"><div class="row"><div class="grow"><h3>${esc(pl.titulo)}</h3><small class="muted">${esc(TIPOS_PLAN[pl.tipo] || 'Vacunación')}${pl.especie ? ' · ' + esc(pl.especie) : ''}${pl.sub ? ' · ' + esc(pl.sub) : ''}</small></div>${esVet() ? `<button class="btn sm ghost" data-action="editarPlantilla" data-id="${esc(pl.id)}">Editar</button>` : ''}</div>${pl.dosis.map((d, k) => `<div class="dose">${patita(pl.tipo === 'desp' ? '#B45309' : '#0F766E', '#FFFFFF', 28)}<div><strong>${esc(d.nombre)}</strong><small class="muted block">${dosisTxt(d, k)}</small></div></div>`).join('')}</div>`).join('')}</div>
      <p class="hint">El MVZ asigna un plan a cada paciente desde su expediente y puede mover fechas. Al aplicar una dosis, las siguientes se recorren solas.</p>
    </div>`;
  },

  estetica() {
    const tickets = st().all('estetica').filter((e) => !e.entregado);
    return `<div class="stack">
      <div class="row wrap"><p class="muted grow">Del lodo al listón: sigue cada baño y avisa al dueño cuando su peludito esté listo.</p><button class="btn warm" data-action="nuevoEstetica">+ Recibir mascota</button></div>
      <div class="kanban">${ETAPAS.map((n, i) => { const its = tickets.filter((t) => t.etapa === i); return `<div class="col"><div class="col-h"><strong>${n}</strong><span class="badge">${its.length}</span></div>${its.length ? its.map(estCard).join('') : '<p class="hint center">Nada por aquí, ni un pelito.</p>'}</div>`; }).join('')}</div>
    </div>`;
  },

  hospital() {
    const ints = internadosActivos();
    const altas = st().all('internados').filter((i) => i.alta).sort((a, b) => b.alta.localeCompare(a.alta)).slice(0, 8);
    return `<div class="stack"><div class="grid g320">
      <div class="card stack"><div class="card-h"><h3>Jaulas y camas</h3>${isAdmin() ? '<button class="btn sm ghost" data-action="nuevaJaula">+ Jaula</button>' : ''}</div>
        <div class="grid g3">${st().all('jaulas').map((j) => { const i = ints.find((x) => x.jaulaId === j.id); const p = i && pac(i.pacienteId); return i ? `<button class="jaula busy lift" data-action="verInternado" data-id="${i.id}"><strong>${esc(j.nombre)}</strong><small>${esc(p ? p.mascota : 'Ocupada')}</small></button>` : `<button class="jaula lift" data-action="internar" data-jaula="${j.id}"><strong>${esc(j.nombre)}</strong><small>Libre · internar</small></button>`; }).join('')}</div>
      </div>
      <div class="card stack"><div class="card-h"><h3>Pacientes internados</h3><button class="btn sm warm" data-action="internar">+ Internar</button></div>
        ${ints.length ? ints.map((i) => { const p = pac(i.pacienteId); return `<div class="row"><button class="rowbtn lift grow" data-action="verInternado" data-id="${i.id}">${avatarPac(p, 'warm')}<span class="grow"><strong>${esc(p ? p.mascota : '')} · ${esc(jaulaNombre(i.jaulaId))}</strong><small>${esc(i.motivo)} · día ${diffDays(hoy(), i.ingreso) + 1}</small><small class="warm-t">Próxima dosis: ${esc(proximaDosis(i))}</small></span></button><button class="btn sm ghost" data-action="informe" data-id="${i.id}">${icon.print} Informe</button></div>`; }).join('') : empty('Sin internados. ¡Todos en casita!')}
        <p class="hint">Toca un paciente para abrir su hoja de hospitalización.</p>
      </div></div>
      ${altas.length ? `<div class="card stack"><h3>Altas recientes</h3>${altas.map((i) => { const p = pac(i.pacienteId); return `<div class="row wrap"><span class="grow"><strong>${esc(p ? p.mascota : 'Paciente')}</strong> <small class="muted">${esc(i.motivo)} · ${fmtFecha(i.ingreso)} a ${fmtFecha(i.alta)}</small></span><button class="btn sm ghost" data-action="informe" data-id="${i.id}">${icon.print} Informe</button></div>`; }).join('')}</div>` : ''}
    </div>`;
  },

  promos() {
    const progs = st().all('fidelidad');
    const opt = st().all('pacientes').filter((p) => p.promos);
    const msg = conUbicacion(fill(st().settings.campana, { clinica: st().settings.clinica }));
    return `<div class="stack">
      <div class="grid g320">
        <div class="card stack"><div class="card-h"><h3>Tarjetas de fidelidad</h3>${isAdmin() ? '<button class="btn sm" data-action="editarFidelidad">+ Nueva</button>' : ''}</div>
          ${progs.length ? progs.map((f) => `<div class="row"><div class="grow"><strong>${esc(f.nombre)}</strong><small class="muted block">${f.sellos} patitas en ${esc(f.aplicaA)} → ${esc(f.premio)}</small></div>${isAdmin() ? `<button class="btn sm ghost" data-action="editarFidelidad" data-id="${f.id}">Editar</button>` : ''}${toggleBtn(f.activo, 'toggleFidelidad', { id: f.id }, 'Activa', 'Pausada')}</div>`).join('') : empty('Crea tu primera tarjeta de patitas.')}
          <p class="hint">Las patitas se suman solas al cobrar en Venta cuando eliges al cliente.</p>
        </div>
        <div class="card stack"><h3>Campaña por WhatsApp</h3>
          <form data-form="campana" class="stack">${field('Mensaje', `<textarea class="input" name="msg" rows="3">${esc(st().settings.campana)}</textarea>`)}<div class="row"><button class="btn sm" type="submit">Guardar</button><button class="btn sm ghost" type="button" data-action="copiarCampana">Copiar mensaje</button></div></form>
          <p class="muted">${opt.length} cliente(s) aceptaron promociones. Toca para enviar a cada uno:</p>
          <div class="stack sm">${opt.map((p) => { const l = waLink(p.telefono, msg); return `<div class="row"><span class="grow">${esc(p.dueno)} <small class="muted">(${esc(p.mascota)})</small></span>${l ? `<a class="btn sm wa" href="${l}" target="_blank" rel="noopener">${icon.wa} Enviar</a>` : '<span class="hint">Sin teléfono</span>'}</div>`; }).join('') || empty('Nadie ha aceptado promociones todavía.')}</div>
        </div>
      </div>
      <div class="card stack"><h3>Descuentos manuales por producto</h3><p class="hint">Se aplican solos en Venta. En la canasta también puedes dar descuento a un artículo.</p>
        <div class="table-wrap"><table><thead><tr><th>Producto</th><th>Precio</th><th>Descuento</th><th>Precio final</th></tr></thead><tbody>
        ${st().all('productos').filter((p) => p.activo !== false).map((p) => `<tr><td><strong>${esc(p.nombre)}</strong></td><td>${money(p.precio)}</td><td><div class="chips nowrap">${[0, 5, 10, 15, 20].map((v) => chip(v ? v + '%' : 'Sin', 'setDescProd', { id: p.id, v }, (p.desc || 0) === v)).join('')}<input class="input xs" type="number" min="0" max="90" value="${p.desc || 0}" data-change="descProd" data-id="${p.id}" aria-label="Otro porcentaje para ${esc(p.nombre)}"></div></td><td><b class="teal-t">${money(precioFinal(p))}</b></td></tr>`).join('')}
        </tbody></table></div></div>
    </div>`;
  },

  ventas() {
    const rangos = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['semana', 'Últimos 7 días'], ['mes', 'Este mes'], ['rango', 'Elegir fechas']];
    return `<div class="stack">
      <div class="chips">${rangos.map(([k, l]) => chip(l, 'ventasRango', { k }, ui.ventasRango === k)).join('')}</div>
      ${ui.ventasRango === 'rango' ? `<div class="row wrap">${field('Desde', `<input type="date" class="input w-auto" value="${ui.ventasDesde}" data-change="ventasDesde">`)}${field('Hasta', `<input type="date" class="input w-auto" value="${ui.ventasHasta}" data-change="ventasHasta">`)}</div>` : ''}
      <div class="row wrap"><label class="search grow">${icon.search}<input type="search" data-filter="ventas" value="${esc(ui.filtros.ventas)}" placeholder="Busca por ticket, cliente o producto" aria-label="Buscar venta"></label>
        <div class="chips">${['Todos', ...METODOS].concat(st().all('ventas').some((v) => v.pago === 'Tarjeta') ? ['Tarjeta'] : []).map((m) => chip(m === 'Todos' ? m : metodoNombre(m), 'ventasMetodo', { m }, ui.ventasMetodo === m)).join('')}</div></div>
      <div id="part-ventas">${PARTS.ventas()}</div></div>`;
  },

  admin() {
    const tabs = [['conta', 'Contabilidad'], ['usuarios', 'Usuarios y permisos'], ['transfer', 'Cobro por transferencia']];
    if (!ADMIN_TABS[ui.adminTab] || !tabs.some((t) => t[0] === ui.adminTab)) ui.adminTab = 'conta';
    return `<div class="stack"><div class="chips">${tabs.map(([id, l]) => chip(l, 'adminTab', { id }, ui.adminTab === id)).join('')}</div>${ADMIN_TABS[ui.adminTab]()}</div>`;
  },

  ajustes() {
    const tabs = (isAdmin() ? [['tema', 'Apariencia'], ['ajustes', 'Clínica y cobros'], ['respaldo', 'Respaldo']] : []).concat([['ayuda', 'Ayuda y preguntas']]);
    if (!tabs.some((t) => t[0] === ui.ajustesTab)) ui.ajustesTab = tabs[0][0];
    return `<div class="stack"><div class="chips">${tabs.map(([id, l]) => chip(l, 'ajustesTab', { id }, ui.ajustesTab === id)).join('')}</div>${ADMIN_TABS[ui.ajustesTab]()}</div>`;
  }
};

export function rangoVentas() {
  const h = hoy();
  return { hoy: [h, h], ayer: [addDays(h, -1), addDays(h, -1)], semana: [addDays(h, -6), h], mes: [h.slice(0, 8) + '01', h], rango: [ui.ventasDesde <= ui.ventasHasta ? ui.ventasDesde : ui.ventasHasta, ui.ventasDesde <= ui.ventasHasta ? ui.ventasHasta : ui.ventasDesde] }[ui.ventasRango] || [h, h];
}
export function ventasFiltradas() {
  const [d, a] = rangoVentas();
  const q = ui.filtros.ventas.trim().toLowerCase();
  return st().all('ventas').filter((v) => v.fecha >= d && v.fecha <= a && (ui.ventasMetodo === 'Todos' || v.pago === ui.ventasMetodo)
    && (!q || `${v.id.slice(0, 8)} ${pacTxt(pac(v.pacienteId))} ${v.items.map((l) => l.nombre).join(' ')}`.toLowerCase().includes(q)))
    .sort((x, y) => (y.fecha + y.hora).localeCompare(x.fecha + x.hora));
}

// Partes que se refrescan al escribir en buscadores o cambiar la canasta
export const PARTS = {
  prod() {
    const q = ui.filtros.prod.trim().toLowerCase();
    let items = [];
    const srvCard = (s) => `<article class="pcard lift"><div class="pcard-img" style="background:var(--teal-l)">${patita('#115E59', '#E6F4F1', 40)}</div><strong>${esc(s.nombre)}</strong><small class="muted">${esc(s.rubro)}${s.horaDesde ? ` · ${esc(s.horaDesde)}–${esc(s.horaHasta)}${enHorario(s) ? ' · <b class="ok-t">ahora</b>' : ''}` : ''}</small><div class="pcard-foot"><b class="teal-t">${s.porKg ? money(s.porKg) + '/kg' : s.variable && !s.precio ? 'Variable' : money(s.precio)}</b><button class="btn sm" data-action="addCart" data-tipo="servicio" data-id="${s.id}">Agregar</button></div></article>`;
    if (ui.cat === 'Servicios') {
      const grupos = rubros().map((r) => [r, serviciosVisibles().filter((s) => s.rubro === r && (!q || s.nombre.toLowerCase().includes(q)))]).filter(([, ss]) => ss.length);
      if (!grupos.length) return empty('No hay servicios con ese nombre.');
      return grupos.map(([r, ss]) => `<h4 class="grupo-h">${esc(r)}</h4><div class="pgrid">${ss.map(srvCard).join('')}</div>`).join('');
    } else {
      items = st().all('productos').filter((p) => p.activo !== false && (ui.cat === 'Todo' || p.cat === ui.cat) && (!q || p.nombre.toLowerCase().includes(q)))
        .map((p) => { const t = TINT[p.cat] || ['#F2F8F5', '#0F766E']; const enCarro = ui.cart.find((l) => l.tipo === 'producto' && l.refId === p.id); return `<article class="pcard lift">
          <button class="pcard-main" data-action="verProducto" data-id="${p.id}" aria-label="Ver ${esc(p.nombre)}"><span class="pcard-img" style="background:${t[0]}">${p.foto ? img(p.foto, p.nombre) : patita(t[1], t[0], 40)}${p.desc ? `<span class="off">-${p.desc}%</span>` : ''}</span><strong>${esc(p.nombre)}</strong><small class="muted">${esc(p.cat)} · ${p.stock > 0 ? p.stock + ' en existencia' : 'Agotado'}</small>${p.grupo === 'I' || p.grupo === 'II' ? '<small class="danger-t"><b>Requiere receta</b></small>' : ''}</button>
          <div class="pcard-foot"><span>${p.desc ? `<s class="muted">${money(p.precio)}</s><br>` : ''}<b class="teal-t">${money(precioFinal(p))}</b></span><button class="btn sm" data-action="addCart" data-tipo="producto" data-id="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>${enCarro ? 'Agregar (' + enCarro.q + ')' : 'Agregar'}</button></div></article>`; });
      // En "Todo" también salen los servicios (consulta, vacunas, baños…)
      if (ui.cat === 'Todo') items = items.concat(serviciosVisibles().filter((s) => !q || s.nombre.toLowerCase().includes(q)).map(srvCard));
    }
    if (!items.length) return empty(q ? `Ni rastro de “${ui.filtros.prod}” en el inventario. Olfatea con otro nombre.` : 'No hay artículos en esta categoría.');
    return `<div class="pgrid">${items.join('')}</div>`;
  },
  cart() {
    const c = ui.cart;
    const n = c.reduce((a, l) => a + l.q, 0);
    const sub = c.reduce((a, l) => a + l.precio * l.q, 0);
    const tot = c.reduce((a, l) => a + lineTotal(l), 0);
    const pend = cobrosPendientes().filter((x) => !c.some((l) => l.cobroId === x.id));
    return `${pend.length ? `<div class="porcobrar"><strong class="warm-t">Por cobrar (${pend.length})</strong>${pend.map((x) => { const p = pac(x.pacienteId); const vac = x.items.find((l) => l.vacuna && l.proxima && !l.agendada); return `<div class="row wrap"><span class="grow"><b>${esc(p ? p.mascota : '')}</b> <small class="muted">${esc(x.origen)} · ${money(x.items.reduce((a, l) => a + lineTotal(l), 0))}</small></span>${vac ? `<button class="btn sm ghost" data-action="nuevaCita" data-pac="${x.pacienteId}" data-fecha="${vac.proxima}" data-tipo="Vacuna" data-motivo="${esc('Refuerzo: ' + vac.nombre)}">Agendar próxima vacuna</button>` : ''}<button class="btn sm warm" data-action="cargarCobro" data-id="${x.id}">Cargar</button></div>`; }).join('')}</div>` : ''}
      <div class="card-h"><h3>Tu canasta</h3><small class="muted">${n} artículo${n === 1 ? '' : 's'}</small></div>
      ${field('Cliente (patitas de fidelidad y ticket por WhatsApp)', `<select class="input" data-change="ventaCliente">${pacOptions(ui.ventaCliente, 'Venta de mostrador')}</select>`)}
      ${c.length ? c.map((l, i) => `<div class="cart-line zoom-sm"><div><strong>${esc(l.nombre)}</strong><small class="muted block">${l.q} × ${money(l.precio)}${l.desc ? ` · <span class="warm-t">−${l.desc}%</span>` : ''} = ${money(lineTotal(l))}</small>${lineaPrecioHTML(l, 'cart:' + i)}</div>
        <div class="row"><button class="round" data-action="cartQ" data-i="${i}" data-d="-1" aria-label="Quitar uno">−</button><b class="qty">${l.q}</b><button class="round" data-action="cartQ" data-i="${i}" data-d="1" aria-label="Agregar uno">+</button><button class="btn sm ghost" data-action="editarPrecioLinea" data-k="cart:${i}">Precio</button><button class="btn sm soft-warm" data-action="cartDesc" data-i="${i}">Descuento</button></div></div>`).join('') : '<div class="empty sm">La canasta está vacía como plato a la hora de comer.</div>'}
      ${c.some((l) => l.grupo === 'I' || l.grupo === 'II') ? '<div class="alert">Hay un medicamento que requiere receta: se pedirá el folio al cobrar (NOM-064).</div>' : ''}
      <div class="sum"><span>Subtotal</span><span>${money(sub)}</span></div>
      <div class="sum warm-t"><span>Descuentos</span><span>− ${money(sub - tot)}</span></div>
      <div class="sum total"><span>Total (IVA incluido)</span><b>${money(tot)}</b></div>
      ${descEfectivo() && c.length ? `<div class="sum ok-t"><span>Pagando en efectivo (−${descEfectivo()}%)</span><b>${money(Math.round(tot * (100 - descEfectivo())) / 100)}</b></div>` : ''}
      <button class="btn warm big" data-action="cobrar" ${c.length ? '' : 'disabled'}>Cobrar ${money(tot)}</button>
      ${c.length ? '<button class="link sm" data-action="vaciarCanasta">Vaciar canasta</button>' : ''}`;
  },
  pac() {
    const q = ui.filtros.pac.trim().toLowerCase();
    const vp = vacunasPendientes();
    const ps = st().all('pacientes').filter((p) => (!q || `${p.mascota} ${p.dueno} ${p.telefono} ${p.raza}`.toLowerCase().includes(q)) && (ui.pacFiltro === 'todos' || (ui.pacFiltro === 'si') === !!p.promos)).sort((a, b) => a.mascota.localeCompare(b.mascota));
    if (!ps.length) return empty(q ? 'No encontramos esa huella. Revisa el nombre o registra al paciente.' : ui.pacFiltro === 'todos' ? 'Registra a tu primer paciente.' : 'Ningún paciente con ese filtro.');
    return `<div class="grid g280">${ps.map((p) => { const v = vp.find((x) => x.pacienteId === p.id); return `<button class="pac-card lift" data-action="verPaciente" data-id="${p.id}">${avatarPac(p)}<span class="grow"><strong class="big">${esc(p.mascota)}</strong><small>${esc(p.especie)}${p.raza ? ' · ' + esc(p.raza) : ''}${p.edad ? ' · ' + esc(p.edad) : ''}</small><small>${esc(p.dueno)}${p.telefono ? ' · ' + esc(p.telefono) : ''}</small><small class="${p.promos ? 'teal-t' : 'muted'}"><b>${p.promos ? 'Recibe promociones' : 'Sin promociones'}</b></small>${v ? `<small class="warm-t"><b>${esc(v.vacuna)}: ${estadoVac(v.dias)}</b></small>` : ''}</span></button>`; }).join('')}</div>`;
  },
  ventas() {
    const vs = ventasFiltradas(); const ok = vs.filter((v) => !v.cancelada);
    const total = ok.reduce((a, v) => a + v.total, 0);
    const porMetodo = {}; ok.forEach((v) => { porMetodo[v.pago] = (porMetodo[v.pago] || 0) + v.total; });
    const desc = ok.reduce((a, v) => a + (v.descuento || 0), 0);
    const [d, a] = rangoVentas();
    return `<div class="stack">
      <div class="grid g4">
        <div class="card kpi dark"><small>Total vendido</small><b>${money(total)}</b><small>${d === a ? fmtFecha(d) : fmtFecha(d) + ' a ' + fmtFecha(a)}</small></div>
        <div class="card kpi"><small>Ventas</small><b>${ok.length}</b><small class="muted">Ticket promedio ${money(ok.length ? total / ok.length : 0)}</small></div>
        <div class="card kpi"><small>Efectivo en caja</small><b class="teal-t">${money(porMetodo.Efectivo || 0)}</b><small class="muted">Terminal ${money((porMetodo.Terminal || 0) + (porMetodo.Tarjeta || 0))} · Transf. ${money(porMetodo.Transferencia || 0)}</small></div>
        <div class="card kpi"><small>Descuentos dados</small><b class="warm-t">${money(desc)}</b><small class="muted">${vs.length - ok.length} cancelada(s)</small></div>
      </div>
      <div class="row wrap"><strong class="grow">${vs.length} venta(s)</strong>${vs.length ? `<button class="btn sm ghost" data-action="exportVentas">${icon.download} Exportar (CSV)</button>` : ''}</div>
      ${vs.length ? vs.map((v) => { const p = pac(v.pacienteId); const n = v.items.reduce((s, l) => s + l.q, 0); const d2 = v.pagoDet || {}; const sinComp = v.pago === 'Transferencia' && !d2.comprobante; return `<button class="venta-row lift ${v.cancelada ? 'off' : ''}" data-action="verVenta" data-id="${v.id}"><span class="hora">${esc(v.hora)}<small>${fmtFecha(v.fecha)}</small></span><span class="grow"><strong class="${v.cancelada ? 'tachado' : ''}">Ticket ${v.id.slice(0, 8).toUpperCase()} · ${esc(pacTxt(p))}</strong><small>${n} artículo(s): ${esc(v.items.map((l) => l.nombre).join(', ').slice(0, 80))}</small><small>Atendió ${esc((userBy(v.usuarioId) || {}).nombre || '')}</small></span><span class="tag ${v.cancelada ? 'warm' : sinComp ? 'warm' : 'teal'}">${v.cancelada ? 'Cancelada' : esc(metodoNombre(v.pago)) + (sinComp ? ' · sin comprobante' : '')}</span><span class="tot">${money(v.total)}</span></button>`; }).join('') : empty('Sin ventas en estas fechas.')}
    </div>`;
  }
};

export function turnoCard(t) {
  const p = pac(t.pacienteId); const vet = t.vetId && userBy(t.vetId);
  return `<div class="ecard zoom-sm"><div class="row">${avatarPac(p)}<div class="grow"><strong>${esc(p ? p.mascota : 'Paciente')}</strong><small class="muted">${esc(p ? `${p.especie}${p.raza ? ' · ' + p.raza : ''} · ${p.dueno}` : '')}</small></div></div>
    <span class="badge ${t.tipo === 'Seguimiento' ? 'teal' : t.tipo === 'Primera vez' ? 'warm' : ''} self-start">${esc(t.tipo || 'Consulta')}</span>
    <small><b>Motivo:</b> ${esc(t.motivo || 'Consulta')}</small>
    <small class="muted">${t.estado === 'espera' ? `Esperando ${minutosDesde(t.llegada)} min` : t.estado === 'consulta' ? `Con ${esc((userBy(t.vetId) || {}).nombre || 'veterinario')}` : `Atendido por ${esc((userBy(t.vetId) || {}).nombre || '')}`}${vet && t.estado === 'espera' ? ` · para ${esc(vet.nombre)}` : ''}</small>
    ${t.estado !== 'terminado' && esVet() ? `<button class="btn sm" data-action="atender" data-id="${t.id}">${t.estado === 'espera' ? 'Atender' : 'Continuar consulta'}</button>` : ''}
    ${t.estado === 'espera' ? `<button class="link sm danger-t" data-action="quitarTurno" data-id="${t.id}">Quitar de la sala</button>` : ''}
    ${t.estado === 'terminado' ? `<button class="link sm" data-action="verPaciente" data-id="${t.pacienteId}">Ver expediente</button>` : ''}</div>`;
}

export function citaRow(c) {
  const p = pac(c.pacienteId);
  const link = p && waLink(p.telefono, conUbicacion(fill(st().settings.msgCita, { dueno: p.dueno, mascota: p.mascota, fecha: fmtFecha(c.fecha), hora: c.hora, clinica: st().settings.clinica })));
  const tag = { Vacuna: 'pink', Consulta: 'teal', Seguimiento: 'teal', Estética: 'blue', Cirugía: 'warm', Otro: '' }[c.tipo] || '';
  return `<div class="cita card ${c.estado === 'Cancelada' ? 'off' : ''}">
    <button class="cita-main" data-action="verPaciente" data-id="${c.pacienteId}"><span class="hora">${esc(c.hora)}</span>${avatarPac(p, 'teal')}<span class="grow"><strong>${esc(p ? pacTxt(p) : 'Paciente eliminado')}</strong><small class="muted block">${esc(c.motivo)}</small></span><span class="tag ${tag}">${esc(c.tipo)}</span><span class="tag ${c.estado === 'Atendida' ? 'teal' : c.estado === 'Cancelada' ? '' : 'warm'}">${esc(c.estado)}</span></button>
    <div class="row wrap">${link && c.estado === 'Pendiente' ? `<a class="btn sm wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Recordar</a>` : ''}${c.estado === 'Pendiente' && p && canAccess('consulta') && c.tipo !== 'Estética' ? `<button class="btn sm warm" data-action="llego" data-id="${c.id}">Llegó · a consulta</button>` : ''}${c.estado === 'Pendiente' ? `<button class="btn sm" data-action="citaEstado" data-id="${c.id}" data-e="Atendida">Atendida</button><button class="btn sm ghost" data-action="citaEstado" data-id="${c.id}" data-e="Cancelada">Cancelar</button>` : `<button class="btn sm ghost" data-action="citaEstado" data-id="${c.id}" data-e="Pendiente">Reabrir</button>`}<button class="btn sm ghost" data-action="nuevaCita" data-cita="${c.id}">Editar</button><button class="btn sm ghost danger-t" data-action="borrarCita" data-id="${c.id}">Eliminar</button></div></div>`;
}

export function estCard(t) {
  const p = pac(t.pacienteId); const s = st().get('servicios', t.servicioId);
  const link = p && waLink(p.telefono, conUbicacion(fill(st().settings.msgListo, { dueno: p.dueno, mascota: p.mascota, clinica: st().settings.clinica })));
  return `<div class="ecard zoom-sm"><div class="row">${avatarPac(p, 'teal')}<div class="grow"><strong>${esc(p ? p.mascota : '')}</strong><small>${esc(s ? s.nombre : 'Servicio')} · ${money(t.precio)}</small></div></div><small class="muted">${esc(p ? p.dueno : '')}</small>${t.notas ? `<small class="muted">${esc(t.notas)}</small>` : ''}
    ${t.etapa < 1 ? `<button class="btn sm" data-action="avanzarEst" data-id="${t.id}">¡Listo para recoger!</button>` : `
      ${link ? `<a class="btn sm wa" href="${link}" target="_blank" rel="noopener">${icon.wa} Avisar al dueño</a>` : ''}
      ${!t.cobrado && canAccess('venta') ? `<button class="btn sm warm" data-action="cobrarEst" data-id="${t.id}">Cobrar</button>` : t.cobrado ? '<small class="teal-t"><b>Cobrado</b></small>' : '<small class="warm-t"><b>Pasa a caja</b></small>'}
      <button class="btn sm ghost" data-action="entregarEst" data-id="${t.id}">Entregado</button>`}
    ${t.etapa > 0 ? `<button class="link sm" data-action="regresarEst" data-id="${t.id}">← Regresar etapa</button>` : ''}</div>`;
}

export const ADMIN_TABS = {
  transfer() {
    const t = st().settings.transfer || {};
    return `<div class="stack narrow">
      <p class="muted">Estos datos se mandan por WhatsApp al cliente cuando eliges “Transferencia” al cobrar.</p>
      <form class="card stack" data-form="transfer">
        <div class="grid g2">${field('Banco', `<input class="input" name="banco" value="${esc(t.banco || '')}" placeholder="Ej. BBVA">`)}${field('A nombre de', `<input class="input" name="titular" value="${esc(t.titular || '')}" placeholder="Titular de la cuenta">`)}</div>
        ${field('Número de tarjeta (16 dígitos)', `<input class="input" name="tarjeta" inputmode="numeric" autocomplete="off" value="${esc(grupos4(t.tarjeta))}" placeholder="0000 0000 0000 0000">`)}
        ${field('CLABE interbancaria (18 dígitos, opcional)', `<input class="input" name="clabe" inputmode="numeric" autocomplete="off" value="${esc(grupos4(t.clabe))}" placeholder="000 000 0000000000 0">`)}
        ${field('Mensaje de WhatsApp', `<textarea class="input" name="msg" rows="4">${esc(st().settings.msgTransfer || MSG_TRANSFER)}</textarea>`)}
        <p class="hint">Usa {cliente}, {total}, {clinica} y {datos} (banco, titular, tarjeta y CLABE).</p>
        <div class="row end">${t.tarjeta || t.clabe ? '<button class="link danger-t" type="button" data-action="borrarTransfer">Borrar datos</button><span class="grow"></span>' : ''}<button class="btn" type="submit">Guardar</button></div>
      </form>
      ${datosTransfer() ? `<div class="card stack sm"><small class="lbl">Así lo recibe el cliente</small><pre class="msg-prev">${esc(mensajeTransfer(450, 'Laura'))}</pre></div>` : ''}
    </div>`;
  },
  conta() {
    const d = datosPeriodo(); const per = ui.contaPer || 'mes';
    const maxR = Math.max(1, ...Object.values(d.rubros));
    const dias = d.desde !== d.hasta ? porDia(d) : [];
    const txt = per === 'mes' ? 'este mes' : 'en este periodo';
    return `<div class="stack">
      <div class="chips">${PERIODOS_CONTA.map(([id, l]) => chip(l, 'contaPer', { id }, per === id)).join('')}</div>
      <div class="row wrap">${per === 'mes' ? `<input type="month" class="input w-auto" value="${ui.mes}" data-change="mes" aria-label="Mes">` : ''}${per === 'rango' ? `<label class="row sm"><small class="muted">Del</small><input type="date" class="input w-auto" value="${d.desde}" data-change="contaDesde" aria-label="Desde"></label><label class="row sm"><small class="muted">al</small><input type="date" class="input w-auto" value="${d.hasta}" data-change="contaHasta" aria-label="Hasta"></label>` : ''}<strong class="grow cap">${esc(d.etiqueta)}</strong>
        <button class="btn ghost" data-action="nuevoGasto">+ Registrar gasto</button><button class="btn" data-action="exportar">${icon.download} Exportar para el contador</button></div>
      <div class="grid g220">
        <div class="card kpi"><small>Ingresos</small><b class="teal-t">${money(d.ingresos)}</b><small class="muted">${d.ventas.length} venta(s)</small></div>
        <div class="card kpi"><small>Egresos</small><b class="danger-t">${money(d.egresos)}</b><small class="muted">${d.gastos.length} gasto(s)</small></div>
        <div class="card kpi dark"><small>Utilidad</small><b>${money(d.ingresos - d.egresos)}</b><small>${d.ingresos ? Math.round((d.ingresos - d.egresos) / d.ingresos * 100) + '% de margen' : 'Sin ingresos aún'}</small></div>
      </div>
      <div class="grid g320">
        <div class="card stack"><h3>Ingresos por rubro</h3>${Object.keys(d.rubros).length ? Object.entries(d.rubros).sort((a, b) => b[1] - a[1]).map(([r, v]) => `<div><div class="row"><strong class="grow">${esc(r)}</strong><b>${money(v)}</b></div><div class="bar"><i style="width:${Math.round(v / maxR * 100)}%"></i></div></div>`).join('') : empty('Sin ventas ' + txt + '.')}
          <h3>Por forma de pago</h3>${Object.entries(d.pagos).map(([p, v]) => `<div class="row"><span class="grow">${esc(p)}</span><b>${money(v)}</b></div>`).join('') || '<p class="hint">—</p>'}</div>
        <div class="card stack"><h3>Movimientos</h3>${d.movs.length ? `<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Concepto</th><th>Tipo</th><th class="r">Monto</th><th></th></tr></thead><tbody>${d.movs.map((m) => `<tr><td>${fmtFecha(m.fecha)}</td><td><strong>${esc(m.concepto)}</strong><small class="muted block">${esc(m.categoria)}${m.pago ? ' · ' + esc(m.pago) : ''}</small></td><td class="${m.tipo === 'Egreso' ? 'danger-t' : 'teal-t'}"><b>${m.tipo}</b></td><td class="r ${m.tipo === 'Egreso' ? 'danger-t' : ''}"><b>${m.tipo === 'Egreso' ? '− ' : ''}${money(m.monto)}</b></td><td>${m.kind === 'gasto' ? `<button class="btn sm ghost" data-action="borrarGasto" data-id="${m.id}" aria-label="Borrar gasto">✕</button>` : `<button class="btn sm ghost" data-action="verVenta" data-id="${m.id}">Ver</button>`}</td></tr>`).join('')}</tbody></table></div>` : empty('Sin movimientos ' + txt + '.')}</div>
      </div>
      ${dias.length ? `<div class="card stack"><h3>Ingresos y egresos por día</h3><div class="table-wrap"><table><thead><tr><th>Fecha</th><th class="r">Ingresos</th><th class="r">Egresos</th><th class="r">Utilidad</th><th></th></tr></thead><tbody>${dias.map((x) => `<tr><td><strong class="cap">${esc(fmtFechaLarga(x.fecha))}</strong><small class="muted block">${x.n} venta(s)</small></td><td class="r teal-t"><b>${money(x.ingresos)}</b></td><td class="r danger-t"><b>${x.egresos ? '− ' + money(x.egresos) : money(0)}</b></td><td class="r"><b>${money(x.ingresos - x.egresos)}</b></td><td><button class="btn sm ghost" data-action="contaDia" data-id="${x.fecha}">Ver día</button></td></tr>`).join('')}</tbody></table></div></div>` : ''}
      <p class="hint">La contabilidad básica no sustituye a tu contador: le entrega todo ordenado. Los ingresos salen de las ventas cobradas (sin las canceladas).</p></div>`;
  },
  usuarios() {
    const us = st().all('users');
    return `<div class="stack narrow">
      <p class="muted">Cada quien entra con su perfil y PIN y solo ve sus apartados. ${esDueno() ? 'Tú decides quién más entra a Ventas y Administración.' : 'Solo el dueño puede dar acceso administrativo.'}</p>
      ${us.map((u) => `<div class="card row wrap ${u.activo === false ? 'off' : ''}">${avatar(initials(u.nombre), 'lg')}<div class="grow"><strong>${esc(u.nombre)}</strong><small class="muted block">${esc(ROLES[u.rol])}${u.cedula ? ' · Cédula ' + esc(u.cedula) : ''}${u.activo === false ? ' · Inactivo' : ''}</small><small class="muted block">Ve: ${SCREENS.filter((s) => canAccess(s.id, u)).map((s) => s.label).join(', ')}</small></div>
        ${u.rol === 'admin' ? '<span class="badge teal">Administrador siempre</span>' : esDueno() ? toggleBtn(!!u.adminAccess, 'toggleAdminAccess', { id: u.id }, 'Con acceso admin', 'Sin acceso admin') : `<span class="badge">${u.adminAccess ? 'Con acceso admin' : 'Sin acceso admin'}</span>`}
        ${(u.rol !== 'admin' || esDueno()) ? `<button class="btn sm ghost" data-action="editarUsuario" data-id="${u.id}">Editar</button>` : ''}</div>`).join('')}
      <button class="btn warm self-start" data-action="editarUsuario">+ Agregar usuario</button></div>`;
  },
  tema() {
    const t = tema(); const f = st().settings.fondo || {};
    const mock = { lateral: '<i style="left:0;top:0;bottom:0;width:26%"></i><b style="left:32%;top:10px;right:8px;height:12px"></b><b style="left:32%;top:30px;right:30%;height:30px"></b>', superior: '<i style="left:0;top:0;right:0;height:22%"></i><b style="left:8px;top:24px;right:8px;height:12px"></b><b style="left:8px;top:42px;right:40%;height:20px"></b>', inferior: '<b style="left:8px;top:8px;right:8px;height:12px"></b><b style="left:8px;top:26px;right:40%;height:20px"></b><i style="left:0;right:0;bottom:0;height:22%"></i>' };
    return `<div class="grid g340">
      <div class="card stack"><h3>Temas de marca</h3>
        <div class="temas-marca">${TEMAS_MARCA.map((m) => { const on = t.color.toLowerCase() === m.tema.color.toLowerCase() && (t.acento || '').toLowerCase() === m.tema.acento.toLowerCase(); return `<button class="tema-marca ${on ? 'on' : ''}" data-action="setTemaMarca" data-id="${m.id}" aria-pressed="${on}"><span class="tm-colores">${m.colores.map((c) => `<i style="background:${c}"></i>`).join('')}</span><b>${esc(m.nombre)}</b></button>`; }).join('')}</div>
        <p class="hint">Cambia color principal, color de los botones de acción y tipo de letra de una vez.</p>
        <h3>Color principal</h3>
        <div class="swatches">${PALETAS.map(([n, c]) => `<button class="swatch ${t.color.toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" data-action="setTema" data-k="color" data-v="${c}" aria-label="${n}" title="${n}"></button>`).join('')}
          <label class="btn sm ghost">Otro color <input type="color" value="${esc(t.color)}" data-change="temaColor" aria-label="Elegir otro color"></label></div>
        <h3>Color de acento</h3><div class="row wrap"><span class="swatch on" style="background:var(--warm)" aria-hidden="true"></span><label class="btn sm ghost">Elegir <input type="color" value="${esc(t.acento || '#C2410C')}" data-change="temaColorAcento" aria-label="Color de acento"></label>${t.acento ? chip('Original', 'setTema', { k: 'acento', v: '' }, false) : ''}</div>
        <p class="hint">El acento se usa en botones de acción como “Cobrar” y “Recibir paciente”.</p>
        <h3>Modo</h3><div class="chips">${chip('Claro', 'setTema', { k: 'modo', v: 'claro' }, t.modo !== 'oscuro')}${chip('Oscuro', 'setTema', { k: 'modo', v: 'oscuro' }, t.modo === 'oscuro')}</div>
        <h3>Tamaño de letra y botones</h3><div class="chips">${Object.entries(TAMANOS).map(([k, [n]]) => chip(n, 'setTema', { k: 'tamano', v: k }, t.tamano === k)).join('')}</div>
      </div>
      <div class="card stack"><h3>Tipo de letra</h3>
        <div class="stack sm">${Object.keys(FUENTES).map((fu) => `<button class="opt ${t.fuente === fu ? 'on' : ''}" data-action="setTema" data-k="fuente" data-v="${fu}" style="font-family:'${fu}',var(--font)"><strong>${fu}</strong><small>¡Guau! Hoy te esperan 6 colitas felices.</small></button>`).join('')}</div>
      </div>
      <div class="card stack"><h3>Interfaz</h3>
        <div class="ui-opts">${Object.entries(INTERFACES).map(([k, [n, d]]) => `<button class="ui-opt ${interfazActual() === k ? 'on' : ''}" data-action="setTema" data-k="interfaz" data-v="${k}"><span class="mock">${mock[k]}</span><strong>${n}</strong><small class="muted">${d}</small></button>`).join('')}</div>
        <button class="btn ghost self-start" data-action="temaDefecto">Volver al diseño original</button>
      </div>
      <div class="card stack fondo-card"><h3>Fondo de la app</h3>
        <p class="hint">Sube una foto (tu clínica, tu logo, tus pacientes). Ajústala aquí: toca la vista previa para elegir el centro de la imagen.</p>
        <div class="row wrap"><label class="btn sm ghost file">${icon.camera} ${f.img ? 'Cambiar imagen' : 'Subir imagen'}<input type="file" accept="image/*" data-change="fondoSubir" hidden></label>${f.img ? '<button class="link sm danger-t" data-action="fondoQuitar">Quitar fondo</button>' : ''}</div>
        ${f.img ? `<button class="fondo-prev" id="fondo-prev" data-action="fondoPunto" aria-label="Elegir el centro de la imagen"><span class="fondo-img"></span><span class="fondo-velo"></span><span class="fondo-cards"><i></i><i></i><i></i></span><span class="fondo-mira" style="left:${f.x}%;top:${f.y}%"></span></button>
        <div class="chips">${[['cover', 'Cubrir'], ['contain', 'Completa'], ['mosaico', 'Mosaico']].map(([k, n]) => chip(n, 'fondoAjuste', { k }, (f.ajuste || 'cover') === k)).join('')}</div>
        ${[['zoom', 'Zoom', 100, 250, '%'], ['x', 'Horizontal', 0, 100, '%'], ['y', 'Vertical', 0, 100, '%'], ['blur', 'Desenfoque', 0, 20, 'px'], ['velo', 'Velo para que se lea el texto', 0, 95, '%']].map(([k, n, a, b, u]) => `<label class="field"><span>${n}: <b id="fv-${k}">${f[k]}${u}</b></span><input type="range" min="${a}" max="${b}" value="${f[k]}" data-fondo="${k}" data-u="${u}" data-change="fondoGuardar"></label>`).join('')}` : ''}
      </div></div>`;
  },
  ajustes() {
    const s = st().settings;
    return `<div class="grid g340">
      <form class="card stack" data-form="clinica"><h3>Datos de la clínica</h3>
        ${field('Logo (sale en tickets, recetas e informes)', pickImg('logo', 'Elegir logo', s.logo))}
        ${field('Nombre', `<input class="input" name="clinica" value="${esc(s.clinica)}" required>`)}
        ${field('Teléfono (10 dígitos)', telInput('telefono', s.telefono))}
        ${field('Dirección', `<input class="input" name="direccion" value="${esc(s.direccion)}" placeholder="Calle, número, SM, Mz, Lt, colonia">`)}
        ${field('Ubicación en Google Maps (enlace)', `<input class="input" name="mapa" type="url" value="${esc(s.mapa || '')}" placeholder="https://maps.app.goo.gl/…">`)}
        ${field('WhatsApp del dueño (recibe el reporte diario de ventas)', `<input class="input" name="telReporte" inputmode="numeric" maxlength="10" data-solo-num="10" value="${esc(s.telReporte || '')}" placeholder="Si lo dejas vacío, se usa el teléfono del dueño">`)}
        <label class="check"><input type="checkbox" name="mapaEnMensajes" ${s.mapaEnMensajes !== false ? 'checked' : ''}><span>Agregar la ubicación a los mensajes de WhatsApp (citas, avisos de vacunas, mascota lista, tickets)</span></label>
        ${s.mapa ? `<a class="link sm" href="${esc(s.mapa)}" target="_blank" rel="noopener">Abrir ubicación en el mapa</a>` : ''}
        <div class="grid g2">${field('MVZ responsable (sale en recetas)', `<input class="input" name="mvz" value="${esc(s.mvz || '')}" placeholder="Ej. MVZ Laura Vera">`)}${field('Cédula profesional', `<input class="input" name="cedulaMvz" value="${esc(s.cedulaMvz || '')}">`)}</div>
        ${field('Descuento por pago en efectivo (%)', `<input class="input" type="number" name="descEfectivo" min="0" max="50" step="0.5" value="${Number(s.descEfectivo) || 0}">`)}
        ${field('Mensaje de recordatorio de cita', `<textarea class="input" name="msgCita" rows="3">${esc(s.msgCita)}</textarea>`)}
        ${field('Mensaje con el ticket por WhatsApp', `<textarea class="input" name="msgTicket" rows="2">${esc(s.msgTicket)}</textarea>`)}
        ${field('Mensaje “ya está listo” (estética)', `<textarea class="input" name="msgListo" rows="2">${esc(s.msgListo)}</textarea>`)}
        <button class="btn" type="submit">Guardar</button></form>
      <div class="stack">
        <div class="card stack"><h3>Horario de atención</h3>
          <p class="hint">Sale en recetas y tickets. Los cambios se guardan solos.</p>
          <div class="horario">${(s.horario || SETTINGS_BASE.horario).map(([dia, abre, cierra, cerrado], i) => `<div class="row wrap"><b class="dia">${esc(dia)}</b>
            <input class="input w-auto" type="time" value="${esc(abre)}" data-horario="${i}:abre" ${cerrado ? 'disabled' : ''} aria-label="${esc(dia)} abre">
            <span class="muted">a</span><input class="input w-auto" type="time" value="${esc(cierra)}" data-horario="${i}:cierra" ${cerrado ? 'disabled' : ''} aria-label="${esc(dia)} cierra">
            <label class="check"><input type="checkbox" ${cerrado ? '' : 'checked'} data-horario="${i}:cerrado"><span>Abierto</span></label></div>`).join('')}</div>
          ${field('Nota del horario (opcional)', `<textarea class="input" rows="2" data-change="horarioNota" placeholder="Ej. Consultas L-V 11:00–13:00 y 15:00–17:00 · Atención por orden de llegada">${esc(s.horarioNota || '')}</textarea>`)}
        </div>
        <div class="card stack"><h3>Terminales bancarias</h3>
          <p class="hint">La comisión se descuenta sola en la contabilidad como egreso.</p>
          ${terminales().map((x) => `<div class="row wrap"><strong class="grow">${esc(x.nombre)}</strong><span class="badge">${x.comision}% comisión</span><button class="btn sm ghost" data-action="quitarTerminal" data-id="${x.id}" aria-label="Quitar ${esc(x.nombre)}">✕</button></div>`).join('')}
          <form data-form="terminal" class="row wrap"><input class="input grow" name="nombre" placeholder="Nombre (ej. Clip, Mercado Pago, BBVA)" required aria-label="Nombre de la terminal"><input class="input xs2" name="comision" type="number" step="0.01" min="0" max="15" placeholder="% com." required aria-label="Comisión en por ciento"><button class="btn sm" type="submit">Agregar</button></form>
        </div>
        <div class="card stack"><h3>Versión contratada</h3>
          ${esDueno() && st().modo !== 'supabase' ? `<div class="stack sm">${Object.entries(EDICIONES).map(([k, v]) => `<button class="opt ${ed() === k ? 'on' : ''}" data-action="setEdicion" data-k="${k}"><strong>${v.nombre}</strong><small>${v.desc}</small></button>`).join('')}</div><p class="hint">Modo demo: cambia de versión para probarlas. Con Supabase la versión la fija la licencia.</p>` : `<p><b>${EDICIONES[ed()].nombre}</b>: ${EDICIONES[ed()].desc}</p>${st().modo === 'supabase' ? '<p class="hint">Para cambiar de versión, contacta a ISA Soporte.</p>' : ''}`}
        </div></div></div>`;
  },
  respaldo() {
    const s = st().settings;
    return `<div class="card stack narrow"><h3>Respaldo de datos</h3>
      <p class="muted">Modo de guardado: <b>${st().modo === 'supabase' ? 'Nube (Supabase)' : 'Este navegador'}</b>.${st().modo !== 'supabase' ? ' Haz un respaldo seguido: si se borran los datos del navegador, se pierde la información. El respaldo incluye las fotos.' : ''}</p>
      <div class="row wrap"><button class="btn ghost" data-action="respaldo">${icon.download} Descargar respaldo</button>
      <label class="btn ghost file">Restaurar respaldo<input type="file" accept="application/json,.json" data-change="restaurar" hidden></label></div>
      ${esDueno() && s.demo ? '<button class="btn danger self-start" data-action="borrarDemo">Borrar datos de ejemplo y empezar</button>' : ''}</div>`;
  },
  ayuda() {
    return `<div class="grid g340">
      <div class="card stack"><h3>Recorrido de introducción</h3><p class="muted">Un paseo de un minuto por lo más importante de la app.</p>
        <button class="btn self-start" data-action="tour">Ver recorrido</button>
        ${isAdmin() ? `<div class="row"><span class="grow">Mostrarlo a cada usuario nuevo la primera vez que entra</span>${toggleBtn(st().settings.tour !== false, 'toggleTour', {}, 'Sí', 'No')}</div>` : ''}
        <p class="hint">PatitaVet versión ${esc(CONFIG.VERSION)} · ISA Soporte</p></div>
      <div class="card stack"><h3>Preguntas frecuentes</h3>
        <div class="faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div></div>`;
  }
};
