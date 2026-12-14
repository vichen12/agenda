// /.well-known/assetlinks.json: le dice a Android que la app com.vichen.agenda es de esta web,
// así se abre a pantalla completa (sin la barra de Chrome). El armado de Android actualiza el archivo.
import datos from "../../../../public/.well-known/assetlinks.json";

export const dynamic = "force-static";

export function GET() {
  return Response.json(datos, { headers: { "Cache-Control": "public, max-age=300" } });
}
