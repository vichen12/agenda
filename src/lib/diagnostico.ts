// Revisa la instalación antes de mostrar la agenda: si falta algo, la app lo dice en vez de romperse.
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Problema {
  que: string;
  como: string;
  grave: boolean;
}

// Tabla y una columna que la app puede leer (conexiones no deja leer todas: el hash queda oculto).
const TABLAS: [string, string][] = [
  ["calendarios", "id"],
  ["eventos", "id"],
  ["pendientes", "id"],
  ["rutina", "id"],
  ["preferencias", "user_id"],
  ["conexiones", "id"],
  ["push_suscripciones", "id"],
];

function faltaTabla(e: { code?: string; message?: string } | null): boolean {
  if (!e) return false;
  return e.code === "PGRST205" || e.code === "42P01" || /could not find the table|does not exist/i.test(e.message ?? "");
}

export async function diagnosticar(sb: SupabaseClient): Promise<Problema[]> {
  const problemas: Problema[] = [];
  const resultados = await Promise.all(TABLAS.map(([t, col]) => sb.from(t).select(col).limit(1)));
  const faltan = TABLAS.filter((_, i) => faltaTabla(resultados[i].error)).map(([t]) => t);
  if (faltan.length) {
    problemas.push({
      que: `Falta crear la base de la agenda (no encuentro: ${faltan.join(", ")}).`,
      como: "En Supabase → SQL Editor, pegá entero el archivo supabase/instalar.sql del repositorio y tocá Run. Después recargá esta página.",
      grave: true,
    });
  } else {
    const otro = resultados.find((r) => r.error && !faltaTabla(r.error))?.error;
    if (otro) {
      problemas.push({
        que: `La base respondió con un error: ${otro.message || otro.code || "sin detalle"}`,
        como: "Revisá que NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en Netlify sean las de este proyecto, y volvé a publicar.",
        grave: true,
      });
    }
  }
  if (!process.env.SUPABASE_SECRET_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    problemas.push({
      que: "Falta SUPABASE_SECRET_KEY en Netlify.",
      como: "Sin ella no andan la conexión con Claude, el widget, STOKA ni los avisos. Cargala en Netlify → Site configuration → Environment variables y volvé a publicar.",
      grave: false,
    });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    problemas.push({
      que: "Falta ANTHROPIC_API_KEY en Netlify.",
      como: "Sin ella no anda el dictado ni «Armar mi semana». El resto de la agenda funciona.",
      grave: false,
    });
  }
  if (!process.env.AGENDA_USUARIOS) {
    problemas.push({
      que: "Falta AGENDA_USUARIOS en Netlify.",
      como: "Poné tu mail ahí: así nadie más puede entrar ni gastar tu clave de Claude.",
      grave: false,
    });
  }
  return problemas;
}
