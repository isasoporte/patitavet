-- PatitaVet · esquema para Supabase
-- Ejecuta este archivo completo en Supabase › SQL Editor › New query › Run.
-- Modelo: cada veterinaria es una "clínica". La cuenta de la clínica (correo y contraseña de Supabase Auth)
-- se usa una vez por dispositivo; dentro de la app cada empleado entra con su perfil y PIN.

create extension if not exists pgcrypto;

-- Clínicas (licencias). Solo ISA Soporte las crea y cambia la edición.
create table if not exists public.clinicas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  edicion text not null default 'basica' check (edicion in ('basica','estetica','hospital','plus')),
  activa boolean not null default true,
  licencia_vence date,
  creado timestamptz not null default now()
);

-- Cuentas de Supabase Auth que pueden abrir cada clínica (normalmente una por veterinaria).
create table if not exists public.miembros (
  user_id uuid not null references auth.users(id) on delete cascade,
  clinica_id uuid not null references public.clinicas(id) on delete cascade,
  creado timestamptz not null default now(),
  primary key (user_id, clinica_id)
);

-- Todos los datos de la app (pacientes, ventas, usuarios, etc.) como documentos JSON por colección.
create table if not exists public.registros (
  clinica_id uuid not null references public.clinicas(id) on delete cascade,
  coleccion text not null,
  id text not null,
  data jsonb not null,
  actualizado timestamptz not null default now(),
  primary key (clinica_id, coleccion, id)
);
create index if not exists registros_clinica_col on public.registros (clinica_id, coleccion);

-- ¿El usuario actual pertenece a la clínica y su licencia está activa?
create or replace function public.es_miembro(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from miembros m join clinicas k on k.id = m.clinica_id
    where m.user_id = auth.uid() and m.clinica_id = c and k.activa
      and (k.licencia_vence is null or k.licencia_vence >= current_date)
  );
$$;

alter table public.clinicas enable row level security;
alter table public.miembros enable row level security;
alter table public.registros enable row level security;

-- La clínica puede ver su licencia, pero no cambiarla.
drop policy if exists clinicas_select on public.clinicas;
create policy clinicas_select on public.clinicas for select using (public.es_miembro(id));

drop policy if exists miembros_select on public.miembros;
create policy miembros_select on public.miembros for select using (user_id = auth.uid());

drop policy if exists registros_select on public.registros;
create policy registros_select on public.registros for select using (public.es_miembro(clinica_id));
drop policy if exists registros_insert on public.registros;
create policy registros_insert on public.registros for insert with check (public.es_miembro(clinica_id));
drop policy if exists registros_update on public.registros;
create policy registros_update on public.registros for update using (public.es_miembro(clinica_id)) with check (public.es_miembro(clinica_id));
drop policy if exists registros_delete on public.registros;
create policy registros_delete on public.registros for delete using (public.es_miembro(clinica_id));

-- Permisos de la API (las políticas de arriba deciden qué filas ve cada clínica).
grant usage on schema public to anon, authenticated;
grant select on public.clinicas, public.miembros to authenticated;
grant select, insert, update, delete on public.registros to authenticated;
grant execute on function public.es_miembro(uuid) to authenticated;

-- Tiempo real: los cambios de un equipo aparecen en los demás.
do $$ begin
  alter publication supabase_realtime add table public.registros;
exception when duplicate_object then null; end $$;
alter table public.registros replica identity full;

