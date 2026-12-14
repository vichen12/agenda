-- Prueba de RLS: dos usuarios no se ven entre sí.
\set ON_ERROR_STOP 1
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into public.calendarios (nombre) values ('Personal');
insert into public.eventos (titulo, inicio, fin) values ('Dentista', now(), now() + interval '1 hour');
insert into public.pendientes (titulo) values ('Llamar al contador');
update public.pendientes set estado = 'hecho';
select 'hecho_at seteado' where (select hecho_at from public.pendientes) is not null;
insert into public.rutina (titulo, tipo, dias, desde, hasta) values ('Dormir', 'descanso', '{1,2,3,4,5,6,7}', '23:30', '07:30');
insert into public.conexiones (nombre, token_hash) values ('Claude', 'abc');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select 'B no ve eventos de A' where (select count(*) from public.eventos) = 0;
select 'B no ve pendientes de A' where (select count(*) from public.pendientes) = 0;
do $$ begin
  begin
    insert into public.eventos (user_id, titulo, inicio, fin) values ('00000000-0000-0000-0000-00000000000a', 'intruso', now(), now());
    raise exception 'B pudo escribir como A';
  exception when insufficient_privilege then null; end;
  begin
    perform token_hash from public.conexiones;
    raise exception 'se puede leer token_hash';
  exception when insufficient_privilege then null; end;
end $$;
select 'ok final';
