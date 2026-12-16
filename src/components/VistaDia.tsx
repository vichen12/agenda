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
  /** Los 6 días después de este, para «Tu semana». */
  semana: { dia: string; items: ItemAgenda[] }[];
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
  // Arriba de Hoy, el resumen de la semana que viene (o el de hoy, si lo elegís).
  const [resumenSemana, setResumenSemana] = useState(true);
  useEffect(() => {
    if (localStorage.getItem("agenda:resumen") === "hoy") setResumenSemana(false);
  }, []);
  const elegirResumen = (semana: boolean) => {
    setResumenSemana(semana);
    localStorage.setItem("agenda:resumen", semana ? "semana" : "hoy");
  };
  const [verHoyIgual, setVerHoyIgual] = useState(false);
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
  // Hoy ya no queda nada por hacer: se muestra mañana para que te organices.
  const restantes = cosas.filter((i) => i.todoElDia || (ahora ? new Date(i.fin) > ahora : true));
  const diaTerminado = p.esHoy && !!ahora && restantes.length === 0;
  const mananaCosas = p.manana.filter((i) => i.tipo !== "descanso");
  const primeraManana = mananaCosas.find((i) => !i.todoElDia);
  const mostrarManana = diaTerminado && !verHoyIgual;
  const frase = diaTerminado
    ? `${cosas.length ? "Por hoy ya está todo." : "Hoy no tenés nada más."} Mañana ${
        mananaCosas.length
          ? `tenés ${mananaCosas.length} ${mananaCosas.length === 1 ? "cosa" : "cosas"}${primeraManana ? `, la primera a las ${fmtHora(new Date(primeraManana.inicio))}` : ""}.`
          : "lo tenés libre."
      }`
    : cosas.length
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
        {p.esHoy && (
          <div className="mb-2 flex items-center justify-between">
            <span className="rotulo !mb-0">{resumenSemana ? "Tu semana, de un vistazo" : "Tu día, de un vistazo"}</span>
            <div className="flex rounded-full border border-linea bg-white p-0.5 text-[12.5px] font-medium" role="group" aria-label="Qué resumen ver">
              {[
                { v: true, t: "Semana" },
                { v: false, t: "Hoy" },
              ].map((o) => (
                <button
                  key={o.t}
                  type="button"
                  aria-pressed={resumenSemana === o.v}
                  onClick={() => elegirResumen(o.v)}
                  className={`rounded-full px-3 py-1 transition ${resumenSemana === o.v ? "bg-tinta text-white" : "text-suave"}`}
                >
                  {o.t}
                </button>
              ))}
            </div>
          </div>
        )}
        {p.esHoy && resumenSemana ? (
          <ResumenTarjeta
            alcance="proximos"
            dia={p.dia}
            firmaLocal={huella([...p.items, ...p.semana.flatMap((d) => d.items)].map((i) => i.clave + i.inicio + i.titulo))}
          />
        ) : (
          <ResumenTarjeta alcance="dia" dia={p.dia} firmaLocal={huella([...p.items.map((i) => i.clave + i.inicio + i.titulo), ...p.pendientes.map((x) => x.id)])} />
        )}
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
          <h2 className="rotulo">{mostrarManana ? `Mañana, ${fmtDiaLargo(sumarDias(p.dia, 1)).split(" ").slice(0, 2).join(" ")}` : p.esHoy ? "Tu día" : "Ese día"}</h2>
          {(mostrarManana ? p.manana.length > 0 : visibles.length > 0) && (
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
        {diaTerminado && (
          <button
            type="button"
            onClick={() => setVerHoyIgual((v) => !v)}
            className="mb-2.5 flex w-full items-center justify-between rounded-2xl bg-ok-suave px-3.5 py-2.5 text-left text-[13.5px] font-medium text-ok"
          >
            <span>{mostrarManana ? "Por hoy no te queda nada: te muestro mañana." : "Estás viendo lo de hoy."}</span>
            <span className="shrink-0 underline underline-offset-2">{mostrarManana ? "Ver hoy" : "Ver mañana"}</span>
          </button>
        )}
        {mostrarManana ? (
          p.manana.length === 0 ? (
            <p className="tarjeta !rounded-[24px] px-4 py-5 text-suave">Mañana no tenés nada cargado. Contale a Claude qué tenés y lo ordeno.</p>
          ) : porHora ? (
            <DiaPorHora items={p.manana} dia={sumarDias(p.dia, 1)} onTocar={(x) => setEditor({ abierto: true, item: x })} />
          ) : (
            <div className="space-y-2.5">
              {p.manana.map((it) => (
                <Item key={it.clave} it={it} onTocar={(x) => setEditor({ abierto: true, item: x })} />
              ))}
            </div>
          )
        ) : visibles.length === 0 ? (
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
        {hayRutinaOculta && !mostrarManana && (
          <button onClick={() => setMostrarRutina((v) => !v)} className="mt-2 w-full py-2 text-center text-sm font-medium text-suave hover:text-tinta">
            {mostrarRutina ? "Ocultar horas de dormir" : "Mostrar horas de dormir"}
          </button>
        )}
      </section>

      {/* ── Lo que tenés cada día de la semana que viene ─────────────── */}
      <section {...entra(0.22)} className="anim-entrar mt-8">
        <h2 className="rotulo">{p.esHoy ? "Tu semana" : "Los días que siguen"}</h2>
        <div className="tarjeta divide-y divide-linea overflow-hidden !rounded-[24px]">
          {p.semana.map(({ dia, items }) => {
            const rel = diaRelativo(dia);
            const nombre = rel === "mañana" ? "Mañana" : fmtDiaLargo(dia).split(" ").slice(0, 2).join(" ");
            const cosasDia = items.filter((i) => i.tipo !== "descanso");
            return (
              <Link key={dia} href={`/?dia=${dia}`} className="block px-4 py-3.5 active:bg-hundido">
                <div className="flex items-center justify-between">
                  <span className="font-semibold first-letter:uppercase">{nombre}</span>
                  <span className="flex items-center gap-1 text-[12.5px] text-tenue">
                    {cosasDia.length ? `${cosasDia.length} ${cosasDia.length === 1 ? "cosa" : "cosas"}` : "Libre"}
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
                {cosasDia.length > 0 && (
                  <ul className="mt-1.5 space-y-1">
                    {cosasDia.slice(0, 4).map((it) => (
                      <li key={it.clave} className="flex items-center gap-2.5 text-[14px]">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: it.calendario.color }} />
                        <span className="w-11 shrink-0 tabular-nums text-suave">{it.todoElDia ? "Día" : fmtHora(new Date(it.inicio))}</span>
                        <span className="truncate">{it.titulo}</span>
                      </li>
                    ))}
                    {cosasDia.length > 4 && <li className="pl-[4.4rem] text-[12.5px] text-tenue">y {cosasDia.length - 4} más</li>}
                  </ul>
                )}
              </Link>
            );
          })}
        </div>
      </section>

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