-- Alta de una veterinaria nueva (solo desde el SQL Editor, como administrador de ISA Soporte):
--   1. Authentication › Users › Add user: correo y contraseña de la veterinaria (marca "Auto Confirm User").
--   2. Ejecuta:  select public.crear_clinica('Veterinaria Ejemplo', 'plus', 'correo@veterinaria.com');
--   3. Para cambiar de versión:  update public.clinicas set edicion = 'hospital' where nombre = 'Veterinaria Ejemplo';
--   4. Para suspender por falta de pago:  update public.clinicas set activa = false where nombre = 'Veterinaria Ejemplo';
create or replace function public.crear_clinica(p_nombre text, p_edicion text, p_correo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_clinica uuid; v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(p_correo);
  if v_user is null then raise exception 'Primero crea el usuario % en Authentication › Users', p_correo; end if;
  insert into clinicas (nombre, edicion) values (p_nombre, p_edicion) returning id into v_clinica;
  insert into miembros (user_id, clinica_id) values (v_user, v_clinica);
  return v_clinica;
end; $$;
revoke all on function public.crear_clinica(text, text, text) from public, anon, authenticated;

-- Imágenes (fotos de pacientes y productos, comprobantes de transferencia, logo)
insert into storage.buckets (id, name, public) values ('imagenes', 'imagenes', false)
on conflict (id) do nothing;

drop policy if exists imagenes_select on storage.objects;
create policy imagenes_select on storage.objects for select
  using (bucket_id = 'imagenes' and public.es_miembro(((storage.foldername(name))[1])::uuid));
drop policy if exists imagenes_insert on storage.objects;
create policy imagenes_insert on storage.objects for insert
  with check (bucket_id = 'imagenes' and public.es_miembro(((storage.foldername(name))[1])::uuid));
drop policy if exists imagenes_update on storage.objects;
create policy imagenes_update on storage.objects for update
  using (bucket_id = 'imagenes' and public.es_miembro(((storage.foldername(name))[1])::uuid));
drop policy if exists imagenes_delete on storage.objects;
create policy imagenes_delete on storage.objects for delete
  using (bucket_id = 'imagenes' and public.es_miembro(((storage.foldername(name))[1])::uuid));

-- ───────── Alta por correo (v1.3) ─────────
-- Puedes registrar la clínica ANTES de crear su usuario: guarda el correo en clinicas.correo
-- y, cuando se cree el usuario con ese correo en Authentication › Users, queda vinculado solo.
alter table public.clinicas add column if not exists correo text;
create or replace function public.vincular_clinica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.miembros (user_id, clinica_id)
    select new.id, c.id from public.clinicas c where c.correo is not null and lower(c.correo) = lower(new.email)
  on conflict do nothing;
  return new;
end; $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert or update of email on auth.users
  for each row execute function public.vincular_clinica();

-- ───────── Mensualidad y avisos de pago (v1.5) ─────────
alter table public.clinicas add column if not exists mensualidad numeric not null default 399;
alter table public.clinicas add column if not exists dias_gracia int not null default 5;
-- La licencia sigue activa durante los días de gracia después del vencimiento.
create or replace function public.es_miembro(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from miembros m join clinicas k on k.id = m.clinica_id
    where m.user_id = auth.uid() and m.clinica_id = c and k.activa
      and (k.licencia_vence is null or k.licencia_vence + k.dias_gracia >= current_date)
  );
$$;
-- Datos de pago de ISA Soporte (los ve cualquier cuenta con sesión, aunque su licencia esté vencida).
create table if not exists public.soporte_pago (id int primary key default 1 check (id = 1), datos jsonb not null default '{}'::jsonb);
alter table public.soporte_pago enable row level security;
drop policy if exists soporte_pago_select on public.soporte_pago;
create policy soporte_pago_select on public.soporte_pago for select to authenticated using (true);
grant select on public.soporte_pago to authenticated;
-- Estado de la licencia de la cuenta (funciona aunque esté vencida, para mostrar cómo pagar).
create or replace function public.mi_licencia() returns table (nombre text, licencia_vence date, dias_gracia int, mensualidad numeric, activa boolean)
language sql stable security definer set search_path = public as $$
  select k.nombre, k.licencia_vence, k.dias_gracia, k.mensualidad, k.activa from miembros m join clinicas k on k.id = m.clinica_id where m.user_id = auth.uid() limit 1;
$$;
grant execute on function public.mi_licencia() to authenticated;
