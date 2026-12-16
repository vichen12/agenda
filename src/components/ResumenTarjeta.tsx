"use client";
// El resumen de Claude arriba de Hoy, Semana y Mes. Se pide solo al abrir la sección y el servidor lo
// guarda: mientras tu agenda no cambie, vuelve al instante sin pedirle nada a Claude.
import { AlertTriangle, ChevronDown, Lightbulb, RotateCcw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface Datos {
  titular: string;
  partes: { etiqueta: string; texto: string; ojo: string | null }[];
  consejo: string | null;
}

// Lo ya traído en esta visita: al ir y volver entre secciones no se vuelve a pedir.
const memoria = new Map<string, Datos>();

export function ResumenTarjeta({ alcance, dia, firmaLocal }: { alcance: "dia" | "semana" | "mes" | "proximos"; dia: string; firmaLocal: string }) {
  const clave = `${alcance}:${dia}:${firmaLocal}`;
  const [datos, setDatos] = useState<Datos | null>(() => memoria.get(clave) ?? null);
  const [error, setError] = useState<{ texto: string; sinClave: boolean } | null>(null);
  const [abierto, setAbierto] = useState(alcance === "dia" || alcance === "proximos");

  const pedir = useCallback(async () => {
    setError(null);
    try {
      const r = await fetch("/api/resumen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ alcance, dia }) });
      const j = await r.json();
      if (!r.ok) return setError({ texto: j.error || "No pude hacer el resumen.", sinClave: !!j.sinClave });
      memoria.set(clave, j);
      setDatos(j);
    } catch {
      setError({ texto: "No pude hacer el resumen ahora.", sinClave: false });
    }
  }, [alcance, dia, clave]);

  useEffect(() => {
    const ya = memoria.get(clave);
    if (ya) return setDatos(ya);
    setDatos(null);
    pedir();
  }, [clave, pedir]);

  if (error?.sinClave) {
    return <p className="mb-4 rounded-[20px] border border-dashed border-linea px-4 py-3 text-[13.5px] text-suave">{error.texto}</p>;
  }

  const muchas = (datos?.partes.length ?? 0) > 1;
  return (
    <section className="anim-entrar tarjeta relative mb-4 overflow-hidden !rounded-[24px] p-4 sm:p-5" aria-live="polite">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[.12em] text-acento-hondo">
        <Sparkles className="h-4 w-4" /> Resumen
      </div>
      {!datos && !error && (
        <div className="mt-3 space-y-2" aria-label="Armando el resumen">
          <div className="h-4 w-11/12 animate-pulse rounded-lg bg-hundido" />
          <div className="h-4 w-8/12 animate-pulse rounded-lg bg-hundido" />
        </div>
      )}
      {error && (
        <div className="mt-2 flex items-center justify-between gap-3 text-sm text-suave">
          <span>{error.texto}</span>
          <button onClick={pedir} className="boton !h-9 !px-3 !text-sm">
            <RotateCcw className="h-4 w-4" /> Reintentar
          </button>
        </div>
      )}
      {datos && (
        <div className="anim-aparecer">
          <p className="mt-2 text-[16.5px] font-semibold leading-snug tracking-[-0.01em]">{datos.titular}</p>
          {!muchas && datos.partes[0] && <p className="mt-1.5 leading-relaxed text-suave">{datos.partes[0].texto}</p>}
          {!muchas && datos.partes[0]?.ojo && <Ojo texto={datos.partes[0].ojo} />}
          {muchas && abierto && (
            <ol className="mt-3 space-y-2.5">
              {datos.partes.map((p) => (
                <li key={p.etiqueta} className="border-l-2 border-[#d9dbfc] pl-3">
                  <p className="text-[12px] font-semibold uppercase tracking-[.1em] text-suave first-letter:uppercase">{p.etiqueta}</p>
                  <p className="leading-relaxed">{p.texto}</p>
                  {p.ojo && <Ojo texto={p.ojo} />}
                </li>
              ))}
            </ol>
          )}
          {datos.consejo && (abierto || !muchas) && (
            <p className="mt-3 flex items-start gap-2 rounded-2xl bg-acento-suave px-3 py-2.5 text-[14px] leading-relaxed">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-acento-hondo" /> {datos.consejo}
            </p>
          )}
          {muchas && (
            <button onClick={() => setAbierto((v) => !v)} className="mt-2 flex h-10 items-center gap-1.5 text-sm font-medium text-acento-hondo">
              {abierto ? "Ver menos" : alcance === "mes" ? "Ver semana por semana" : "Ver día por día"}
              <ChevronDown className={`h-4 w-4 transition-transform ${abierto ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Ojo({ texto }: { texto: string }) {
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-[13.5px] text-aviso">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {texto}
    </p>
  );
}
