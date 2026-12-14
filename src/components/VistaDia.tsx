"use client";
import { AlertTriangle, ChevronLeft, ChevronRight, Circle, CircleCheck, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { marcarPendiente } from "@/app/acciones";
import { diaRelativo, fmtDiaLargo, fmtHora, hoy, sumarDias } from "@/lib/tiempo";
import type { Calendario, Hueco, ItemAgenda, PendienteFila } from "@/lib/tipos";
import { EditorEvento } from "./EditorEvento";
import { Encabezado } from "./Encabezado";
import { Item } from "./Item";

function useAhora() {
  const [ahora, setAhora] = useState<Date | undefined>(undefined);
  useEffect(() => {
    setAhora(new Date());
    const t = setInterval(() => setAhora(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  return ahora;
}

export function VistaDia(p: {
  dia: string;
  esHoy: boolean;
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

  const visibles = p.items.filter((i) => mostrarRutina || i.origen !== "rutina" || i.subtipo !== "descanso");
  const cosas = p.items.filter((i) => i.origen !== "rutina" && i.tipo !== "descanso");
  const hayRutinaOculta = p.items.some((i) => i.origen === "rutina" && i.subtipo === "descanso");
  const libre = p.huecos[0];
  const resumen = cosas.length
    ? `${cosas.length} ${cosas.length === 1 ? "cosa" : "cosas"}${libre ? ` · libre desde las ${fmtHora(new Date(libre.inicio))}` : ""}`
    : "Día libre";

  async function tachar(id: string) {
    await marcarPendiente(id, "hecho");
    router.refresh();
  }

  return (
    <>
      <Encabezado arriba={p.esHoy ? "Hoy" : diaRelativo(p.dia)} titulo={fmtDiaLargo(p.dia)}>
        <Link href={`/?dia=${sumarDias(p.dia, -1)}`} className="rounded-full bg-hundido p-2.5 text-suave" aria-label="Día anterior">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <Link href={`/?dia=${sumarDias(p.dia, 1)}`} className="rounded-full bg-hundido p-2.5 text-suave" aria-label="Día siguiente">
          <ChevronRight className="h-5 w-5" />
        </Link>
      </Encabezado>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-suave">{resumen}</p>
        {!p.esHoy && (
          <Link href="/" className="text-sm font-medium text-acento">
            Ir a hoy
          </Link>
        )}
      </div>

      {p.avisos.map((a) => (
        <p key={a} className="mb-3 flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {a}
        </p>
      ))}

      {p.pendientes.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-tenue">Vence {p.esHoy ? "hoy" : "este día"}</h2>
          <ul className="tarjeta divide-y divide-linea">
            {p.pendientes.map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => tachar(x.id)} aria-label="Tachar" className="text-tenue hover:text-ok">
                  <Circle className="h-5 w-5" />
                </button>
                <span className="flex-1">{x.titulo}</span>
                {x.vence && x.vence < hoy() && <span className="text-xs font-medium text-peligro">Vencido</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        {visibles.length === 0 && (
          <div className="tarjeta flex flex-col items-center gap-2 px-6 py-10 text-center">
            <CircleCheck className="h-8 w-8 text-ok" />
            <p className="font-medium">No hay nada cargado</p>
            <p className="text-sm text-suave">Tocá el micrófono y contame qué tenés.</p>
          </div>
        )}
        {visibles.map((it) => (
          <Item key={it.clave} it={it} ahora={p.esHoy ? ahora : undefined} onTocar={(x) => setEditor({ abierto: true, item: x })} />
        ))}
        {hayRutinaOculta && (
          <button onClick={() => setMostrarRutina((v) => !v)} className="w-full py-2 text-center text-sm text-tenue">
            {mostrarRutina ? "Ocultar horas de dormir" : "Mostrar horas de dormir"}
          </button>
        )}
      </section>

      <button
        onClick={() => setEditor({ abierto: true, item: null })}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-linea py-3 text-suave"
      >
        <Plus className="h-4 w-4" /> Agregar a mano
      </button>

      {p.esHoy && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-tenue">Mañana</h2>
          {p.manana.length === 0 ? (
            <p className="text-suave">Nada por ahora.</p>
          ) : (
            <ul className="tarjeta divide-y divide-linea">
              {p.manana.slice(0, 5).map((it) => (
                <li key={it.clave} className="flex items-center gap-3 px-4 py-3">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: it.calendario.color }} />
                  <span className="w-12 shrink-0 text-sm font-semibold">{it.todoElDia ? "Día" : fmtHora(new Date(it.inicio))}</span>
                  <span className="truncate">{it.titulo}</span>
                </li>
              ))}
              {p.manana.length > 5 && (
                <li className="px-4 py-3 text-sm">
                  <Link href={`/?dia=${sumarDias(p.dia, 1)}`} className="text-acento">
                    Ver las {p.manana.length} cosas
                  </Link>
                </li>
              )}
            </ul>
          )}
        </section>
      )}

      <EditorEvento
        abierto={editor.abierto}
        item={editor.item}
        dia={p.dia}
        calendarios={p.calendarios}
        onCerrar={() => setEditor({ abierto: false, item: null })}
      />
    </>
  );
}
