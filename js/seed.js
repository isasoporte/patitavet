// Datos de ejemplo para la demo. Se pueden borrar desde Administración › Ajustes.
import { pinHash, uid, hoy, addDays } from './util.js';

export const VACUNAS_BASE = [['v-rabia', 'Vacuna antirrábica', 250], ['v-sextuple', 'Vacuna séxtuple (perro)', 450], ['v-parvo', 'Vacuna parvovirus (cachorro)', 350], ['v-bordetella', 'Vacuna Bordetella (tos de las perreras)', 380], ['v-triple', 'Vacuna triple felina', 400], ['v-leucemia', 'Vacuna leucemia felina', 450]];

export async function semilla(db) {
  const h = hoy();
  const mes = h.slice(0, 8);
  const dueno = { id: 'u-dueno', nombre: 'Dueño', rol: 'admin', pinHash: await pinHash('u-dueno', '1234'), adminAccess: true, cedula: '', activo: true, cambiarPin: true, esDueno: true };
  db.users = [
    dueno,
    { id: 'u-ana', nombre: 'Dra. Ana Ruiz', rol: 'vet', pinHash: await pinHash('u-ana', '1111'), adminAccess: false, cedula: '[CÉDULA]', activo: true },
    { id: 'u-carla', nombre: 'Carla Soto', rol: 'cajero', pinHash: await pinHash('u-carla', '2222'), adminAccess: false, cedula: '', activo: true }
  ];
  const P = (id, mascota, especie, raza, edad, dueno, tel, promos, nota) => ({ id, mascota, especie, raza, nacimiento: '', edad, sexo: '', peso: '', alergias: '', dueno, telefono: tel, correo: '', promos, sellos: {}, notas: nota || '', creado: h });
  db.pacientes = [
    P('p-firulais', 'Firulais', 'Perro', 'Mestizo', '5 años', 'Jorge Gómez', '', true),
    P('p-luna', 'Luna', 'Gato', 'Europeo', '3 años', 'María Pérez', '', true),
    P('p-kiwi', 'Kiwi', 'Ave', 'Perico australiano', '1 año', 'Familia Ruiz', '', false),
    P('p-canela', 'Canela', 'Perro', 'Chihuahua', '8 años', 'Rosa López', '', true),
    P('p-rocky', 'Rocky', 'Perro', 'Bóxer', '4 años', 'Pedro Díaz', '', false),
    P('p-michi', 'Michi', 'Gato', 'Siamés', '2 años', 'Familia Torres', '', true)
  ];
  db.vacunas = [
    { id: uid(), pacienteId: 'p-firulais', vacuna: 'Antirrábica', fecha: addDays(h, -365), proxima: h, lote: '' },
    { id: uid(), pacienteId: 'p-michi', vacuna: 'Triple felina', fecha: addDays(h, -362), proxima: addDays(h, 3), lote: '' },
    { id: uid(), pacienteId: 'p-canela', vacuna: 'Desparasitación', fecha: addDays(h, -93), proxima: addDays(h, -3), lote: '' },
    { id: uid(), pacienteId: 'p-rocky', vacuna: 'Polivalente', fecha: addDays(h, -360), proxima: addDays(h, 5), lote: '' }
  ];
  db.citas = [
    { id: uid(), pacienteId: 'p-firulais', fecha: h, hora: '09:30', motivo: 'Vacuna antirrábica', tipo: 'Vacuna', estado: 'Pendiente' },
    { id: uid(), pacienteId: 'p-luna', fecha: h, hora: '10:15', motivo: 'Revisión de oído', tipo: 'Consulta', estado: 'Pendiente' },
    { id: uid(), pacienteId: 'p-rocky', fecha: h, hora: '11:00', motivo: 'Baño y corte', tipo: 'Estética', estado: 'Pendiente' },
    { id: uid(), pacienteId: 'p-canela', fecha: h, hora: '12:30', motivo: 'Desparasitación', tipo: 'Consulta', estado: 'Pendiente' },
    { id: uid(), pacienteId: 'p-michi', fecha: addDays(h, 1), hora: '16:00', motivo: 'Vacuna triple felina', tipo: 'Vacuna', estado: 'Pendiente' }
  ];
  db.historial = [
    { id: uid(), pacienteId: 'p-luna', fecha: addDays(h, -5), tipo: 'Consulta', nota: 'Otitis leve en oído izquierdo. Limpieza y gotas por 7 días.', usuarioId: 'u-ana' },
    { id: uid(), pacienteId: 'p-firulais', fecha: addDays(h, -21), tipo: 'Consulta', nota: 'Revisión general sin hallazgos.', usuarioId: 'u-ana' }
  ];
  const PR = (id, nombre, cat, precio, costo, stock, minimo, grupo, desc) => ({ id, nombre, cat, precio, costo, stock, minimo, grupo: grupo || '', desc: desc || 0, activo: true });
  db.productos = [
    PR('pr-1', 'Croquetas perro adulto 2 kg', 'Alimento', 289, 190, 18, 5, '', 10),
    PR('pr-2', 'Croquetas gatito 1.5 kg', 'Alimento', 245, 160, 9, 4),
    PR('pr-3', 'Arena para gato 10 kg', 'Higiene', 189, 120, 14, 4),
    PR('pr-4', 'Shampoo antipulgas', 'Higiene', 129, 70, 3, 4),
    PR('pr-5', 'Collar con placa', 'Accesorios', 99, 45, 22, 5),
    PR('pr-6', 'Mordedera de hule', 'Juguetes', 79, 35, 30, 5),
    PR('pr-7', 'Desparasitante en tableta', 'Farmacia', 85, 40, 40, 10),
    PR('pr-8', 'Antibiótico inyectable', 'Farmacia', 210, 120, 5, 2, 'II')
  ];
  const S = (id, nombre, precio, rubro) => ({ id, nombre, precio, rubro, activo: true });
  db.servicios = [
    S('s-consulta', 'Consulta general', 350, 'Consultas'),
    S('s-revision', 'Revisión de seguimiento', 200, 'Consultas'),
    S('s-desp', 'Desparasitación', 150, 'Consultas'),
    S('s-bano-ch', 'Baño talla chica', 180, 'Estética'),
    S('s-bano-md', 'Baño talla mediana', 250, 'Estética'),
    S('s-bano-gr', 'Baño talla grande', 320, 'Estética'),
    S('s-corte', 'Corte de pelo', 200, 'Estética'),
    S('s-unas', 'Corte de uñas', 80, 'Estética'),
    S('s-hosp-dia', 'Hospitalización por día', 600, 'Hospital'),
    ...VACUNAS_BASE.map(([id, n, pr]) => S(id, n, pr, 'Vacunas'))
  ];
  db.jaulas = ['Jaula 1', 'Jaula 2', 'Jaula 3', 'Jaula 4', 'Jaula 5', 'Jaula 6'].map((nombre, i) => ({ id: 'j-' + (i + 1), nombre }));
  db.internados = [{
    id: 'i-max', pacienteId: 'p-rocky', jaulaId: 'j-1', motivo: 'Gastroenteritis', ingreso: addDays(h, -1), alta: '',
    tratamientos: [{ id: 't1', hora: '08:00', descripcion: 'Suero intravenoso' }, { id: 't2', hora: '12:00', descripcion: 'Antiemético' }, { id: 't3', hora: '20:00', descripcion: 'Antibiótico' }],
    aplicaciones: [{ tratId: 't1', fecha: h, hora: '08:05', usuarioId: 'u-ana' }],
    signos: [{ fecha: h, hora: '08:00', temp: '38.9', fc: '98', fr: '26', nota: 'Más activo, tolera agua.' }]
  }];
  db.estetica = [
    { id: uid(), pacienteId: 'p-canela', servicioId: 's-bano-ch', precio: 180, etapa: 0, fecha: h, notas: '', cobrado: false, entregado: false },
    { id: uid(), pacienteId: 'p-firulais', servicioId: 's-bano-md', precio: 250, etapa: 1, fecha: h, notas: 'Shampoo medicado', cobrado: false, entregado: false }
  ];
  db.fidelidad = [
    { id: 'f-banos', nombre: 'Baños', aplicaA: 'Estética', sellos: 10, premio: 'El baño 11 es gratis', activo: true },
    { id: 'f-croq', nombre: 'Croquetas', aplicaA: 'Alimento', sellos: 5, premio: 'El 6º bulto con 50%', activo: true },
    { id: 'f-cons', nombre: 'Consultas', aplicaA: 'Consultas', sellos: 4, premio: 'Desparasitación de regalo', activo: false }
  ];
  db.pacientes[0].sellos = { 'f-banos': 7 };
  db.pacientes[1].seguimiento = { fecha: addDays(h, 2), motivo: 'Revisión de otitis', desde: addDays(h, -5) };
  db.pacientes[0].telefono = '';
  db.pacientes[3].sellos = { 'f-banos': 9 };
  db.ventas = [
    { id: uid(), fecha: mes + '01', hora: '11:20', usuarioId: 'u-carla', pacienteId: 'p-luna', pago: 'Terminal', pagoDet: { metodo: 'Terminal', recibido: 840, cambio: 0, referencia: '', ultimos: '5521', terminal: 'Terminal bancaria', tarjetaTipo: 'Débito', comision: 29.4 }, items: [{ tipo: 'producto', refId: 'pr-2', nombre: 'Croquetas gatito 1.5 kg', rubro: 'Productos', q: 2, precio: 245, desc: 0 }, { tipo: 'servicio', refId: 's-consulta', nombre: 'Consulta general', rubro: 'Consultas', q: 1, precio: 350, desc: 0 }], subtotal: 840, descuento: 0, total: 840 },
    { id: uid(), fecha: mes + '01', hora: '17:05', usuarioId: 'u-carla', pacienteId: 'p-rocky', pago: 'Efectivo', pagoDet: { metodo: 'Efectivo', recibido: 400, cambio: 80, referencia: '' }, items: [{ tipo: 'servicio', refId: 's-bano-gr', nombre: 'Baño talla grande', rubro: 'Estética', q: 1, precio: 320, desc: 0 }], subtotal: 320, descuento: 0, total: 320 }
  ];
  // Historial de ejemplo: ventas de los últimos 30 días para que Ventas y Contabilidad se vean reales
  let semillaR = 7; const rnd = () => (semillaR = (semillaR * 9301 + 49297) % 233280) / 233280;
  const pool = [['producto', 'pr-1', 'Croquetas perro adulto 2 kg', 'Productos', 289], ['producto', 'pr-2', 'Croquetas gatito 1.5 kg', 'Productos', 245], ['producto', 'pr-3', 'Arena para gato 10 kg', 'Productos', 189], ['producto', 'pr-5', 'Collar con placa', 'Productos', 99], ['producto', 'pr-7', 'Desparasitante en tableta', 'Productos', 85],
    ['servicio', 's-consulta', 'Consulta general', 'Consultas', 350], ['servicio', 's-consulta', 'Consulta general', 'Consultas', 350], ['servicio', 's-revision', 'Revisión de seguimiento', 'Consultas', 200], ['servicio', 's-desp', 'Desparasitación', 'Consultas', 150],
    ['servicio', 's-bano-ch', 'Baño talla chica', 'Estética', 180], ['servicio', 's-bano-md', 'Baño talla mediana', 'Estética', 250], ['servicio', 's-corte', 'Corte de pelo', 'Estética', 200], ['servicio', 'v-rabia', 'Vacuna antirrábica', 'Vacunas', 250], ['servicio', 'v-sextuple', 'Vacuna séxtuple (perro)', 'Vacunas', 450]];
  const pacsIds = db.pacientes.map((p) => p.id);
  for (let d = 30; d >= 1; d--) {
    const f = addDays(h, -d); if (f.slice(0, 8) === mes && f.slice(8) === '01') continue;
    const n = 5 + Math.floor(rnd() * 6);
    for (let k = 0; k < n; k++) {
      const items = []; const m = 1 + Math.floor(rnd() * 3);
      for (let j = 0; j < m; j++) { const [tipo, refId, nombre, rubro, precio] = pool[Math.floor(rnd() * pool.length)]; const ya = items.find((x) => x.refId === refId); if (ya) ya.q++; else items.push({ tipo, refId, nombre, rubro, q: 1, precio, desc: 0 }); }
      const total = items.reduce((a, x) => a + x.q * x.precio, 0); const r = rnd();
      const pago = r < 0.5 ? 'Efectivo' : r < 0.85 ? 'Terminal' : 'Transferencia';
      const pagoDet = pago === 'Efectivo' ? { metodo: pago, recibido: Math.ceil(total / 100) * 100, cambio: Math.ceil(total / 100) * 100 - total, referencia: '', ultimos: '' } : pago === 'Terminal' ? { metodo: pago, recibido: total, cambio: 0, referencia: '', ultimos: String(1000 + Math.floor(rnd() * 8999)), terminal: 'Terminal bancaria', tarjetaTipo: rnd() < 0.6 ? 'Débito' : 'Crédito', comision: Math.round(total * 3.5) / 100 } : { metodo: pago, recibido: total, cambio: 0, referencia: 'SPEI ' + Math.floor(rnd() * 900000), ultimos: '' };
      const hh = 9 + Math.floor(rnd() * 10), mm = Math.floor(rnd() * 60);
      db.ventas.push({ id: uid(), fecha: f, hora: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, usuarioId: rnd() < 0.7 ? 'u-carla' : 'u-dueno', pacienteId: rnd() < 0.7 ? pacsIds[Math.floor(rnd() * pacsIds.length)] : '', pago, pagoDet, items, subtotal: total, descuento: 0, total });
    }
  }
  db.gastos = [
    { id: uid(), fecha: mes + '01', concepto: 'Renta del local', categoria: 'Renta', monto: 9000, usuarioId: 'u-dueno' },
    { id: uid(), fecha: mes + '01', concepto: 'Compra de alimento a proveedor', categoria: 'Proveedores', monto: 6200, usuarioId: 'u-dueno' }
  ];
  const mesAnt = addDays(mes + '01', -1).slice(0, 8);
  [['01', 'Renta del local', 'Renta', 9000], ['03', 'Compra de alimento a proveedor', 'Proveedores', 8400], ['10', 'Medicamentos y vacunas', 'Proveedores', 7900], ['15', 'Sueldos primera quincena', 'Sueldos', 12000], ['18', 'Luz y agua', 'Servicios', 2350], ['20', 'Material de estética', 'Proveedores', 1850], ['30', 'Sueldos segunda quincena', 'Sueldos', 12000]]
    .forEach(([d, concepto, categoria, monto]) => { db.gastos.push({ id: uid(), fecha: mesAnt + d, concepto, categoria, monto, usuarioId: 'u-dueno' }); });
  db.turnos = [{ id: uid(), pacienteId: 'p-luna', tipo: 'Seguimiento', motivo: 'Revisión de oído (seguimiento)', vetId: '', estado: 'espera', llegada: new Date(Date.now() - 12 * 60000).toISOString(), fecha: h, creadoPor: 'u-carla' }];
  db.cobros = [];
  db.settings.clinica = 'Veterinaria Demo';
  db.settings.demo = true;
  return db;
}
