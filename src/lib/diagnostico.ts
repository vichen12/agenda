// Revisa la instalación antes de mostrar la agenda: si falta algo, la app lo dice en vez de romperse.
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabase";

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

// Cuando la instalación está bien, no se vuelve a revisar en cada pantalla: se guarda el resultado
// unos minutos en la memoria del servidor (son 9 consultas a la base).
let bienHasta = 0;
let ultimo: Problema[] = [];

export async function diagnosticar(sb: SupabaseClient, forzar = false): Promise<Problema[]> {
  if (!forzar && bienHasta > Date.now()) return ultimo;
  const problemas = await revisar(sb);
  if (!problemas.some((p) => p.grave)) {
    bienHasta = Date.now() + 10 * 60 * 1000;
    ultimo = problemas;
  }
  return problemas;
}

async function revisar(sb: SupabaseClient): Promise<Problema[]> {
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
  // Las tablas que solo lee el servidor (no se ven con la sesión del usuario).
  if (!problemas.some((p) => p.grave) && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    const SOLO_SERVIDOR: [string, string][] = [
      ["conexion_stoka", "user_id"],
      ["avisos_enviados", "clave"],
      ["stoka_copia", "user_id"],
      ["resumenes", "clave"],
    ];
    try {
      const admin = supabaseAdmin();
      const r = await Promise.all(SOLO_SERVIDOR.map(([t, col]) => admin.from(t).select(col).limit(1)));
      const faltanS = SOLO_SERVIDOR.filter((_, i) => faltaTabla(r[i].error)).map(([t]) => t);
      if (faltanS.length) {
        problemas.push({
          que: `A la base le falta una parte (${faltanS.join(", ")}).`,
          como: "Sin eso no andan del todo STOKA, los avisos o los resúmenes. En Supabase → SQL Editor, pegá entero el archivo supabase/completar.sql del repositorio y tocá Run (se puede correr las veces que quieras). Después recargá.",
          grave: false,
        });
      }
    } catch {
      // Sin clave secreta válida: lo avisa el chequeo de abajo o la pantalla de STOKA.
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
      como: "Sin ella no andan el dictado, el Resumen ni «Armar mi semana». El resto de la agenda funciona.",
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
