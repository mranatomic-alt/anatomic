-- =====================================================================
--  ANATOMIC — Base de datos para el LOGIN REAL (Supabase)
--  Cómo usarlo: Supabase → SQL Editor → New query → pega TODO este
--  archivo → botón "Run". Se puede ejecutar varias veces sin romper nada.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------

-- Perfil de cada persona registrada (1 fila por cuenta de Supabase Auth)
create table if not exists public.perfiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nombre     text not null default 'Estudiante',
  correo     text not null default '',
  rol        text not null default 'estudiante'
             check (rol in ('admin', 'editor', 'estudiante')),
  estado     text not null default 'activo'
             check (estado in ('activo', 'bloqueado')),
  proceso    text default 'ordinario',
  area       text default 'sociales',
  carrera    text default '',
  creado_en  timestamptz not null default now()
);

-- Resultados de simulacros y prácticas PVP (1 fila por intento)
create table if not exists public.intentos (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references public.perfiles(id) on delete cascade,
  local_id    text not null,                 -- id generado en la página
  tipo        text,                          -- 'simulacro' | 'pvp'
  evaluacion  text,                          -- nombre del simulacro/práctica
  aciertos    int  not null default 0,
  total       int  not null default 0,
  datos       jsonb not null,                -- intento completo (detalle por pregunta)
  fecha       timestamptz not null default now(),
  unique (usuario_id, local_id)
);
create index if not exists intentos_usuario_fecha on public.intentos (usuario_id, fecha desc);

-- Avance del temario y favoritos de la biblioteca (1 fila por estudiante)
create table if not exists public.datos_estudiante (
  usuario_id     uuid primary key references public.perfiles(id) on delete cascade,
  progreso       jsonb not null default '{}'::jsonb,
  favoritos      jsonb not null default '[]'::jsonb,
  actualizado_en timestamptz not null default now()
);

