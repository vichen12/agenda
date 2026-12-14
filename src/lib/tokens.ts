// Tokens personales para Claude y el widget: se muestran una vez y se guarda solo su sha256.
import { createHash, randomBytes } from "node:crypto";

export function nuevoToken(prefijo: "cl" | "wg"): string {
  return `${prefijo}_${randomBytes(24).toString("base64url")}`;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Comparación de largo fijo para no filtrar por tiempo. */
export function mismoSecreto(a: string, b: string): boolean {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return x.equals(y) && a.length === b.length;
}
