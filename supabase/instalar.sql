-- Instalación de la base de la agenda en un proyecto de Supabase nuevo.
-- Pegá TODO este archivo en Supabase → SQL Editor → Run. Se genera juntando supabase/migrations.
-- Si ya lo corriste antes y te dice «already exists», la base ya está creada: corré supabase/completar.sql,
-- que suma lo que falte y se puede correr las veces que quieras.

-- ═════ supabase/migrations/20261214000001_agenda.sql
-- Agenda personal de Vichen: esquema inicial.
-- Un solo usuario, pero todo con RLS (auth.uid() = user_id): los datos son lo único irreemplazable.
-- Las rutas del servidor que entran por token (Claude, widget, avisos) usan el service_role y filtran
-- por el user_id del token; nunca exponen la service key al navegador.

create extension if not exists pgcrypto;

-- ───────────────────────── helpers
create or replace function public.tocar_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ───────────────────────── calendarios
-- 'propio' = lo que cargás vos; 'stoka' = las reuniones de STOKA OS (solo lectura);
-- 'ics' = cualquier agenda con link .ics (Google Calendar, otro emprendimiento).
create table public.calendarios (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  nombre      text not null check (length(trim(nombre)) between 1 and 60),
  color       text not null default '#f97316' check (color ~ '^#[0-9a-fA-F]{6}$'),
  tipo        text not null default 'propio' check (tipo in ('propio', 'stoka', 'ics')),
  ics_url     text check (ics_url is null or ics_url ~ '^(https|webcal)://'),
  visible     boolean not null default true,
  orden       int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint ics_con_link check (tipo <> 'ics' or ics_url is not null)
);
create index calendarios_user_idx on public.calendarios (user_id, orden);
-- Un nombre por calendario (evita duplicados si la app arranca dos veces a la vez).
alter table public.calendarios add constraint calendarios_nombre_unico unique (user_id, nombre);
-- Un solo calendario de STOKA.
create unique index calendarios_un_stoka on public.calendarios (user_id) where tipo = 'stoka';

-- ───────────────────────── eventos propios
-- tipo: 'evento' (algo con hora), 'ocupado' (tiempo tomado sin detalle), 'descanso' (tiempo protegido).
create table public.eventos (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  calendario_id uuid references public.calendarios on delete set null,
  titulo        text not null check (length(trim(titulo)) between 1 and 200),
  notas         text,
  lugar         text,
  tipo          text not null default 'evento' check (tipo in ('evento', 'ocupado', 'descanso')),
  inicio        timestamptz not null,
  fin           timestamptz not null,
  todo_el_dia   boolean not null default false,
  rrule         text,               -- regla de repetición (RFC 5545), opcional
  avisos_min    int[] not null default '{60}',  -- minutos antes para avisar
  origen        text not null default 'app' check (origen in ('app', 'voz', 'claude', 'plan')),
  pendiente_id  uuid,               -- si nació de planear un pendiente
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint fin_despues check (fin >= inicio)
);
create index eventos_user_inicio_idx on public.eventos (user_id, inicio);
create index eventos_user_rrule_idx on public.eventos (user_id) where rrule is not null;

