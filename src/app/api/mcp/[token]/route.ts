// Conector MCP para Claude (Streamable HTTP, sin estado). La dirección lleva tu token personal:
// /api/mcp/<token>. Se crea y se revoca en Ajustes → Conectar con Claude.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { crearServidorMcp } from "@/lib/mcp";
import { usuarioPorToken } from "@/lib/sesion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function manejar(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const u = await usuarioPorToken(token, "claude");
  if (!u) return Response.json({ error: "Conexión inválida o revocada." }, { status: 401 });
  const server = crearServidorMcp(u.sb, u.userId);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // Sin estado: cada pedido arma y suelta su servidor.
    void server.close();
  }
}

export { manejar as GET, manejar as POST, manejar as DELETE };
