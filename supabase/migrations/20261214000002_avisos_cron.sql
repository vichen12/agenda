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
