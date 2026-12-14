// Clientes de Supabase. El del navegador y el del servidor usan la sesión (RLS).
// El "admin" usa el service_role y SOLO se usa en rutas que ya validaron un token propio.
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const URL_SB = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function supabaseServidor() {
  const store = await cookies();
  return createServerClient(URL_SB(), ANON(), {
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
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  return createClient(URL_SB(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}
