-- COMPLETAR LA BASE: si ya corriste una versión vieja de instalar.sql y la agenda dice que
-- falta una tabla (por ejemplo conexion_stoka), pegá ESTE archivo entero en Supabase → SQL Editor
-- y tocá Run. Se puede correr las veces que quieras: no borra nada ni duplica.

-- ─── avisos (función para programarlos) ───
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


-- ─── conexión con STOKA ───
-- Conexión con STOKA OS por OAuth (como la de Claude): tocás «Conectar STOKA», autorizás en STOKA OS
-- y la agenda guarda los tokens. Solo los lee el servidor (service role): sin políticas para la app.
create table if not exists public.conexion_stoka (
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
drop trigger if exists t_conexion_stoka_upd on public.conexion_stoka;
create trigger t_conexion_stoka_upd before update on public.conexion_stoka for each row execute function public.tocar_updated_at();
alter table public.conexion_stoka enable row level security;
revoke all on public.conexion_stoka from anon, authenticated;


-- ─── permisos ───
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


-- ─── resúmenes guardados ───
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

-- ─── copia de STOKA ───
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

-- Que la API vea las tablas nuevas enseguida.
notify pgrst, 'reload schema';