-- Contenido editado desde el Panel (biblioteca, videoteca, preguntas, …).
-- Si una colección no está aquí, la página usa el archivo data/*.json.
create table if not exists public.contenido (
  nombre         text primary key,
  valor          jsonb not null,
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references auth.users(id) on delete set null
);

-- Registro de acciones del Panel de administración
create table if not exists public.actividad_admin (
  id       bigint generated always as identity primary key,
  usuario  text,
  accion   text not null,
  detalle  text,
  fecha    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. FUNCIONES DE ROL (security definer = sin recursión en las políticas)
-- ---------------------------------------------------------------------
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles
                 where id = auth.uid() and rol = 'admin' and estado = 'activo');
$$;

create or replace function public.es_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles
                 where id = auth.uid() and rol in ('admin', 'editor') and estado = 'activo');
$$;

create or replace function public.esta_activo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and estado = 'activo');
$$;

-- ---------------------------------------------------------------------
-- 3. AUTOMATISMOS
-- ---------------------------------------------------------------------

-- 3a. Al registrarse alguien, se crea su perfil automáticamente.
--     El rol SIEMPRE empieza como 'estudiante' (nadie puede auto-nombrarse admin).
create or replace function public.crear_perfil_nuevo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre, correo, proceso, area, carrera)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nombre'), ''), split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data->>'proceso', ''), 'ordinario'),
    coalesce(nullif(new.raw_user_meta_data->>'area', ''), 'sociales'),
    coalesce(new.raw_user_meta_data->>'carrera', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo();

-- 3b. Un estudiante puede editar su nombre/proceso/área/carrera,
--     pero NO su rol, su estado ni su correo (solo el admin puede).
--     (Desde el SQL Editor de Supabase sí se puede cambiar todo.)
create or replace function public.proteger_perfil() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.es_admin() then
    new.rol    := old.rol;
    new.estado := old.estado;
    new.correo := old.correo;
  end if;
  new.id := old.id;
  new.creado_en := old.creado_en;
  return new;
end;
$$;

drop trigger if exists proteger_perfil on public.perfiles;
create trigger proteger_perfil
  before update on public.perfiles
  for each row execute function public.proteger_perfil();

-- 3c. Ranking: devuelve solo nombre corto y promedio (sin correos ni detalles).
create or replace function public.ranking_estudiantes()
returns table (nombre text, es_yo boolean, intentos bigint, promedio int)
language sql stable security definer set search_path = public as $$
  select
    trim(split_part(p.nombre, ' ', 1) || ' ' ||
         coalesce(nullif(left(split_part(p.nombre, ' ', 2), 1), '') || '.', '')) as nombre,
    p.id = auth.uid() as es_yo,
    count(i.id) as intentos,
    round(avg(case when i.total > 0 then i.aciertos * 100.0 / i.total else 0 end))::int as promedio
  from perfiles p
  join intentos i on i.usuario_id = p.id
  where p.rol = 'estudiante' and p.estado = 'activo'
  group by p.id, p.nombre
  order by promedio desc, intentos desc
  limit 50;
$$;

revoke all on function public.ranking_estudiantes() from public, anon;
grant execute on function public.ranking_estudiantes() to authenticated;

-- ---------------------------------------------------------------------
-- 4. SEGURIDAD POR FILAS (RLS): cada quien ve solo lo que le toca
-- ---------------------------------------------------------------------
alter table public.perfiles         enable row level security;
alter table public.intentos         enable row level security;
alter table public.datos_estudiante enable row level security;
alter table public.contenido        enable row level security;
alter table public.actividad_admin  enable row level security;

-- PERFILES: cada uno ve y edita el suyo; el admin ve, edita y borra todos.
drop policy if exists "perfiles_ver"    on public.perfiles;
drop policy if exists "perfiles_editar" on public.perfiles;
drop policy if exists "perfiles_borrar" on public.perfiles;
create policy "perfiles_ver"    on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_admin());
create policy "perfiles_editar" on public.perfiles for update to authenticated
  using (id = auth.uid() or public.es_admin())
  with check (id = auth.uid() or public.es_admin());
create policy "perfiles_borrar" on public.perfiles for delete to authenticated
  using (public.es_admin() and id <> auth.uid());
-- (no hay política de INSERT: los perfiles solo los crea el automatismo 3a)

-- INTENTOS: el estudiante ve y guarda los suyos; el admin ve todos.
drop policy if exists "intentos_ver"     on public.intentos;
drop policy if exists "intentos_guardar" on public.intentos;
drop policy if exists "intentos_borrar"  on public.intentos;
create policy "intentos_ver"     on public.intentos for select to authenticated
  using (usuario_id = auth.uid() or public.es_admin());
create policy "intentos_guardar" on public.intentos for insert to authenticated
  with check (usuario_id = auth.uid() and public.esta_activo());
create policy "intentos_borrar"  on public.intentos for delete to authenticated
  using (public.es_admin());

-- AVANCE Y FAVORITOS: solo el dueño (el admin puede leerlos).
drop policy if exists "datos_ver"     on public.datos_estudiante;
drop policy if exists "datos_crear"   on public.datos_estudiante;
drop policy if exists "datos_editar"  on public.datos_estudiante;
create policy "datos_ver"    on public.datos_estudiante for select to authenticated
  using (usuario_id = auth.uid() or public.es_admin());
create policy "datos_crear"  on public.datos_estudiante for insert to authenticated
  with check (usuario_id = auth.uid() and public.esta_activo());
create policy "datos_editar" on public.datos_estudiante for update to authenticated
  using (usuario_id = auth.uid() and public.esta_activo())
  with check (usuario_id = auth.uid());

-- CONTENIDO: todos lo leen (también visitantes); solo admin/editor lo cambia.
drop policy if exists "contenido_leer"    on public.contenido;
drop policy if exists "contenido_cambiar" on public.contenido;
create policy "contenido_leer"    on public.contenido for select to anon, authenticated
  using (true);
create policy "contenido_cambiar" on public.contenido for all to authenticated
  using (public.es_editor()) with check (public.es_editor());

-- ACTIVIDAD DEL PANEL: solo admin/editor.
drop policy if exists "actividad_panel" on public.actividad_admin;
create policy "actividad_panel" on public.actividad_admin for all to authenticated
  using (public.es_editor()) with check (public.es_editor());

-- Permisos básicos de tabla (las políticas de arriba deciden las filas)
grant select on public.contenido to anon;
grant select, insert, update, delete on
  public.perfiles, public.intentos, public.datos_estudiante,
  public.contenido, public.actividad_admin
  to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Listo. Siguiente paso: regístrate en tu página y luego ejecuta el
-- archivo 2-hacerme-administrador.sql con TU correo.
