// Una huella corta de una lista de textos (sirve para saber si algo cambió, no es para seguridad).
export function huella(textos: string[]): string {
  let h = 5381;
  for (const t of textos) for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
