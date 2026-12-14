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
