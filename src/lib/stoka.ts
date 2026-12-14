// Las reuniones de STOKA OS. Habla con el conector de STOKA OS (el mismo que usa Claude) con tu
// conexión de «Conectar STOKA». Solo escribe en STOKA OS cuando confirmás una reunión nueva.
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

/** Crea una reunión en STOKA OS (create_evento). Si la conexión es de solo ver, tira un error claro. */
export async function crearEventoStoka(
  token: string,
  e: { titulo: string; inicio: Date; fin: Date | null; todoElDia: boolean; lugar?: string | null; notas?: string | null },
): Promise<void> {
  const url = new URL(process.env.STOKA_MCP_URL || URL_DEFAULT);
  const transport = new StreamableHTTPClientTransport(url, { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
  const client = new Client({ name: "agenda-vichen", version: "1.0.0" });
  const tiempo = AbortSignal.timeout(9000);
  try {
    await client.connect(transport, { signal: tiempo });
    const r = await client.callTool(
      {
        name: "create_evento",
        arguments: {
          titulo: e.titulo,
          starts_at: e.inicio.toISOString(),
          ...(e.fin && !e.todoElDia ? { ends_at: e.fin.toISOString() } : {}),
          todo_el_dia: e.todoElDia,
          ...(e.lugar ? { ubicacion: e.lugar } : {}),
          ...(e.notas ? { descripcion: e.notas } : {}),
        },
      },
      undefined,
      { signal: tiempo },
    );
    const texto = (r.content as { type: string; text?: string }[] | undefined)?.find((c) => c.type === "text")?.text ?? "";
    if (r.isError) {
      if (/permis|scope|lectura|solo ver|forbidden|403/i.test(texto)) throw new Error("Tu conexión con STOKA es de solo ver: en STOKA OS → Configuración → Mis conexiones, dale permiso para editar.");
      throw new Error(texto || "STOKA OS no creó la reunión.");
    }
  } finally {
    await client.close().catch(() => {});
  }
}
