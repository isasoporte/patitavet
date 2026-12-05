# PatitaVet

Software para veterinarias de **ISA Soporte**: pacientes, agenda, punto de venta, recetas (NOM-064), vacunas con recordatorios por WhatsApp, estética y baño, hospitalización, promociones y contabilidad básica con exportación para el contador.

Es una app web instalable (PWA): funciona en computadora, tablet y celular desde el navegador, se puede "instalar" como app y sigue funcionando sin internet una vez cargada. No necesita compilarse: son archivos HTML, CSS y JavaScript.

## Versiones (un solo código)

| Versión | Incluye |
|---|---|
| Básica | Inicio, Venta, Pacientes, Agenda, Receta, Vacunas, Promociones, Administración |
| Estética y baño | Básica + tablero de estética |
| Hospital | Básica + hospitalización (jaulas, hoja de tratamiento, signos, alta) |
| Plus | Todo |

- **Modo local (demo):** el Dueño cambia de versión en Administración › Ajustes y respaldo.
- **Modo Supabase:** la versión la fija la licencia en la tabla `clinicas` (solo ISA Soporte la cambia).

## Perfiles y permisos

| Perfil | Ve |
|---|---|
| Dueño | Todo, siempre |
| Veterinario(a) | Inicio, Consultas, Pacientes, Agenda, Receta, Vacunas, Estética, Hospital |
| Caja y recepción | Inicio, Consultas (sala de espera), Venta, Pacientes, Agenda, Vacunas, Estética, Promociones |

Solo el Dueño puede dar acceso a **Ventas** y **Administración** a otro usuario (Administración › Usuarios y permisos).

## Novedades 1.2

- **Recibir paciente**: Primera vez (registro nuevo), Seguimiento (revisiones, citas de seguimiento y altas recientes) y He venido antes (búsqueda por mascota, dueño o teléfono).
- **Aviso de sala de espera** al centro con el fondo difuminado. Si llegan varios, la pantalla se divide (2 = mitades, 4 = cuartos…). Cada veterinario lo ve una sola vez por paciente.
- **Consulta**: botón **Vacunación** con tipos y precios, fecha de la siguiente aplicación y cita automática; botón **+** para agregar cualquier servicio o producto; marca de **seguimiento**.
- **Cobro con terminal bancaria** (débito/crédito, últimos 4, autorización). La comisión de cada terminal se configura y se registra como egreso en la contabilidad.
- **Agendar próxima vacuna** desde caja, Vacunas o el resultado del cobro.
- WhatsApp: solo números y exactamente 10 dígitos.
- Estética con dos estados: **En baño** y **Listo para recoger**.
- En Venta, "Todo" también busca servicios (consulta, vacunas, baños).
- **Ajustes** para todos: Apariencia (con **fondo de la app** ajustable), Clínica y cobros, Respaldo y Ayuda (preguntas frecuentes y recorrido de introducción).
- **Menú con "Más"**: los apartados que más se usan quedan a la vista; cada usuario fija los suyos con la tachuela.

## Novedades 1.1

- **Recepción → consulta:** al registrar un paciente se puede mandar directo a la sala de espera; el veterinario lo atiende con los datos ya cargados (y puede corregirlos), registra exploración, diagnóstico, tratamiento y fotos, y manda los servicios a caja como "Por cobrar".
- **Panel de cobro:** total, efectivo con cambio en vivo y billetes rápidos, tarjeta (últimos 4 y autorización), transferencia (referencia y foto del comprobante). Al terminar muestra pago, cambio y ticket, y lo envía por WhatsApp.
- **Ventas (dueño):** hoy, ayer, 7 días, mes o rango de fechas; total, efectivo en caja, descuentos; detalle ampliado de cada venta, cambio de comprobante (solo dueño), cancelación con regreso de inventario y exportación CSV.
- **Imágenes:** foto de pacientes y productos, fotos en el historial y la consulta, comprobantes y logo de la clínica (sale en tickets, recetas e informes).
- **Vista previa** de tickets, recetas e informes dentro de la app, con Imprimir (o Guardar como PDF) y Descargar Word.
- **Informe de hospitalización** por paciente (datos, estancia, tratamientos, aplicaciones, signos vitales).
- **Filtro de pacientes** que aceptan promociones.
- **Apariencia:** color, modo oscuro, tipo de letra, tamaño y 3 interfaces (menú lateral, menú superior, estilo app). Cada quien entra con su PIN (4 a 6 números, guardado cifrado con SHA-256).

