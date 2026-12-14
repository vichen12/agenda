// Variables de Supabase. Acepta los nombres nuevos (publishable / secret) y los viejos (anon / service_role).
export function supabaseUrl(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!v) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL");
  return v;
}

export function clavePublica(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!v) throw new Error("Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return v;
}

/** La clave secreta: solo en el servidor, nunca en el navegador. */
export function claveSecreta(): string {
  const v = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!v) throw new Error("Falta SUPABASE_SECRET_KEY");
  return v;
}

/** Mails que pueden usar la agenda. Vacío = cualquiera con cuenta en tu Supabase. */
export function usuarioPermitido(email: string | null | undefined): boolean {
  const lista = (process.env.AGENDA_USUARIOS || "")
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  if (!lista.length) return true;
  return !!email && lista.includes(email.toLowerCase());
}
