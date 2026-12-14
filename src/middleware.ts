// Refresca la sesión de Supabase y manda al login a quien no la tiene.
// Las rutas de API que entran por token propio (Claude, widget, avisos) quedan afuera.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLICAS = ["/login", "/auth", "/api/mcp", "/api/widget", "/api/cron", "/manifest.webmanifest", "/sw.js"];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of lista) res.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const ruta = req.nextUrl.pathname;
  if (!data.user && !PUBLICAS.some((p) => ruta.startsWith(p))) {
    if (ruta.startsWith("/api/")) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|.*\\.(?:png|svg|ico|webp)$).*)"],
};
