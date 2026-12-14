"use client";
// Chat con Claude sobre tu agenda: preguntás («¿qué tengo hoy?») o le contás cosas y te propone qué
// cargar; nada se guarda hasta que tocás «Cargar». Se puede hablar con el micrófono.
import {
  ArrowRightLeft,
  ArrowUp,
  Bed,
  Briefcase,
  Building2,
  CalendarPlus,
  Check,
  ListTodo,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Trash2,
  User,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cargarDictado } from "@/app/acciones";
import type { Accion } from "@/lib/claude";
import { diaRelativo } from "@/lib/tiempo";
import { Chip, type Tono } from "./Chip";
import { Encabezado } from "./Encabezado";

interface Mensaje {
  rol: "yo" | "claude";
  texto: string;
  acciones?: (Accion & { usar: boolean })[];
  cargado?: boolean;
  cargando?: boolean;
  error?: boolean;
}

interface Reconocedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: { isFinal: boolean; 0: { transcript: string } }[] & {
          length: number;
        };
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}

function crearReconocedor(): Reconocedor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => Reconocedor;
    webkitSpeechRecognition?: new () => Reconocedor;
  };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

const ICONO = {
  evento: CalendarPlus,
  ocupado: Briefcase,
  descanso: Bed,
  pendiente: ListTodo,
  mover: ArrowRightLeft,
  borrar: Trash2,
};
const TONO: Record<Accion["tipo"], Tono> = {
  evento: "violeta",
  ocupado: "gris",
  descanso: "verde",
  pendiente: "ambar",
  mover: "azul",
  borrar: "rojo",
};
const REPITE: Record<Accion["repetir"], string> = {
  no: "",
  diario: "todos los días",
  semanal: "cada semana",
  lunes_a_viernes: "de lunes a viernes",
  mensual: "cada mes",
};

function cuando(a: Accion): string {
  if (a.tipo === "borrar") return "Se borra de tu agenda";
  if (a.tipo === "mover" && !a.dia && !a.desde) return "Cambio";
  if (a.tipo === "pendiente")
    return a.dia ? `para ${diaRelativo(a.dia)}` : "sin fecha";
  const dia = a.dia ? diaRelativo(a.dia) : "hoy";
  const horas =
    a.todo_el_dia || !a.desde
      ? "todo el día"
      : `${a.desde}${a.hasta ? `–${a.hasta}` : ""}`;
  return [dia, horas, REPITE[a.repetir]].filter(Boolean).join(" · ");
}

const SUGERENCIAS = [
  "¿Qué tengo hoy?",
  "¿Cuándo estoy libre esta semana?",
  "¿Qué me conviene hacer primero?",
  "Mañana a las 10 tengo facultad",
];
const GUARDADO = "agenda:chat";

