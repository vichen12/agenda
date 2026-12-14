"use client";
// Dictado: hablás (o escribís), Claude lo ordena, vos confirmás qué se carga.
import { Bed, Briefcase, CalendarPlus, Check, ListTodo, Loader2, Mic, MicOff, RotateCcw, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cargarDictado } from "@/app/acciones";
import type { Accion } from "@/lib/claude";
import { diaRelativo } from "@/lib/tiempo";
import { Chip, type Tono } from "./Chip";
import { Hoja } from "./Hoja";

type Fase = "escuchar" | "pensando" | "propuesta" | "guardando" | "listo";

interface Reconocedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] & { length: number } }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}

function crearReconocedor(): Reconocedor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

const ICONO = { evento: CalendarPlus, ocupado: Briefcase, descanso: Bed, pendiente: ListTodo };
const TONO: Record<Accion["tipo"], Tono> = { evento: "violeta", ocupado: "gris", descanso: "verde", pendiente: "ambar" };
const REPITE: Record<Accion["repetir"], string> = {
  no: "",
  diario: "todos los días",
  semanal: "cada semana",
  lunes_a_viernes: "de lunes a viernes",
  mensual: "cada mes",
};

function cuando(a: Accion): string {
  if (a.tipo === "pendiente") return a.dia ? `para ${diaRelativo(a.dia)}` : "sin fecha";
  const dia = a.dia ? diaRelativo(a.dia) : "hoy";
  const horas = a.todo_el_dia || !a.desde ? "todo el día" : `${a.desde}${a.hasta ? `–${a.hasta}` : ""}`;
  return [dia, horas, REPITE[a.repetir]].filter(Boolean).join(" · ");
}

