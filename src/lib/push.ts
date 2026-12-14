// Envío de notificaciones (Web Push). Las claves VAPID van en variables de entorno.
import * as webpush from "web-push";

export function pushConfigurado(): boolean {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export async function enviarPush(
  sus: { endpoint: string; p256dh: string; auth: string },
  aviso: { titulo: string; cuerpo: string; url: string; clave: string },
): Promise<"ok" | "vencida" | "error"> {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:agenda@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  try {
    await webpush.sendNotification(
      { endpoint: sus.endpoint, keys: { p256dh: sus.p256dh, auth: sus.auth } },
      JSON.stringify({ title: aviso.titulo, body: aviso.cuerpo, url: aviso.url, tag: aviso.clave }),
      { TTL: 3600 },
    );
    return "ok";
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 ? "vencida" : "error";
  }
}