Demo: Dueño `1234` (pide cambiarlo al entrar), Dra. Ana `1111`, Carla `2222`. Los datos de ejemplo se borran en Ajustes › Respaldo › "Borrar datos de ejemplo".

## Probar en tu computadora

Los módulos de JavaScript necesitan servirse por http (no abriendo el archivo con doble clic):

```bash
cd patitavet
python -m http.server 8080
# abre http://localhost:8080
```

## Publicar en Cloudflare Pages con GitHub

1. Crea el repositorio `patitavet` en tu cuenta de GitHub (por ejemplo `isasoporte/patitavet`).
2. Sube los archivos:
   ```bash
   cd patitavet
   git init
   git add .
   git commit -m "PatitaVet 1.0"
   git branch -M main
   git remote add origin https://github.com/isasoporte/patitavet.git
   git push -u origin main
   ```
3. En Cloudflare: **Workers & Pages › Create › Pages › Connect to Git** y elige el repositorio.
4. Configuración de build:
   - Framework preset: **None**
   - Build command: *(vacío)*
   - Build output directory: `/`
5. **Save and Deploy**. Te da una dirección `patitavet.pages.dev`.
6. Opcional: en **Custom domains** agrega `patitavet.isasoporte.com` (tu dominio ya está en Cloudflare, se configura solo).

Cada `git push` publica la nueva versión automáticamente. Al cambiar archivos, sube también el número de `CACHE` en `sw.js` para que los equipos instalados reciban la actualización.

## Conectar Supabase (datos en la nube, varios equipos)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor › New query**: pega el contenido de `supabase/schema.sql` y presiona **Run** (crea también el almacén privado de imágenes).
3. Da de alta la primera veterinaria:
   - **Authentication › Users › Add user**: correo y contraseña de la veterinaria (marca *Auto Confirm User*).
   - En SQL Editor: `select public.crear_clinica('Veterinaria Ejemplo', 'plus', 'correo@veterinaria.com');`
4. **Project Settings › API**: copia *Project URL* y *anon public key* en `js/config.js` y cambia `MODO: 'supabase'`.
5. Publica de nuevo (git push).

En cada equipo se entra una vez con el correo y contraseña de la veterinaria; después cada empleado usa su perfil y PIN. Los cambios aparecen en tiempo real en los demás equipos, y si se va el internet se guardan en cola y se envían al reconectar.

Para cambiar de versión o suspender una licencia:

```sql
update public.clinicas set edicion = 'hospital' where nombre = 'Veterinaria Ejemplo';
update public.clinicas set activa = false where nombre = 'Veterinaria Ejemplo';
update public.clinicas set licencia_vence = '2027-01-31' where nombre = 'Veterinaria Ejemplo';
```

La llave *anon* puede ir en el código: la seguridad la ponen las políticas RLS del esquema (cada cuenta solo ve los datos de su clínica).

## Respaldo

- **Modo local:** los datos viven en el navegador de ese equipo (las fotos en IndexedDB). Descarga respaldos seguido en Administración › Ajustes y respaldo (archivo .json, incluye fotos). Borrar los datos del navegador borra la información.
- **Modo Supabase:** los respaldos los hace Supabase; el botón de respaldo .json también funciona.

## Pendientes para producción

- **WhatsApp automático:** hoy cada aviso abre WhatsApp con el mensaje listo (gratis, envío con un toque). El envío 100% automático requiere la API de WhatsApp Business (Meta), que cobra por conversación.
- **Facturación CFDI:** no incluida. El reporte para el contador sirve para cruzar con las facturas.
- **Respaldo del modo local:** para clínicas reales se recomienda Supabase.

## Estructura

```
index.html              Entrada de la app
css/app.css             Estilos
js/app.js               Arranque, estructura, inicio de sesión y eventos
js/core.js              Estado, permisos, modales, vista previa y temas
js/screens.js           Pantallas
js/modals.js            Ventanas ampliadas (paciente, consulta, cobro, venta…)
js/actions.js           Botones y formularios
js/docs.js              Ticket, receta, informe y reportes
js/store.js             Datos (modo local) y selección de modo
js/supabase-adapter.js  Datos en Supabase (tiempo real y cola sin internet)
js/seed.js              Datos de ejemplo
js/config.js            Modo y llaves de Supabase
js/util.js              Utilidades y la patita
supabase/schema.sql     Tablas, seguridad (RLS) y alta de clínicas
sw.js, manifest.webmanifest, icons/   App instalable y sin internet
_headers                Encabezados para Cloudflare Pages
```