export function Voz() {
  const router = useRouter();
  const params = useSearchParams();
  const [abierta, setAbierta] = useState(false);
  const [fase, setFase] = useState<Fase>("escuchar");
  const [texto, setTexto] = useState("");
  const [parcial, setParcial] = useState("");
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [respuesta, setRespuesta] = useState("");
  const [acciones, setAcciones] = useState<(Accion & { usar: boolean })[]>([]);
  const rec = useRef<Reconocedor | null>(null);
  const [hayMic, setHayMic] = useState(true);

  const reiniciar = useCallback(() => {
    setFase("escuchar");
    setTexto("");
    setParcial("");
    setError(null);
    setRespuesta("");
    setAcciones([]);
  }, []);

  const parar = useCallback(() => {
    rec.current?.stop();
    setEscuchando(false);
  }, []);

  const escuchar = useCallback(() => {
    const r = crearReconocedor();
    if (!r) {
      setHayMic(false);
      return;
    }
    rec.current = r;
    r.lang = "es-AR";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let fin = "";
      let medio = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) fin += t;
        else medio += t;
      }
      if (fin) setTexto((prev) => (prev ? `${prev.trimEnd()} ${fin.trim()}` : fin.trim()));
      setParcial(medio);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setError("Necesito permiso para el micrófono. También podés escribir o usar el dictado del teclado.");
        setHayMic(false);
      }
      setEscuchando(false);
    };
    r.onend = () => {
      setEscuchando(false);
      setParcial("");
    };
    try {
      r.start();
      setEscuchando(true);
      setError(null);
    } catch {
      setHayMic(false);
    }
  }, []);

  useEffect(() => {
    const abrir = () => {
      reiniciar();
      setAbierta(true);
      // Arranca a escuchar solo: el toque en el botón ya es el gesto que pide el navegador.
      setTimeout(escuchar, 150);
    };
    window.addEventListener("agenda:voz", abrir);
    return () => window.removeEventListener("agenda:voz", abrir);
  }, [escuchar, reiniciar]);

  useEffect(() => {
    if (params.get("voz") === "1") {
      reiniciar();
      setAbierta(true);
    }
  }, [params, reiniciar]);

  const cerrar = useCallback(() => {
    parar();
    setAbierta(false);
  }, [parar]);

  async function ordenar() {
    parar();
    const t = `${texto} ${parcial}`.trim();
    if (!t) return;
    setFase("pensando");
    setError(null);
    try {
      const r = await fetch("/api/voz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texto: t }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No pude procesarlo.");
      setRespuesta(j.respuesta);
      setAcciones((j.acciones as Accion[]).map((a) => ({ ...a, usar: true })));
      setFase("propuesta");
    } catch (e) {
      setError((e as Error).message);
      setFase("escuchar");
    }
  }

  async function cargar() {
    const elegidas: Accion[] = acciones.filter((a) => a.usar).map((a) => { const copia: Partial<typeof a> = { ...a }; delete copia.usar; return copia as Accion; });
    if (!elegidas.length) return cerrar();
    setFase("guardando");
    const r = await cargarDictado(elegidas);
    if (!r.ok) {
      setError(r.error);
      setFase("propuesta");
      return;
    }
    setFase("listo");
    router.refresh();
    setTimeout(cerrar, 900);
  }

  const elegidas = acciones.filter((a) => a.usar).length;

  return (
    <Hoja abierta={abierta} onCerrar={cerrar} titulo={fase === "propuesta" ? "Esto entendí" : "Contame"}>
      {fase === "escuchar" && (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 pb-2 pt-1">
            <button
              onClick={escuchando ? parar : escuchar}
              disabled={!hayMic}
              className="relative grid h-[84px] w-[84px] place-items-center rounded-[28px] text-white shadow-[0_18px_36px_-14px_rgba(91,91,246,.9),inset_0_1px_0_rgba(255,255,255,.3)] transition-transform duration-200 active:scale-95 disabled:!bg-none disabled:bg-hundido disabled:text-tenue disabled:shadow-none"
              style={hayMic ? { background: "var(--degradado-central)" } : undefined}
              aria-label={escuchando ? "Dejar de escuchar" : "Hablar"}
            >
              {escuchando && <span className="anim-latido absolute inset-0 rounded-[28px]" style={{ background: "var(--degradado-central)" }} />}
              {hayMic ? <Mic className="relative h-9 w-9" /> : <MicOff className="h-9 w-9" />}
            </button>
            <p className={`text-sm font-medium ${escuchando ? "text-acento-hondo" : "text-suave"}`}>
              {escuchando ? "Te escucho…" : hayMic ? "Tocá para hablar" : "Escribí o usá el micrófono del teclado"}
            </p>
          </div>
          <textarea
            className="campo min-h-32 resize-none leading-relaxed"
            placeholder={'"El jueves a las 5 tengo dentista, el sábado no me pongas nada y tengo que llamar al contador antes del viernes"'}
            value={parcial ? `${texto} ${parcial}`.trim() : texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          {error && <p className="text-sm text-peligro">{error}</p>}
          <button className="boton boton-primario w-full" onClick={ordenar} disabled={!`${texto}${parcial}`.trim()}>
            <Sparkles className="h-4 w-4" /> Ordenar con Claude
          </button>
          <p className="text-center text-xs text-suave">También podés preguntarle: «¿qué tengo mañana?»</p>
        </div>
      )}

      {fase === "pensando" && (
        <div className="flex flex-col items-center gap-3 py-12 text-suave">
          <span className="grid h-14 w-14 place-items-center rounded-[20px] pastel-violeta">
            <Loader2 className="h-7 w-7 animate-spin" />
          </span>
          Ordenando lo que dijiste…
        </div>
      )}

      {(fase === "propuesta" || fase === "guardando") && (
        <div className="space-y-4">
          <p className="rounded-[20px] border border-[#d9dbfc] bg-acento-suave px-4 py-3.5 leading-relaxed text-tinta">{respuesta}</p>
          {acciones.length > 0 && (
            <ul className="space-y-2">
              {acciones.map((a, i) => {
                const Icono = ICONO[a.tipo];
                return (
                  <li key={i}>
                    <button
                      onClick={() => setAcciones((xs) => xs.map((x, j) => (j === i ? { ...x, usar: !x.usar } : x)))}
                      className={`flex w-full items-center gap-3 rounded-[20px] border p-3 text-left transition ${a.usar ? "border-linea bg-white shadow-[0_1px_2px_rgba(15,16,32,.04)]" : "border-transparent bg-hundido opacity-50"}`}
                    >
                      <Chip Icono={Icono} tono={TONO[a.tipo]} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{a.titulo}</span>
                        <span className="block truncate text-sm text-suave">
                          {a.tipo === "descanso" ? "Descanso · " : a.tipo === "ocupado" ? "Ocupado · " : ""}
                          {cuando(a)}
                          {a.lugar ? ` · ${a.lugar}` : ""}
                        </span>
                      </span>
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${a.usar ? "text-white" : "bg-linea"}`} style={a.usar ? { background: "var(--degradado)" } : undefined}>
                        {a.usar && <Check className="h-4 w-4" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {error && <p className="text-sm text-peligro">{error}</p>}
          <div className="flex gap-2">
            <button className="boton !w-11 !px-0" onClick={reiniciar} aria-label="Volver a dictar">
              <RotateCcw className="h-4 w-4" />
            </button>
            {acciones.length > 0 ? (
              <button className="boton boton-primario flex-1" onClick={cargar} disabled={fase === "guardando" || !elegidas}>
                {fase === "guardando" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {elegidas === 1 ? "Cargar 1" : `Cargar ${elegidas}`}
              </button>
            ) : (
              <button className="boton boton-primario flex-1" onClick={cerrar}>
                Listo
              </button>
            )}
          </div>
        </div>
      )}

      {fase === "listo" && (
        <div className="flex flex-col items-center gap-3 py-12">
          <span className="grid h-16 w-16 place-items-center rounded-3xl pastel-verde">
            <Check className="h-8 w-8" />
          </span>
          <p className="text-lg font-semibold">Cargado</p>
        </div>
      )}
    </Hoja>
  );
}
