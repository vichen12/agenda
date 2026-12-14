"use client";
// La bandeja: tirás pendientes sueltos y Claude te los reparte en los huecos de la semana.
import { Check, Circle, CircleCheck, Clock, Flag, Loader2, Plus, Sparkles, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { aceptarPlan, borrarPendiente, guardarPendiente, marcarPendiente } from "@/app/acciones";
import { diaRelativo, fmtDiaCorto, hoy, lunesDe, sumarDias } from "@/lib/tiempo";
import type { Calendario, PendienteFila, Prioridad } from "@/lib/tipos";
import { Hoja } from "./Hoja";

const DURACIONES = [15, 30, 60, 90, 120];
const PRIORIDAD: Record<Prioridad, { label: string; color: string }> = {
  alta: { label: "Alta", color: "text-peligro" },
  media: { label: "Media", color: "text-acento" },
  baja: { label: "Baja", color: "text-tenue" },
};

interface Bloque {
  pendiente_id: string;
  dia: string;
  desde: string;
  hasta: string;
  motivo: string;
  usar: boolean;
}

function duracion(min: number) {
  return min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60}` : `${min / 60} h`;
}

export function Organizar({ pendientes, hechos, calendarios }: { pendientes: PendienteFila[]; hechos: PendienteFila[]; calendarios: Calendario[] }) {
  const router = useRouter();
  const propios = calendarios.filter((c) => c.tipo === "propio");
  const [titulo, setTitulo] = useState("");
  const [prioridad, setPrioridad] = useState<Prioridad>("media");
  const [vence, setVence] = useState<string>("");
  const [dur, setDur] = useState(30);
  const [area, setArea] = useState<string | null>(null);
  const [mas, setMas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<{ abierto: boolean; cargando: boolean; comentario: string; bloques: Bloque[]; error?: string; titulos: Map<string, string> }>({
    abierto: false,
    cargando: false,
    comentario: "",
    bloques: [],
    titulos: new Map(),
  });
  const [verHechos, setVerHechos] = useState(false);

  const h = hoy();
  const domingo = sumarDias(lunesDe(h), 6);
  const grupos = useMemo(() => {
    const bandeja = pendientes.filter((p) => p.estado === "bandeja");
    return [
      { titulo: "Vencidos", items: bandeja.filter((p) => p.vence && p.vence < h) },
      { titulo: "Esta semana", items: bandeja.filter((p) => p.vence && p.vence >= h && p.vence <= domingo) },
      { titulo: "Más adelante", items: bandeja.filter((p) => p.vence && p.vence > domingo) },
      { titulo: "Sin fecha", items: bandeja.filter((p) => !p.vence) },
      { titulo: "Ya agendados", items: pendientes.filter((p) => p.estado === "planeado") },
    ].filter((g) => g.items.length);
  }, [pendientes, h, domingo]);
  const enBandeja = pendientes.filter((p) => p.estado === "bandeja").length;

  async function agregar() {
    if (!titulo.trim()) return;
    setGuardando(true);
    setError(null);
    const r = await guardarPendiente({
      titulo,
      prioridad,
      vence: vence || null,
      duracion_min: dur,
      notas: null,
      calendario_id: area ?? propios[0]?.id ?? null,
    });
    setGuardando(false);
    if (!r.ok) return setError(r.error);
    setTitulo("");
    setVence("");
    setPrioridad("media");
    setDur(30);
    setMas(false);
    router.refresh();
  }

  async function marcar(id: string, estado: "hecho" | "bandeja") {
    await marcarPendiente(id, estado);
    router.refresh();
  }

  async function borrar(id: string) {
    if (!confirm("¿Borrar este pendiente?")) return;
    await borrarPendiente(id);
    router.refresh();
  }

  async function armar() {
    setPlan((p) => ({ ...p, abierto: true, cargando: true, error: undefined, bloques: [] }));
    try {
      const r = await fetch("/api/plan", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "No pude armar el plan.");
      setPlan({
        abierto: true,
        cargando: false,
        comentario: j.comentario,
        bloques: (j.bloques as Omit<Bloque, "usar">[]).map((b) => ({ ...b, usar: true })),
        titulos: new Map((j.pendientes as { id: string; titulo: string }[]).map((p) => [p.id, p.titulo])),
      });
    } catch (e) {
      setPlan((p) => ({ ...p, cargando: false, error: (e as Error).message }));
    }
  }

  async function aceptar() {
    const elegidos = plan.bloques.filter((b) => b.usar);
    setPlan((p) => ({ ...p, cargando: true }));
    const r = await aceptarPlan(elegidos.map(({ pendiente_id, dia, desde, hasta }) => ({ pendiente_id, dia, desde, hasta })));
    if (!r.ok) return setPlan((p) => ({ ...p, cargando: false, error: r.error }));
    setPlan((p) => ({ ...p, abierto: false, cargando: false }));
    router.refresh();
  }

  const porDia = useMemo(() => {
    const m = new Map<string, Bloque[]>();
    for (const b of plan.bloques) m.set(b.dia, [...(m.get(b.dia) ?? []), b]);
    return [...m].sort(([a], [b]) => a.localeCompare(b));
  }, [plan.bloques]);

  return (
    <div className="space-y-6">
      <section className="tarjeta p-3">
        <div className="flex gap-2">
          <input
            className="campo"
            placeholder="Algo que tenés que hacer…"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            onFocus={() => setMas(true)}
            onKeyDown={(e) => e.key === "Enter" && agregar()}
          />
          <button className="boton boton-primario shrink-0 px-4" onClick={agregar} disabled={guardando || !titulo.trim()} aria-label="Agregar">
            {guardando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
          </button>
        </div>
        {mas && (
          <div className="anim-aparecer mt-3 space-y-3 px-1">
            <div className="flex flex-wrap items-center gap-2">
              <Flag className="h-4 w-4 text-tenue" />
              {(["alta", "media", "baja"] as const).map((p) => (
                <button key={p} className="chip" data-activo={prioridad === p} onClick={() => setPrioridad(p)}>
                  {PRIORIDAD[p].label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Clock className="h-4 w-4 text-tenue" />
              {DURACIONES.map((d) => (
                <button key={d} className="chip" data-activo={dur === d} onClick={() => setDur(d)}>
                  {duracion(d)}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <label className="flex-1 text-xs text-suave">
                Para cuándo (opcional)
                <input type="date" className="campo mt-1" value={vence} onChange={(e) => setVence(e.target.value)} />
              </label>
              {propios.length > 1 && (
                <label className="flex-1 text-xs text-suave">
                  De qué
                  <select className="campo mt-1" value={area ?? ""} onChange={(e) => setArea(e.target.value || null)}>
                    {propios.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        )}
        {error && <p className="mt-2 px-1 text-sm text-peligro">{error}</p>}
      </section>

      {enBandeja > 0 && (
        <button onClick={armar} className="flex w-full items-center gap-4 rounded-[var(--radius-tarjeta)] bg-tinta p-4 text-left text-papel transition active:scale-[0.99]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-acento text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <span>
            <span className="block font-semibold">Armar mi semana</span>
            <span className="block text-sm opacity-70">Claude reparte tus {enBandeja} pendientes en tus huecos libres, sin tocar tu descanso.</span>
          </span>
        </button>
      )}

      {grupos.length === 0 && (
        <div className="tarjeta flex flex-col items-center gap-2 px-6 py-10 text-center">
          <CircleCheck className="h-8 w-8 text-ok" />
          <p className="font-medium">Bandeja vacía</p>
          <p className="text-sm text-suave">Anotá lo que tengas en la cabeza, o dictalo con el micrófono.</p>
        </div>
      )}

      {grupos.map((g) => (
        <section key={g.titulo}>
          <h2 className={`mb-2 text-sm font-semibold uppercase tracking-wide ${g.titulo === "Vencidos" ? "text-peligro" : "text-tenue"}`}>{g.titulo}</h2>
          <ul className="tarjeta divide-y divide-linea">
            {g.items.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => marcar(p.id, "hecho")} aria-label="Tachar" className="text-tenue transition hover:text-ok">
                  <Circle className="h-5 w-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{p.titulo}</div>
                  <div className="flex gap-2 text-xs text-suave">
                    {p.prioridad !== "media" && <span className={PRIORIDAD[p.prioridad].color}>{PRIORIDAD[p.prioridad].label}</span>}
                    {p.vence && <span>{diaRelativo(p.vence)}</span>}
                    <span>{duracion(p.duracion_min)}</span>
                  </div>
                </div>
                <button onClick={() => borrar(p.id)} aria-label="Borrar" className="p-1 text-tenue hover:text-peligro">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {hechos.length > 0 && (
        <section>
          <button onClick={() => setVerHechos((v) => !v)} className="mb-2 text-sm font-semibold uppercase tracking-wide text-tenue">
            Hechos esta semana ({hechos.length}) {verHechos ? "▾" : "▸"}
          </button>
          {verHechos && (
            <ul className="tarjeta divide-y divide-linea">
              {hechos.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-suave">
                  <CircleCheck className="h-5 w-5 text-ok" />
                  <span className="flex-1 truncate line-through">{p.titulo}</span>
                  <button onClick={() => marcar(p.id, "bandeja")} aria-label="Reabrir" className="p-1">
                    <Undo2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Hoja abierta={plan.abierto} onCerrar={() => setPlan((p) => ({ ...p, abierto: false }))} titulo="Tu semana">
        {plan.cargando && !plan.bloques.length ? (
          <div className="flex flex-col items-center gap-3 py-12 text-suave">
            <Loader2 className="h-7 w-7 animate-spin text-acento" />
            Buscando tus huecos libres…
          </div>
        ) : (
          <div className="space-y-4">
            {plan.comentario && <p className="rounded-2xl bg-acento-suave px-4 py-3 leading-relaxed">{plan.comentario}</p>}
            {porDia.map(([dia, bloques]) => (
              <div key={dia}>
                <h3 className="mb-1.5 text-sm font-semibold text-suave first-letter:uppercase">{fmtDiaCorto(dia)}</h3>
                <ul className="space-y-2">
                  {bloques.map((b) => (
                    <li key={b.pendiente_id + b.desde}>
                      <button
                        onClick={() => setPlan((p) => ({ ...p, bloques: p.bloques.map((x) => (x === b ? { ...x, usar: !x.usar } : x)) }))}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${b.usar ? "border-linea" : "border-transparent bg-hundido opacity-50"}`}
                      >
                        <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">
                          {b.desde}–{b.hasta}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{plan.titulos.get(b.pendiente_id)}</span>
                          <span className="block truncate text-xs text-suave">{b.motivo}</span>
                        </span>
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${b.usar ? "bg-acento text-white" : "bg-linea"}`}>
                          {b.usar && <Check className="h-4 w-4" />}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {plan.error && <p className="text-sm text-peligro">{plan.error}</p>}
            {plan.bloques.length > 0 && (
              <button className="boton boton-primario w-full" onClick={aceptar} disabled={plan.cargando || !plan.bloques.some((b) => b.usar)}>
                {plan.cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Agendar {plan.bloques.filter((b) => b.usar).length}
              </button>
            )}
          </div>
        )}
      </Hoja>
    </div>
  );
}
