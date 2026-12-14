// Las reuniones de STOKA OS, solo para ver. Habla con el conector de STOKA OS (el mismo que usa
// Claude) con una conexión personal: STOKA_MCP_TOKEN. Nunca escribe nada en STOKA OS.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { EventoExterno } from "./tipos";

const URL_DEFAULT = "https://stoka-os.vercel.app/api/mcp";

/** Con token fijo en variables (opcional). Lo normal es «Conectar STOKA» en Ajustes (OAuth). */
export function stokaPorVariable(): boolean {
  return !!process.env.STOKA_MCP_TOKEN;
}

interface FilaStoka {
  id: string;
  titulo: string;
  tipo?: string | null;
  starts_at: string;
  ends_at: string | null;
  ubicacion?: string | null;
  empresa?: string | null;
}

export function normalizarStoka(filas: FilaStoka[]): EventoExterno[] {
  return filas
    .filter((f) => f && f.id && f.starts_at)
    .map((f) => {
      const inicio = new Date(f.starts_at);
      const todoElDia = !f.ends_at;
      const fin = f.ends_at ? new Date(f.ends_at) : new Date(inicio.getTime() + 86400000);
      return {
        id: f.id,
        titulo: f.titulo,
        inicio: inicio.toISOString(),
        fin: fin.toISOString(),
        todoElDia,
        lugar: f.ubicacion ?? null,
        detalle: f.empresa ?? null,
      };
    });
}

/** Eventos de STOKA entre dos días (AAAA-MM-DD, incluidos). Si falla, tira un error legible. */
export async function eventosStoka(desde: string, hasta: string, token: string | null): Promise<EventoExterno[]> {
  if (!token) return [];
  const url = new URL(process.env.STOKA_MCP_URL || URL_DEFAULT);
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: "agenda-vichen", version: "1.0.0" });
  const tiempo = AbortSignal.timeout(10000);
  try {
    await client.connect(transport, { signal: tiempo });
    const r = await client.callTool({ name: "list_eventos", arguments: { desde, hasta } }, undefined, { signal: tiempo });
    const bloque = (r.content as { type: string; text?: string }[] | undefined)?.find((c) => c.type === "text");
    if (r.isError || !bloque?.text) throw new Error(bloque?.text || "STOKA OS no devolvió eventos");
    const filas = JSON.parse(bloque.text);
    if (!Array.isArray(filas)) throw new Error("Respuesta inesperada de STOKA OS");
    return normalizarStoka(filas);
  } finally {
    await client.close().catch(() => {});
  }
}
