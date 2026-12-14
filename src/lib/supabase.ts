// Clientes de Supabase. El del navegador y el del servidor usan la sesión (RLS).
// El "admin" usa el service_role y SOLO se usa en rutas que ya validaron un token propio.
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { clavePublica, claveSecreta, supabaseUrl } from "./env";


export async function supabaseServidor() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), clavePublica(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) store.set(name, value, options);
        } catch {
          // En un Server Component no se pueden escribir cookies: el middleware ya refresca la sesión.
        }
      },
    },
  });
}

export function supabaseAdmin() {
  return createClient(supabaseUrl(), claveSecreta(), { auth: { persistSession: false, autoRefreshToken: false } });
}