export function Asistente() {
  const router = useRouter();
  const params = useSearchParams();
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [parcial, setParcial] = useState("");
  const [pensando, setPensando] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hayMic, setHayMic] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const rec = useRef<Reconocedor | null>(null);
  const dicho = useRef("");
  const fin = useRef<HTMLDivElement>(null);
  const listos = useRef(false);

  // La charla dura mientras la pestaña esté abierta.
  useEffect(() => {
    try {
      const g = sessionStorage.getItem(GUARDADO);
      if (g) setMensajes(JSON.parse(g));
    } catch {}
    listos.current = true;
  }, []);
  useEffect(() => {
    if (listos.current)
      sessionStorage.setItem(GUARDADO, JSON.stringify(mensajes.slice(-40)));
    fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes, pensando]);

  const enviar = useCallback(
    async (t: string) => {
      const limpio = t.trim();
      if (!limpio || pensando) return;
      const nuevos: Mensaje[] = [...mensajes, { rol: "yo", texto: limpio }];
      setMensajes(nuevos);
      setTexto("");
      setParcial("");
      setPensando(true);
      try {
        const r = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            mensajes: nuevos
              .filter((m) => !m.error)
              .map(({ rol, texto }) => ({ rol, texto })),
          }),
        });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "No pude contestarte.");
        setMensajes((m) => [
          ...m,
          {
            rol: "claude",
            texto: j.respuesta,
            acciones: (j.acciones as Accion[]).map((a) => ({
              ...a,
              usar: true,
            })),
          },
        ]);
      } catch (e) {
        setMensajes((m) => [
          ...m,
          { rol: "claude", texto: (e as Error).message, error: true },
        ]);
      } finally {
        setPensando(false);
      }
    },
    [mensajes, pensando],
  );

  const escuchar = useCallback(() => {
    const r = crearReconocedor();
    if (!r) {
      setHayMic(false);
      setAviso(
        "Este navegador no deja usar el micrófono acá: usá el dictado del teclado.",
      );
      return;
    }
    rec.current = r;
    dicho.current = "";
    r.lang = "es-AR";
    r.continuous = false;
    r.interimResults = true;
    r.onresult = (e) => {
      let final = "";
      let medio = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else medio += t;
      }
      if (final) dicho.current = `${dicho.current} ${final}`.trim();
      setParcial(`${dicho.current} ${medio}`.trim());
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setHayMic(false);
        setAviso(
          "Necesito permiso para el micrófono. También podés escribir o usar el dictado del teclado.",
        );
      }
      setEscuchando(false);
    };
    // Al terminar de hablar se manda solo.
    r.onend = () => {
      setEscuchando(false);
      const t = dicho.current;
      setParcial("");
      if (t) enviar(t);
    };
    try {
      r.start();
      setEscuchando(true);
      setAviso(null);
    } catch {
      setAviso("Tocá el micrófono para hablar.");
    }
  }, [enviar]);

  // Desde el botón del medio: arranca escuchando.
  const arranco = useRef(false);
  useEffect(() => {
    if (params.get("hablar") === "1" && !arranco.current) {
      arranco.current = true;
      router.replace("/asistente", { scroll: false });
      setTimeout(escuchar, 120);
    }
  }, [params, escuchar, router]);

  async function cargar(i: number) {
    const m = mensajes[i];
    const elegidas = (m.acciones ?? [])
      .filter((a) => a.usar)
      .map((a) => {
        const c: Partial<typeof a> = { ...a };
        delete c.usar;
        return c as Accion;
      });
    if (!elegidas.length) return;
    setMensajes((xs) =>
      xs.map((x, j) => (j === i ? { ...x, cargando: true } : x)),
    );
    const r = await cargarDictado(elegidas);
    setMensajes((xs) =>
      xs.map((x, j) => (j === i ? { ...x, cargando: false } : x)),
    );
    if (!r.ok)
      return setMensajes((xs) => [
        ...xs,
        { rol: "claude", texto: r.error, error: true },
      ]);
    setMensajes((xs) => [
      ...xs.map((x, j) =>
        j === i ? { ...x, cargado: r.data!.cargados > 0 } : x,
      ),
      ...(r.data!.errores.length
        ? [
            {
              rol: "claude" as const,
              texto: `No pude con todo:\n- ${r.data!.errores.join("\n- ")}`,
              error: true,
            },
          ]
        : []),
    ]);
    router.refresh();
  }

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col pb-40 lg:min-h-dvh">
      <Encabezado
        href="/asistente"
        titulo="Claude"
        bajada="Preguntale por tu agenda o contale qué tenés"
      >
        {mensajes.length > 0 && (
          <button
            className="boton-redondo"
            aria-label="Borrar la charla"
            onClick={() => setMensajes([])}
          >
            <Trash2 className="h-[18px] w-[18px]" />
          </button>
        )}
      </Encabezado>

      {mensajes.length === 0 && !pensando && (
        <div className="anim-entrar flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
          <Chip Icono={MessageCircle} tono="rosa" tamano="xl" />
          <p className="max-w-[30ch] text-suave">
            Tocá el micrófono y hablame, o elegí una de estas:
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {SUGERENCIAS.map((s) => (
              <button key={s} className="chip !h-10" onClick={() => enviar(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <ol className="space-y-3">
        {mensajes.map((m, i) =>
          m.rol === "yo" ? (
            <li key={i} className="anim-aparecer flex justify-end">
              <p
                className="max-w-[85%] whitespace-pre-wrap rounded-[22px] rounded-br-lg px-4 py-2.5 text-white"
                style={{ background: "var(--degradado)" }}
              >
                {m.texto}
              </p>
            </li>
          ) : (
            <li key={i} className="anim-aparecer max-w-[92%]">
              <div
                className={`whitespace-pre-wrap rounded-[22px] rounded-bl-lg border px-4 py-3 leading-relaxed ${m.error ? "border-transparent bg-peligro-suave text-peligro" : "border-linea bg-white shadow-[0_1px_2px_rgba(15,16,32,.04)]"}`}
              >
                {m.texto}
              </div>
              {m.acciones && m.acciones.length > 0 && (
                <div className="mt-2 space-y-2">
                  {m.acciones.map((a, k) => {
                    const Icono = ICONO[a.tipo];
                    const cambiarDestino = (destino: "personal" | "stoka") =>
                      setMensajes((xs) =>
                        xs.map((x, j) =>
                          j === i
                            ? {
                                ...x,
                                acciones: x.acciones!.map((y, n) =>
                                  n === k ? { ...y, destino } : y,
                                ),
                              }
                            : x,
                        ),
                      );
                    return (
                      <div key={k}>
                        <button
                          disabled={!!m.cargado}
                          onClick={() =>
                            setMensajes((xs) =>
                              xs.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      acciones: x.acciones!.map((y, n) =>
                                        n === k ? { ...y, usar: !y.usar } : y,
                                      ),
                                    }
                                  : x,
                              ),
                            )
                          }
                          className={`flex w-full items-center gap-3 rounded-[20px] border p-3 text-left transition ${a.usar ? "border-linea bg-white" : "border-transparent bg-hundido opacity-50"}`}
                        >
                          <Chip Icono={Icono} tono={TONO[a.tipo]} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              {a.titulo}
                            </span>
                            <span className="block truncate text-sm text-suave">
                              {a.tipo === "descanso"
                                ? "Descanso · "
                                : a.tipo === "ocupado"
                                  ? "Ocupado · "
                                  : a.tipo === "mover"
                                    ? "Pasa a "
                                    : ""}
                              {cuando(a)}
                              {a.lugar ? ` · ${a.lugar}` : ""}
                            </span>
                          </span>
                          {!m.cargado && (
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${a.usar ? "text-white" : "bg-linea"}`}
                              style={
                                a.usar
                                  ? { background: "var(--degradado)" }
                                  : undefined
                              }
                            >
                              {a.usar && <Check className="h-4 w-4" />}
                            </span>
                          )}
                        </button>
                        {a.tipo === "evento" && a.usar && !m.cargado && (
                          <div className="mt-1.5 flex gap-1.5 pl-1">
                            <span className="self-center text-xs text-suave">
                              Va a:
                            </span>
                            <button
                              className="chip !h-8 !text-[13px]"
                              data-activo={a.destino !== "stoka"}
                              onClick={() => cambiarDestino("personal")}
                            >
                              <User className="h-3.5 w-3.5" /> Tu agenda
                            </button>
                            <button
                              className="chip !h-8 !text-[13px]"
                              data-activo={a.destino === "stoka"}
                              onClick={() => cambiarDestino("stoka")}
                            >
                              <Building2 className="h-3.5 w-3.5" /> STOKA
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {m.cargado ? (
                    <p className="flex items-center gap-1.5 px-1 text-sm font-medium text-ok">
                      <Check className="h-4 w-4" /> Listo, ya está en tu agenda
                    </p>
                  ) : (
                    <button
                      className="boton boton-primario w-full"
                      onClick={() => cargar(i)}
                      disabled={!m.acciones.some((a) => a.usar) || !!m.cargando}
                    >
                      {m.cargando ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}{" "}
                      {m.acciones.every((a) => !a.usar || a.tipo === "borrar")
                        ? "Confirmar"
                        : `Confirmar ${m.acciones.filter((a) => a.usar).length}`}
                    </button>
                  )}
                </div>
              )}
            </li>
          ),
        )}
        {pensando && (
          <li className="flex items-center gap-2 px-1 text-sm text-suave">
            <Loader2 className="h-4 w-4 animate-spin text-acento" /> Pensando…
          </li>
        )}
      </ol>
      <div ref={fin} />

      {/* ── Para escribir o hablar ─────────────────────────────────── */}
      <div className="fixed inset-x-3 bottom-[calc(max(12px,env(safe-area-inset-bottom))+96px+var(--extra-abajo))] z-30 lg:bottom-6 lg:left-[292px] lg:right-10">
        <div className="mx-auto max-w-xl lg:max-w-3xl">
          {aviso && (
            <p className="mb-2 rounded-2xl bg-aviso-suave px-3 py-2 text-[13.5px] text-aviso">
              {aviso}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviar(texto);
            }}
            className="flex items-end gap-2 rounded-[24px] border border-linea bg-white p-1.5 shadow-[0_18px_40px_-20px_rgba(15,16,32,.45)]"
          >
            <textarea
              rows={1}
              value={escuchando ? parcial : texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviar(texto);
                }
              }}
              placeholder={escuchando ? "Te escucho…" : "Escribile a Claude…"}
              className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 outline-none placeholder:text-tenue"
            />
            {texto.trim() && !escuchando ? (
              <button
                type="submit"
                aria-label="Mandar"
                disabled={pensando}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-[18px] text-white disabled:opacity-50"
                style={{ background: "var(--degradado)" }}
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                aria-label={escuchando ? "Dejar de escuchar" : "Hablar"}
                disabled={!hayMic || pensando}
                onClick={() => (escuchando ? rec.current?.stop() : escuchar())}
                className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[18px] text-white disabled:opacity-50"
                style={{ background: "var(--degradado-central)" }}
              >
                {escuchando && (
                  <span
                    className="anim-latido absolute inset-0 rounded-[18px]"
                    style={{ background: "var(--degradado-central)" }}
                  />
                )}
                {hayMic ? (
                  <Mic className="relative h-5 w-5" />
                ) : (
                  <MicOff className="h-5 w-5" />
                )}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
