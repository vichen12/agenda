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
