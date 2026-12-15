"use client";
import { AlertTriangle, CalendarCheck2, ChevronLeft, ChevronRight, Circle, Clock, ListTodo, MessageCircle, Mic, Plus, Sparkles, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { marcarPendiente } from "@/app/acciones";
import { diaRelativo, fmtDiaLargo, fmtHora, hoy, lunesDe, sumarDias } from "@/lib/tiempo";
import type { Calendario, Hueco, ItemAgenda, PendienteFila } from "@/lib/tipos";
import { HABLAR } from "./secciones";
import { Chip, type Tono } from "./Chip";
import { EditorEvento } from "./EditorEvento";
import { DiaPorHora } from "./DiaPorHora";
import { Item } from "./Item";
import { ResumenTarjeta } from "./ResumenTarjeta";
import { huella } from "@/lib/huella";

const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];

function useAhora() {
  const [ahora, setAhora] = useState<Date | undefined>(undefined);
  useEffect(() => {
    setAhora(new Date());
    const t = setInterval(() => setAhora(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  return ahora;
}

function horas(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

const entra = (s: number) => ({ className: "anim-entrar", style: { "--d": `${s}s` } as React.CSSProperties });

export function VistaDia(p: {
  dia: string;
  esHoy: boolean;
  saludo: string;
  items: ItemAgenda[];
  manana: ItemAgenda[];
  pendientes: PendienteFila[];
  huecos: Hueco[];
  calendarios: Calendario[];
  avisos: string[];
}) {
  const router = useRouter();
  const ahora = useAhora();
  const [editor, setEditor] = useState<{ abierto: boolean; item: ItemAgenda | null }>({ abierto: false, item: null });
  const [mostrarRutina, setMostrarRutina] = useState(false);
  // Ver el día por hora (cuadritos) o como lista; se acuerda de lo último que elegiste.
  const [porHora, setPorHora] = useState(true);
  useEffect(() => {
    if (localStorage.getItem("agenda:vista-dia") === "lista") setPorHora(false);
  }, []);
  const elegirVista = (h: boolean) => {
    setPorHora(h);
    localStorage.setItem("agenda:vista-dia", h ? "horas" : "lista");
  };

  const visibles = p.items.filter((i) => mostrarRutina || i.origen !== "rutina" || i.subtipo !== "descanso");
  const cosas = p.items.filter((i) => i.origen !== "rutina" && i.tipo !== "descanso");
  const hayRutinaOculta = p.items.some((i) => i.origen === "rutina" && i.subtipo === "descanso");
  const libre = p.huecos[0];
  const libreMin = p.huecos.reduce((s, h) => s + h.minutos, 0);
  const relativo = diaRelativo(p.dia);
  const titulo = p.esHoy ? `${p.saludo}.` : relativo === "mañana" || relativo === "ayer" ? relativo : fmtDiaLargo(p.dia).split(" ").slice(0, 2).join(" ");
  const cuando = p.esHoy ? "hoy" : relativo === "mañana" || relativo === "ayer" ? relativo : "ese día";
  const frase = cosas.length
    ? `${p.esHoy || relativo === "mañana" ? "Tenés" : relativo === "ayer" ? "Tuviste" : "Tenés"} ${cosas.length} ${cosas.length === 1 ? "cosa" : "cosas"} ${cuando}${libre ? ` y quedás libre desde las ${fmtHora(new Date(libre.inicio))}.` : "."}`
    : `No tenés nada cargado ${cuando}. Contame qué tenés y lo ordeno.`;

  const kpis: { titulo: string; valor: string; detalle: string; Icono: typeof Sun; tono: Tono }[] = [
    { titulo: "Cosas", valor: String(cosas.length), detalle: cosas.length === 1 ? "en la agenda" : "en la agenda", Icono: CalendarCheck2, tono: "violeta" },
    { titulo: "Libre", valor: libreMin ? horas(libreMin) : "—", detalle: libre ? `desde ${fmtHora(new Date(libre.inicio))}` : "sin huecos", Icono: Clock, tono: "verde" },
    { titulo: "Vencen", valor: String(p.pendientes.length), detalle: p.pendientes.length === 1 ? "pendiente" : "pendientes", Icono: ListTodo, tono: "ambar" },
  ];

  // Deslizar de costado cambia de día (cómodo con una mano).
  const [toque, setToque] = useState<{ x: number; y: number } | null>(null);
  function alTocar(e: React.TouchEvent) {
    if (editor.abierto || (e.target as HTMLElement).closest("[role=dialog]")) return setToque(null);
    setToque({ x: e.touches[0].clientX, y: e.touches[0].clientY });
  }
  function alSoltar(e: React.TouchEvent) {
    if (!toque) return;
    const dx = e.changedTouches[0].clientX - toque.x;
    const dy = e.changedTouches[0].clientY - toque.y;
    setToque(null);
    if (Math.abs(dx) > 80 && Math.abs(dy) < 50) router.push(`/?dia=${sumarDias(p.dia, dx < 0 ? 1 : -1)}`);
  }
  const lunes = lunesDe(p.dia);
  const hoyDia = hoy();

  async function tachar(id: string) {
    await marcarPendiente(id, "hecho");
    router.refresh();
  }

  return (
    <div className="pt-4 lg:pt-9" onTouchStart={alTocar} onTouchEnd={alSoltar}>
      {/* ── Saludo ───────────────────────────────────────────────────── */}
      <section {...entra(0)} className="anim-entrar tarjeta tarjeta-luz p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-linea bg-white/80 px-3 py-1 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-acento" />
            <span className="truncate first-letter:uppercase">{fmtDiaLargo(p.dia)}</span>
          </span>
          <div className="flex shrink-0 gap-2">
            <Link href={`/?dia=${sumarDias(p.dia, -1)}`} className="boton-redondo !h-9 !w-9 !rounded-xl" aria-label="Día anterior">
              <ChevronLeft className="h-[18px] w-[18px]" />
            </Link>
            <Link href={`/?dia=${sumarDias(p.dia, 1)}`} className="boton-redondo !h-9 !w-9 !rounded-xl" aria-label="Día siguiente">
              <ChevronRight className="h-[18px] w-[18px]" />
            </Link>
          </div>
        </div>
        <h1 className="mt-5 text-[2.1rem] sm:mt-7 sm:text-[2.3rem] font-semibold leading-[1.05] tracking-[-0.03em] first-letter:uppercase sm:text-[2.8rem]">{titulo}</h1>
        <p className="mt-2 max-w-[44ch] text-[15.5px] text-suave">{frase}</p>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-6 sm:flex sm:flex-wrap sm:gap-2.5">
          <Link href={HABLAR} className="boton boton-primario !h-12 !px-3 sm:!px-5">
            <Mic className="h-[18px] w-[18px]" /> Hablar
          </Link>
          <button className="boton !h-12 !px-3 sm:!px-5" onClick={() => setEditor({ abierto: true, item: null })}>
            <Plus className="h-[18px] w-[18px]" /> Agregar
          </button>
        </div>
      </section>

      {/* ── La semana en una tira: tocás un día y vas ─────────────────── */}
      <nav aria-label="Días de la semana" className="anim-entrar tarjeta mt-3 grid grid-cols-7 gap-1 !rounded-[24px] p-1.5" style={{ "--d": "0.04s" } as React.CSSProperties}>
        {LETRAS.map((l, i) => {
          const d = sumarDias(lunes, i);
          const elegido = d === p.dia;
          const esHoy = d === hoyDia;
          return (
            <Link
              key={d}
              href={`/?dia=${d}`}
              aria-current={elegido ? "date" : undefined}
              className={`flex h-[58px] flex-col items-center justify-center rounded-[18px] transition-colors ${
                elegido ? "text-white shadow-[0_10px_22px_-12px_rgba(91,91,246,.95)]" : esHoy ? "bg-acento-suave text-acento-hondo" : "text-suave active:bg-hundido"
              }`}
              style={elegido ? { background: "var(--degradado-central)" } : undefined}
            >
              <span className={`text-[11px] font-semibold ${elegido ? "text-white/80" : ""}`}>{l}</span>
              <span className={`text-[17px] font-semibold leading-tight tabular-nums ${elegido ? "" : "text-tinta"}`}>{Number(d.slice(8))}</span>
            </Link>
          );
        })}
      </nav>
      {!p.esHoy && (
        <Link href="/" className="mt-2 flex h-11 items-center justify-center gap-2 text-sm font-medium text-acento-hondo">
          <Sun className="h-4 w-4" /> Volver a hoy
        </Link>
      )}
      <div className="mt-3">
        <ResumenTarjeta alcance="dia" dia={p.dia} firmaLocal={huella([...p.items.map((i) => i.clave + i.inicio + i.titulo), ...p.pendientes.map((x) => x.id)])} />
      </div>

      {/* ── Tres números ─────────────────────────────────────────────── */}
      <ul className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {kpis.map((k, i) => (
          <li key={k.titulo} {...entra(0.06 + i * 0.04)} className="anim-entrar tarjeta !rounded-[24px] p-3.5 sm:p-5">
            <Chip Icono={k.Icono} tono={k.tono} tamano="sm" />
            <p className="mt-3 text-[12.5px] font-medium text-suave">{k.titulo}</p>
            <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] sm:text-[26px]">{k.valor}</p>
            <p className="truncate text-[11.5px] text-tenue">{k.detalle}</p>
          </li>
        ))}
      </ul>

      {p.avisos.map((a) => (
        <p key={a} className="aviso aviso-alerta mt-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {a}
        </p>
      ))}

      {p.pendientes.length > 0 && (
        <section {...entra(0.14)} className="anim-entrar mt-8">
          <h2 className="rotulo">Vence {p.esHoy ? "hoy" : "este día"}</h2>
          <ul className="tarjeta divide-y divide-linea overflow-hidden !rounded-[24px]">
            {p.pendientes.map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-4 py-3.5">
                <button onClick={() => tachar(x.id)} aria-label="Tachar" className="text-linea-fuerte transition-colors hover:text-ok">
                  <Circle className="h-[22px] w-[22px]" />
                </button>
                <span className="flex-1 font-medium">{x.titulo}</span>
                {x.vence && x.vence < hoy() && <span className="insignia insignia-peligro insignia-punto">Vencido</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── El día ───────────────────────────────────────────────────── */}
      <section {...entra(0.18)} className="anim-entrar mt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="rotulo">{p.esHoy ? "Tu día" : "Ese día"}</h2>
          {visibles.length > 0 && (
            <div className="mb-2.5 flex rounded-full border border-linea bg-white p-0.5 text-[12.5px] font-medium" role="group" aria-label="Cómo ver el día">
              {[
                { h: true, t: "Por hora" },
                { h: false, t: "Lista" },
              ].map((o) => (
                <button
                  key={o.t}
                  type="button"
                  aria-pressed={porHora === o.h}
                  onClick={() => elegirVista(o.h)}
                  className={`rounded-full px-3 py-1 transition ${porHora === o.h ? "bg-tinta text-white" : "text-suave"}`}
                >
                  {o.t}
                </button>
              ))}
            </div>
          )}
        </div>
        {visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[28px] border-2 border-dashed border-linea bg-hundido/60 px-6 py-12 text-center">
            <Chip Icono={Sun} tono="ambar" tamano="lg" className="!h-16 !w-16 !rounded-3xl [&>svg]:!h-8 [&>svg]:!w-8" />
            <p className="text-lg font-semibold">Nada por ahora</p>
            <p className="max-w-[34ch] text-sm text-suave">Tocá el micrófono y contame qué tenés: lo ordeno solo.</p>
            <Link href={HABLAR} className="boton boton-suave mt-1">
              <MessageCircle className="h-4 w-4" /> Contarle a Claude
            </Link>
          </div>
        ) : porHora ? (
          <DiaPorHora items={visibles} dia={p.dia} ahora={p.esHoy ? ahora : undefined} onTocar={(x) => setEditor({ abierto: true, item: x })} />
        ) : (
          <div className="space-y-2.5">
            {visibles.map((it) => (
              <Item key={it.clave} it={it} ahora={p.esHoy ? ahora : undefined} onTocar={(x) => setEditor({ abierto: true, item: x })} />
            ))}
          </div>
        )}
        {hayRutinaOculta && (
          <button onClick={() => setMostrarRutina((v) => !v)} className="mt-2 w-full py-2 text-center text-sm font-medium text-suave hover:text-tinta">
            {mostrarRutina ? "Ocultar horas de dormir" : "Mostrar horas de dormir"}
          </button>
        )}
      </section>

      {p.esHoy && (
        <section {...entra(0.22)} className="anim-entrar mt-8">
          <h2 className="rotulo">Mañana</h2>
          <div className="tarjeta overflow-hidden !rounded-[24px]">
            {p.manana.length === 0 ? (
              <p className="px-4 py-4 text-suave">Nada por ahora.</p>
            ) : (
              <ul className="divide-y divide-linea">
                {p.manana.slice(0, 5).map((it) => (
                  <li key={it.clave} className="flex items-center gap-3 px-4 py-3.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: it.calendario.color }} />
                    <span className="w-12 shrink-0 text-sm font-semibold tabular-nums">{it.todoElDia ? "Día" : fmtHora(new Date(it.inicio))}</span>
                    <span className="truncate font-medium">{it.titulo}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/?dia=${sumarDias(p.dia, 1)}`} className="flex items-center justify-between border-t border-linea px-4 py-3 text-sm font-medium text-acento-hondo hover:bg-hundido">
              {p.manana.length > 5 ? `Ver las ${p.manana.length} cosas` : "Ver mañana"}
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      <EditorEvento
        abierto={editor.abierto}
        item={editor.item}
        dia={p.dia}
        calendarios={p.calendarios}
        onCerrar={() => setEditor({ abierto: false, item: null })}
      />
    </div>
  );
}
