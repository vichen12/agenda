"use client";
// El resumen de Claude: tocás "Resumen" y te cuenta tu día o tu semana, día por día.
import { AlertTriangle, CalendarRange, Lightbulb, Loader2, RotateCcw, Sun, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { diaRelativo, fmtDiaLargo, hoy } from "@/lib/tiempo";
import { Chip } from "./Chip";
import { Hoja } from "./Hoja";

type Alcance = "dia" | "semana";
interface Datos {
  titular: string;
  dias: { dia: string; resumen: string; ojo: string | null }[];
  consejo: string | null;
  avisos: string[];
}

export function abrirResumen(alcance: Alcance, dia?: string) {
  window.dispatchEvent(new CustomEvent("agenda:resumen", { detail: { alcance, dia } }));
}

function nombreDia(dia: string) {
  const r = diaRelativo(dia);
  const t = r === "hoy" || r === "mañana" || r === "ayer" ? `${r} · ${fmtDiaLargo(dia).split(" ").slice(0, 2).join(" ")}` : fmtDiaLargo(dia);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function Resumen() {
  const [abierta, setAbierta] = useState(false);
  const [alcance, setAlcance] = useState<Alcance>("dia");
  const [dia, setDia] = useState<string>(hoy());
  const [cargando, setCargando] = useState(false);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pedir = useCallback(async (a: Alcance, d: string) => {
    setCargando(true);
    setError(null);
    setDatos(null);
    try {
      const r = await fetch("/api/resumen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ alcance: a, dia: d }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No pude hacer el resumen.");
      setDatos(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const abrir = (e: Event) => {
      const d = (e as CustomEvent<{ alcance: Alcance; dia?: string }>).detail;
      const dd = d.dia ?? hoy();
      setAlcance(d.alcance);
      setDia(dd);
      setAbierta(true);
      pedir(d.alcance, dd);
    };
    window.addEventListener("agenda:resumen", abrir);
    return () => window.removeEventListener("agenda:resumen", abrir);
  }, [pedir]);

  function cambiar(a: Alcance) {
    if (a === alcance || cargando) return;
    setAlcance(a);
    pedir(a, dia);
  }

  return (
    <Hoja abierta={abierta} onCerrar={() => setAbierta(false)} titulo="Resumen">
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-hundido p-1">
        {(
          [
            ["dia", dia === hoy() ? "Hoy" : "Ese día", Sun],
            ["semana", "7 días", CalendarRange],
          ] as const
        ).map(([a, texto, Icono]) => (
          <button
            key={a}
            onClick={() => cambiar(a)}
            className={`flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-medium transition ${alcance === a ? "bg-white text-tinta shadow-[0_1px_2px_rgba(15,16,32,.06),0_6px_16px_-10px_rgba(15,16,32,.3)]" : "text-suave"}`}
          >
            <Icono className="h-[18px] w-[18px]" /> {texto}
          </button>
        ))}
      </div>

      {cargando && (
        <div className="flex flex-col items-center gap-3 py-12 text-suave">
          <span className="grid h-14 w-14 place-items-center rounded-[20px] pastel-violeta">
            <Loader2 className="h-7 w-7 animate-spin" />
          </span>
          Mirando {alcance === "dia" ? "tu día" : "tu semana"}…
        </div>
      )}

      {error && !cargando && (
        <div className="space-y-3">
          <p className="aviso aviso-error">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </p>
          <button className="boton w-full" onClick={() => pedir(alcance, dia)}>
            <RotateCcw className="h-4 w-4" /> Probar de nuevo
          </button>
        </div>
      )}

      {datos && !cargando && (
        <div className="anim-aparecer space-y-4">
          <p className="text-[19px] font-semibold leading-snug tracking-[-0.02em]">{datos.titular}</p>
          {datos.avisos.map((a) => (
            <p key={a} className="aviso aviso-alerta !py-3 !text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {a}
            </p>
          ))}
          <ol className="space-y-2.5">
            {datos.dias.map((d) => (
              <li key={d.dia} className="rounded-[20px] border border-linea bg-white p-4 shadow-[0_1px_2px_rgba(15,16,32,.04)]">
                <p className="rotulo !mb-1.5 !px-0">{nombreDia(d.dia)}</p>
                <p className="leading-relaxed">{d.resumen}</p>
                {d.ojo && (
                  <p className="mt-2.5 flex items-start gap-2 rounded-xl bg-aviso-suave px-3 py-2 text-[13.5px] text-aviso">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {d.ojo}
                  </p>
                )}
              </li>
            ))}
          </ol>
          {datos.consejo && (
            <div className="flex items-start gap-3 rounded-[20px] border border-[#d9dbfc] bg-acento-suave p-4">
              <Chip Icono={Lightbulb} tono="violeta" tamano="sm" />
              <p className="pt-1 leading-relaxed">{datos.consejo}</p>
            </div>
          )}
        </div>
      )}
    </Hoja>
  );
}
