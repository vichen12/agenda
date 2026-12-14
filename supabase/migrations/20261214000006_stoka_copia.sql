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
