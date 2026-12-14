// Lo llama Supabase (pg_cron) cada 5 minutos con CRON_SECRET. Manda los avisos que tocan.
import { avisosQueTocan } from "@/lib/avisos";
import { cargarAgenda } from "@/lib/datos";
import { enviarPush, pushConfigurado } from "@/lib/push";
import { supabaseAdmin } from "@/lib/supabase";
import { hoy, sumarDias } from "@/lib/tiempo";
import { mismoSecreto } from "@/lib/tokens";
import { sincronizar } from "@/lib/stoka-copia";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secreto = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secreto || !mismoSecreto(auth, `Bearer ${secreto}`)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const admin = supabaseAdmin();
  // De paso, mantiene al día la copia de STOKA aunque no abras la app (como mucho 8 s).
  const { data: conectados } = await admin.from("conexion_stoka").select("user_id").not("access_token", "is", null);
  await Promise.race([
    Promise.all((conectados ?? []).map((c) => sincronizar(admin, c.user_id).catch(() => null))),
    new Promise((ok) => setTimeout(ok, 8000)),
  ]);
  if (!pushConfigurado()) return Response.json({ enviados: 0, nota: "Faltan las claves VAPID" });

  const { data: subs } = await admin.from("push_suscripciones").select("id,user_id,endpoint,p256dh,auth");
  const porUsuario = new Map<string, NonNullable<typeof subs>>();
  for (const s of subs ?? []) porUsuario.set(s.user_id, [...(porUsuario.get(s.user_id) ?? []), s]);

  const ahora = new Date();
  let enviados = 0;
  for (const [userId, lista] of porUsuario) {
    const d = hoy(ahora);
    const ag = await cargarAgenda(admin, userId, d, sumarDias(d, 1));
    const ids = ag.items.filter((i) => i.origen === "propio").map((i) => i.filaId!);
    const { data: evs } = ids.length
      ? await admin.from("eventos").select("id,avisos_min").eq("user_id", userId).in("id", [...new Set(ids)])
      : { data: [] };
    const avisosPropios = new Map((evs ?? []).map((e) => [e.id as string, e.avisos_min as number[]]));
    const avisos = avisosQueTocan({ items: ag.items, avisosPropios, prefs: ag.prefs, ahora });
    for (const a of avisos) {
      // Reserva la clave primero: si ya estaba, ese aviso ya salió.
      const { error } = await admin.from("avisos_enviados").insert({ clave: `${userId}:${a.clave}`, user_id: userId });
      if (error) continue;
      for (const s of lista) {
        const r = await enviarPush(s, a);
        if (r === "vencida") await admin.from("push_suscripciones").delete().eq("id", s.id);
        if (r === "ok") enviados++;
      }
    }
  }
  // Limpieza: lo enviado hace más de 3 días ya no hace falta.
  await admin.from("avisos_enviados").delete().lt("enviado_at", new Date(ahora.getTime() - 3 * 86400000).toISOString());
  return Response.json({ enviados });
}
