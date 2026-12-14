"use client";
// La bandeja: tirás pendientes sueltos y Claude te los reparte en los huecos de la semana.
import { Check, ChevronDown, Circle, CircleCheck, Clock, Flag, ListChecks, Loader2, Plus, Sparkles, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { aceptarPlan, borrarPendiente, guardarPendiente, marcarPendiente } from "@/app/acciones";
import { diaRelativo, fmtDiaCorto, hoy, lunesDe, sumarDias } from "@/lib/tiempo";
import type { Calendario, PendienteFila, Prioridad } from "@/lib/tipos";
import { Chip } from "./Chip";
import { Hoja } from "./Hoja";

const DURACIONES = [15, 30, 60, 90, 120];
const PRIORIDAD: Record<Prioridad, { label: string; color: string }> = {
  alta: { label: "Alta", color: "insignia-peligro" },
  media: { label: "Media", color: "insignia-primario" },
  baja: { label: "Baja", color: "" },
};

interface Bloque {
  pendiente_id: string;
  dia: string;
  desde: string;
  hasta: string;
  motivo: string;
  usar: boolean;
}

function cuandoCorto(dia: string) {
  const r = diaRelativo(dia);
  const t = r === "hoy" || r === "mañana" || r === "ayer" ? r : fmtDiaCorto(dia);
  return t.charAt(0).toUpperCase() + t.slice(1);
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
    <div className="space-y-7">
      <section className="anim-entrar tarjeta p-4 sm:p-5">
        <div className="flex gap-2">
          <input
            className="campo"
            placeholder="Algo que tenés que hacer…"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            onFocus={() => setMas(true)}
            onKeyDown={(e) => e.key === "Enter" && agregar()}
          />
          <button className="boton boton-primario shrink-0 !w-[46px] !px-0 !h-[46px]" onClick={agregar} disabled={guardando || !titulo.trim()} aria-label="Agregar">
            {guardando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
          </button>
        </div>
        {mas && (
          <div className="anim-aparecer mt-4 space-y-3.5 px-0.5">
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
              <label className="flex-1 text-[13px] font-medium text-tinta">
                Para cuándo <span className="font-normal text-suave">(opcional)</span>
                <input type="date" className="campo mt-2" value={vence} onChange={(e) => setVence(e.target.value)} />
              </label>
              {propios.length > 1 && (
                <label className="flex-1 text-[13px] font-medium text-tinta">
                  De qué
                  <select className="campo mt-2" value={area ?? ""} onChange={(e) => setArea(e.target.value || null)}>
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
        <button
          onClick={armar}
          className="anim-entrar flex w-full items-center gap-4 rounded-[28px] p-5 text-left text-white shadow-[0_24px_50px_-24px_rgba(91,91,246,.9),inset_0_1px_0_rgba(255,255,255,.25)] transition-transform duration-200 active:scale-[0.99]"
          style={{ background: "var(--degradado-central)", "--d": "0.05s" } as React.CSSProperties}
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/20 ring-1 ring-inset ring-white/25">
            <Sparkles className="h-6 w-6" />
          </span>
          <span className="min-w-0">
            <span className="block text-[17px] font-semibold tracking-[-0.01em]">Armar mi semana</span>
            <span className="mt-0.5 block text-sm text-white/80">Claude reparte tus {enBandeja} pendientes en los huecos libres, sin tocar tu descanso.</span>
          </span>
        </button>
      )}

      {grupos.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border-2 border-dashed border-linea bg-hundido/60 px-6 py-12 text-center">
          <Chip Icono={ListChecks} tono="verde" tamano="lg" className="!h-16 !w-16 !rounded-3xl [&>svg]:!h-8 [&>svg]:!w-8" />
          <p className="text-lg font-semibold">Bandeja vacía</p>
          <p className="max-w-[36ch] text-sm text-suave">Anotá lo que tengas en la cabeza, o dictalo con el micrófono.</p>
        </div>
      )}

      {grupos.map((g) => (
        <section key={g.titulo}>
          <h2 className={`rotulo flex items-center gap-2 ${g.titulo === "Vencidos" ? "!text-peligro" : ""}`}>
            {g.titulo} <span className="insignia !px-2 !py-0 !text-[11px] !tracking-normal">{g.items.length}</span>
          </h2>
          <ul className="tarjeta divide-y divide-linea overflow-hidden !rounded-[24px]">
            {g.items.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3.5">
                <button onClick={() => marcar(p.id, "hecho")} aria-label="Tachar" className="text-linea-fuerte transition-colors hover:text-ok">
                  <Circle className="h-[22px] w-[22px]" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{p.titulo}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {p.prioridad !== "media" && <span className={`insignia insignia-punto !py-0.5 !text-[11.5px] ${PRIORIDAD[p.prioridad].color}`}>{PRIORIDAD[p.prioridad].label}</span>}
                    {p.vence && <span className={`insignia !py-0.5 !text-[11.5px] ${p.vence < h ? "insignia-peligro" : ""}`}>{cuandoCorto(p.vence)}</span>}
                    <span className="insignia !py-0.5 !text-[11.5px]">
                      <Clock className="h-3 w-3" /> {duracion(p.duracion_min)}
                    </span>
                  </div>
                </div>
                <button onClick={() => borrar(p.id)} aria-label="Borrar" className="grid h-9 w-9 place-items-center rounded-xl text-tenue transition-colors hover:bg-peligro-suave hover:text-peligro">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {hechos.length > 0 && (
        <section>
          <button onClick={() => setVerHechos((v) => !v)} className="rotulo flex items-center gap-2">
            Hechos esta semana <span className="insignia insignia-ok !px-2 !py-0 !text-[11px] !tracking-normal">{hechos.length}</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${verHechos ? "" : "-rotate-90"}`} />
          </button>
          {verHechos && (
            <ul className="tarjeta anim-aparecer divide-y divide-linea overflow-hidden !rounded-[24px]">
              {hechos.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3.5 text-suave">
                  <CircleCheck className="h-[22px] w-[22px] text-ok" />
                  <span className="flex-1 truncate line-through">{p.titulo}</span>
                  <button onClick={() => marcar(p.id, "bandeja")} aria-label="Reabrir" className="grid h-9 w-9 place-items-center rounded-xl hover:bg-hundido hover:text-tinta">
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
            <span className="grid h-14 w-14 place-items-center rounded-[20px] pastel-violeta">
              <Loader2 className="h-7 w-7 animate-spin" />
            </span>
            Buscando tus huecos libres…
          </div>
        ) : (
          <div className="space-y-4">
            {plan.comentario && <p className="rounded-[20px] border border-[#d9dbfc] bg-acento-suave px-4 py-3.5 leading-relaxed text-tinta">{plan.comentario}</p>}
            {porDia.map(([dia, bloques]) => (
              <div key={dia}>
                <h3 className="rotulo !mb-2 first-letter:uppercase">{fmtDiaCorto(dia)}</h3>
                <ul className="space-y-2">
                  {bloques.map((b) => (
                    <li key={b.pendiente_id + b.desde}>
                      <button
                        onClick={() => setPlan((p) => ({ ...p, bloques: p.bloques.map((x) => (x === b ? { ...x, usar: !x.usar } : x)) }))}
                        className={`flex w-full items-center gap-3 rounded-[20px] border p-3.5 text-left transition ${b.usar ? "border-linea bg-white shadow-[0_1px_2px_rgba(15,16,32,.04)]" : "border-transparent bg-hundido opacity-50"}`}
                      >
                        <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">
                          {b.desde}–{b.hasta}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{plan.titulos.get(b.pendiente_id)}</span>
                          <span className="block truncate text-xs text-suave">{b.motivo}</span>
                        </span>
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${b.usar ? "text-white" : "bg-linea"}`} style={b.usar ? { background: "var(--degradado)" } : undefined}>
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