-- ───────────────────────── pendientes (la bandeja para organizarte)
create table public.pendientes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  calendario_id uuid references public.calendarios on delete set null,  -- área: STOKA, personal...
  titulo        text not null check (length(trim(titulo)) between 1 and 200),
  notas         text,
  prioridad     text not null default 'media' check (prioridad in ('alta', 'media', 'baja')),
  vence         date,
  duracion_min  int not null default 30 check (duracion_min between 5 and 600),
  estado        text not null default 'bandeja' check (estado in ('bandeja', 'planeado', 'hecho')),
  hecho_at      timestamptz,
  origen        text not null default 'app' check (origen in ('app', 'voz', 'claude')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index pendientes_user_estado_idx on public.pendientes (user_id, estado, vence);

alter table public.eventos
  add constraint eventos_pendiente_fk foreign key (pendiente_id) references public.pendientes on delete set null;

-- ───────────────────────── rutina fija (facultad, trabajo, dormir...): se repite cada semana
-- dias: 1 = lunes … 7 = domingo. Si hasta < desde, cruza la medianoche (ej. dormir 23:30 → 7:30).
create table public.rutina (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  titulo      text not null check (length(trim(titulo)) between 1 and 80),
  tipo        text not null default 'otro' check (tipo in ('descanso', 'facultad', 'trabajo', 'deporte', 'otro')),
  dias        smallint[] not null check (array_length(dias, 1) between 1 and 7 and dias <@ '{1,2,3,4,5,6,7}'),
  desde       time not null,
  hasta       time not null,
  proteger    boolean not null default true,  -- Claude no te pone cosas encima
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint rutina_no_vacia check (desde <> hasta)
);
create index rutina_user_idx on public.rutina (user_id);

-- ───────────────────────── preferencias
create table public.preferencias (
  user_id        uuid primary key default auth.uid() references auth.users on delete cascade,
  dia_desde      time not null default '08:00',   -- hasta dónde Claude puede planear
  dia_hasta      time not null default '21:00',
  aviso_noche    time default '21:30',            -- resumen de mañana por la noche (null = apagado)
  stoka_visible  boolean not null default true,
  updated_at     timestamptz not null default now()
);

-- ───────────────────────── conexiones (Claude Duet y widget): token personal, solo su hash
create table public.conexiones (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  nombre        text not null check (length(trim(nombre)) between 1 and 60),
  token_hash    text not null unique,
  alcance       text not null default 'claude' check (alcance in ('claude', 'widget')),
  revocada      boolean not null default false,
  last_used_at  timestamptz,
  created_at    timestamptz not null default now()
);
create index conexiones_user_idx on public.conexiones (user_id);

-- ───────────────────────── avisos push
create table public.push_suscripciones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  dispositivo text,
  created_at  timestamptz not null default now()
);

-- Qué aviso ya salió (para no repetirlo). Solo lo escribe el servidor.
create table public.avisos_enviados (
  clave       text primary key,
  user_id     uuid not null references auth.users on delete cascade,
  enviado_at  timestamptz not null default now()
);

-- ───────────────────────── triggers updated_at
create trigger t_calendarios_upd before update on public.calendarios for each row execute function public.tocar_updated_at();
create trigger t_eventos_upd     before update on public.eventos     for each row execute function public.tocar_updated_at();
create trigger t_pendientes_upd  before update on public.pendientes  for each row execute function public.tocar_updated_at();
create trigger t_rutina_upd      before update on public.rutina      for each row execute function public.tocar_updated_at();
create trigger t_prefs_upd       before update on public.preferencias for each row execute function public.tocar_updated_at();

-- hecho_at acompaña al estado
create or replace function public.pendiente_hecho_at() returns trigger
language plpgsql as $$
begin
  if new.estado = 'hecho' and (old is null or old.estado <> 'hecho') then
    new.hecho_at := now();
  elsif new.estado <> 'hecho' then
    new.hecho_at := null;
  end if;
  return new;
end $$;
create trigger t_pendientes_hecho before insert or update of estado on public.pendientes
  for each row execute function public.pendiente_hecho_at();

-- ───────────────────────── RLS: cada uno ve y toca solo lo suyo
do $$
declare t text;
begin
  foreach t in array array['calendarios','eventos','pendientes','rutina','preferencias','conexiones','push_suscripciones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_propio', t);
  end loop;
end $$;
-- avisos_enviados: RLS sin políticas = solo el service_role.
alter table public.avisos_enviados enable row level security;

-- El token se ve una sola vez al crearlo: el navegador nunca lee el hash.
revoke select on public.conexiones from anon, authenticated;
grant select (id, user_id, nombre, alcance, revocada, last_used_at, created_at) on public.conexiones to authenticated;

-- ═════ supabase/migrations/20261214000002_avisos_cron.sql
-- Avisos: Supabase llama cada 5 minutos a /api/cron/avisos de la app (pg_cron + pg_net).
-- La dirección y el secreto no van en el código: se cargan una vez, después de publicar, con
--   select public.programar_avisos('https://TU-SITIO.netlify.app/api/cron/avisos', '<CRON_SECRET>');
-- y quedan guardados en Vault (cifrados).
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.programar_avisos(p_url text, p_secreto text)
returns text
language plpgsql
security definer
set search_path = public, extensions, vault, cron
as $$
begin
  if p_url !~ '^https://' then
    raise exception 'La dirección tiene que empezar con https://';
  end if;
  if length(coalesce(p_secreto, '')) < 16 then
    raise exception 'El secreto es muy corto';
  end if;
  delete from vault.secrets where name in ('agenda_avisos_url', 'agenda_avisos_secreto');
  perform vault.create_secret(p_url, 'agenda_avisos_url');
  perform vault.create_secret(p_secreto, 'agenda_avisos_secreto');
  perform cron.unschedule(jobid) from cron.job where jobname = 'agenda-avisos';
  perform cron.schedule(
    'agenda-avisos',
    '*/5 * * * *',
    $job$
      select net.http_get(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'agenda_avisos_url'),
        headers := jsonb_build_object(
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'agenda_avisos_secreto')
        ),
        timeout_milliseconds := 25000
      );
    $job$
  );
  return 'Avisos programados cada 5 minutos';
