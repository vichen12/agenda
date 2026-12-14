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
