# Agenda de Vichen

Agenda personal que se maneja hablando. Junta en un solo lugar:

- **Lo tuyo**: eventos, tiempo ocupado y **descanso** (tiempo protegido), con repeticiones.
- **Tu rutina fija**: facultad, trabajo, dormir… cada semana, sin cargarla de nuevo.
- **STOKA**: tus reuniones de STOKA OS aparecen solas (solo lectura, no toca STOKA OS).
- **Otras agendas**: cualquier link `.ics` (Google Calendar, la agenda de otro emprendimiento).
- **Pendientes**: una bandeja para tirar lo que tenés en la cabeza; Claude te los reparte en tus huecos libres.

Se usa de cuatro formas:

1. **Voz en la app**: tocás el micrófono, decís «che, el jueves a las 5 tengo dentista y el sábado no me pongas nada»; Claude lo ordena y vos confirmás.
2. **Hablando con Claude** (Claude Duet o claude.ai): la app es un conector MCP. Le pedís «¿qué tengo mañana?», «¿cuándo estoy libre esta semana?» o «anotame que el martes estoy ocupado a la tarde».
3. **Widget** en la pantalla de inicio (iPhone con Scriptable: `widget/agenda-iphone.scriptable.js`).
4. **Avisos** en el celular: antes de cada cosa y un resumen de mañana por la noche.

## Cómo está hecha

- Next.js 15 (App Router) + TypeScript + Tailwind 4, instalable como app (PWA).
- Supabase: Postgres + Auth, con RLS en todas las tablas. Migraciones en `supabase/migrations`.
- Claude API (`claude-opus-5-5`, salidas estructuradas) para el dictado y para armar la semana.
- Hora de Mendoza en todo (`src/lib/tiempo.ts`).

```
src/lib/agenda.ts     junta eventos, repeticiones, rutina, STOKA e .ics (lógica pura, con tests)
src/lib/huecos.ts     huecos libres respetando descanso y rutina
src/lib/claude.ts     dictado → acciones, y plan de la semana
src/lib/mcp.ts        el conector para Claude (ver_agenda, huecos_libres, agregar, mover, borrar, tachar)
src/lib/stoka.ts      lee la agenda de STOKA OS por su conector
src/lib/stoka-oauth.ts conexión con STOKA OS por OAuth (PKCE, refresh que rota)
src/lib/avisos.ts     qué avisos tocan ahora (lo llama Supabase cada 5 min)
src/app/(app)/        pantallas: Hoy, Semana, Mes, Organizar, Ajustes
```

## Puesta en marcha

1. **Supabase**: crear el proyecto y aplicar las migraciones (`supabase link` + `supabase db push`), o pegar `supabase/instalar.sql` entero en el SQL Editor.
   Si ya la habías creado con una versión anterior y la agenda dice que falta una tabla, pegá **`supabase/completar.sql`**: se puede correr las veces que quieras.
2. **Usuario**: en Supabase → Authentication → Users → Add user (mail y contraseña), y apagar «Allow new users to sign up» en Authentication → Sign In / Providers. Poné tu mail en `AGENDA_USUARIOS`: cualquier otra cuenta queda afuera.
3. **Netlify**: Add new site → Import an existing project → GitHub → `vichen12/agenda`. Netlify reconoce Next.js solo (`netlify.toml`). Cargar las variables de `.env.example` en Site configuration → Environment variables y volver a publicar.
4. **Avisos**: después de publicar, en el SQL editor de Supabase:
   ```sql
   select public.programar_avisos('https://TU-SITIO.netlify.app/api/cron/avisos', '<el mismo CRON_SECRET>');
   ```
5. **STOKA**: Ajustes → al lado de STOKA, «Conectar»: entrás a STOKA OS y tocás Autorizar. (STOKA OS tiene que tener habilitada la dirección `https://TU-SITIO/api/stoka/callback`.)
6. **Claude**: en la app, Ajustes → Hablar con Claude → crear conexión, y pegar esa dirección en Claude como conector personalizado.
7. **Widget**: Ajustes → Widget → crear dirección, y seguir las instrucciones de `widget/agenda-iphone.scriptable.js`.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # completar
npm run dev
npm test                     # tests de la lógica
npx supabase start           # base local (necesita Docker); aplica las migraciones
```