end $$;

-- Solo el dueño de la base (o el service_role) la puede correr.
revoke all on function public.programar_avisos(text, text) from public, anon, authenticated;

-- ═════ supabase/migrations/20261214000003_conexion_stoka.sql
-- Conexión con STOKA OS por OAuth (como la de Claude): tocás «Conectar STOKA», autorizás en STOKA OS
-- y la agenda guarda los tokens. Solo los lee el servidor (service role): sin políticas para la app.
create table public.conexion_stoka (
  user_id          uuid primary key references auth.users on delete cascade,
  servidor         text not null,                 -- origen de STOKA OS (https://…)
  client_id        text,                          -- registro dinámico en STOKA OS
  redirect_uri     text,
  -- mientras se autoriza
  estado_oauth     text,
  verificador      text,
  pedido_at        timestamptz,
  -- ya conectado
  access_token     text,
  access_vence     timestamptz,
  refresh_token    text,
  conectado_at     timestamptz,
  ultimo_error     text,
  updated_at       timestamptz not null default now()
);
create trigger t_conexion_stoka_upd before update on public.conexion_stoka for each row execute function public.tocar_updated_at();
alter table public.conexion_stoka enable row level security;
revoke all on public.conexion_stoka from anon, authenticated;

-- ═════ supabase/migrations/20261214000004_permisos.sql
-- Permisos explícitos. Los proyectos nuevos de Supabase ya no dan acceso automático a las tablas
-- nuevas: sin esto, la app ve «permission denied». Se puede correr más de una vez.
-- La RLS sigue mandando: cada uno ve solo lo suyo.

grant usage on schema public to authenticated, service_role;

-- La app (usuario con sesión)
grant select, insert, update, delete on
  public.calendarios, public.eventos, public.pendientes, public.rutina, public.preferencias, public.push_suscripciones
to authenticated;

-- Conexiones (Claude y widget): el hash del token nunca se lee desde la app.
revoke all on public.conexiones from anon, authenticated;
grant insert, update, delete on public.conexiones to authenticated;
grant select (id, user_id, nombre, alcance, revocada, last_used_at, created_at) on public.conexiones to authenticated;

-- Solo el servidor: avisos ya enviados y la conexión con STOKA.
revoke all on public.avisos_enviados from anon, authenticated;
revoke all on public.conexion_stoka from anon, authenticated;

-- El servidor (clave secreta) entra a todo; igual valida el token propio y filtra por usuario.
grant all on all tables in schema public to service_role;

-- ═════ supabase/migrations/20261214000005_resumenes.sql
-- Resúmenes de Claude guardados (el de hoy, el de la semana y el del mes): se arman la primera vez
-- que abrís la sección y se reusan mientras tu agenda no cambie, así no se le pide a Claude cada vez.
create table if not exists public.resumenes (
  user_id    uuid not null references auth.users on delete cascade,
  clave      text not null,            -- 'dia:2026-12-14', 'semana:2026-12-14', 'mes:2026-12'
  firma      text not null,            -- huella de los datos con que se armó
  datos      jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, clave)
);
alter table public.resumenes enable row level security;
drop policy if exists resumenes_propio on public.resumenes;
create policy resumenes_propio on public.resumenes for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.resumenes to authenticated;
grant all on public.resumenes to service_role;
notify pgrst, 'reload schema';

-- ═════ supabase/migrations/20261214000006_stoka_copia.sql
-- Copia de tus reuniones de STOKA en tu base: las pantallas leen siempre de acá (al instante) y la
-- app la actualiza por detrás cada unos minutos. Nunca se espera a STOKA para mostrar la agenda.
create table if not exists public.stoka_copia (
  user_id        uuid primary key references auth.users on delete cascade,
  eventos        jsonb not null default '[]'::jsonb,
  desde          date,
  hasta          date,
  actualizado_at timestamptz,
  error          text
);
alter table public.stoka_copia enable row level security;
drop policy if exists stoka_copia_propio on public.stoka_copia;
create policy stoka_copia_propio on public.stoka_copia for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.stoka_copia to authenticated;
grant all on public.stoka_copia to service_role;
notify pgrst, 'reload schema';
