"use client";
// Crear o editar un evento propio a mano.
import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { borrarEvento, guardarEvento } from "@/app/acciones";
import { diaClave, fmtHora } from "@/lib/tiempo";
import type { Calendario, ItemAgenda, TipoEvento } from "@/lib/tipos";
import { Hoja } from "./Hoja";
import type { DiaLocal } from "@/lib/acciones";

const AVISOS: [string, number | null][] = [
  ["Sin aviso", null],
  ["10 min antes", 10],
  ["30 min antes", 30],
  ["1 hora antes", 60],
  ["1 día antes", 1440],
];

const DIAS_EDITOR: [DiaLocal, string][] = [["lu", "L"], ["ma", "M"], ["mi", "M"], ["ju", "J"], ["vi", "V"], ["sa", "S"], ["do", "D"]];

export interface EditorProps {
  abierto: boolean;
  onCerrar: () => void;
  calendarios: Calendario[];
  item?: ItemAgenda | null;
  dia?: string;
}

export function EditorEvento({ abierto, onCerrar, calendarios, item, dia }: EditorProps) {
  const router = useRouter();
  const propios = calendarios.filter((c) => c.tipo === "propio");
  const base = item?.serie ?? (item ? { inicio: item.inicio, fin: item.fin } : null);
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<TipoEvento>("evento");
  const [fecha, setFecha] = useState(dia ?? diaClave(new Date()));
  const [todoElDia, setTodoElDia] = useState(false);
  const [desde, setDesde] = useState("10:00");
  const [hasta, setHasta] = useState("11:00");
  const [cal, setCal] = useState<string | null>(propios[0]?.id ?? null);
  const [lugar, setLugar] = useState("");
  const [notas, setNotas] = useState("");
  const [aviso, setAviso] = useState<number | null>(60);
  const [repetir, setRepetir] = useState<"no" | "diario" | "semanal" | "lunes_a_viernes" | "fines_de_semana" | "dias" | "mensual">("no");
  const [diasSemana, setDiasSemana] = useState<DiaLocal[]>([]);
  const [repetirHasta, setRepetirHasta] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    if (item && base) {
      setTitulo(item.titulo);
      setTipo(item.tipo === "rutina" ? "evento" : item.tipo);
      setFecha(diaClave(new Date(base.inicio)));
      setTodoElDia(item.todoElDia);
      setDesde(fmtHora(new Date(base.inicio)));
      setHasta(fmtHora(new Date(base.fin)));
      setCal(item.calendario.id);
      setLugar(item.lugar ?? "");
      setNotas(item.notas ?? "");
      setAviso(item.avisoMin ?? null);
    } else {
      setTitulo("");
      setTipo("evento");
      setFecha(dia ?? diaClave(new Date()));
      setTodoElDia(false);
      const h = new Date().getHours() + 1;
      setDesde(`${String(Math.min(h, 22)).padStart(2, "0")}:00`);
      setHasta(`${String(Math.min(h + 1, 23)).padStart(2, "0")}:00`);
      setCal(propios[0]?.id ?? null);
      setLugar("");
      setNotas("");
      setAviso(60);
      setRepetir("no");
      setDiasSemana([]);
      setRepetirHasta("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, item?.clave, dia]);

  async function guardar() {
    setGuardando(true);
    setError(null);
    const r = await guardarEvento({
      id: item?.filaId,
      titulo,
      tipo,
      dia: fecha,
      desde: todoElDia ? null : desde,
      hasta: todoElDia ? null : hasta,
      todo_el_dia: todoElDia,
      lugar: lugar || null,
      notas: notas || null,
      calendario_id: cal,
      aviso_min: aviso,
      repetir: item ? undefined : repetir,
      dias_semana: !item && repetir === "dias" ? diasSemana : null,
      repetir_hasta: !item && repetir !== "no" && repetirHasta ? repetirHasta : null,
    });
    setGuardando(false);
    if (!r.ok) return setError(r.error);
    router.refresh();
    onCerrar();
  }

  async function borrar() {
    if (!item?.filaId) return;
    if (!confirm(item.repite ? "¿Borrar todas las repeticiones?" : "¿Borrar este evento?")) return;
    setGuardando(true);
    const r = await borrarEvento(item.filaId);
    setGuardando(false);
    if (!r.ok) return setError(r.error);
    router.refresh();
    onCerrar();
  }

  return (
    <Hoja abierta={abierto} onCerrar={onCerrar} titulo={item ? "Editar" : "Nuevo"}>
      <div className="space-y-4">
        <input className="campo text-lg font-medium" placeholder="Qué es" value={titulo} onChange={(e) => setTitulo(e.target.value)} autoFocus={!item} />
        <div className="flex gap-2">
          {(
            [
              ["evento", "Evento"],
              ["ocupado", "Ocupado"],
              ["descanso", "Descanso"],
            ] as const
          ).map(([v, l]) => (
            <button key={v} className="chip" data-activo={tipo === v} onClick={() => setTipo(v)}>
              {l}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" className="campo col-span-2" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          {!todoElDia && (
            <>
              <label className="text-[13px] font-medium text-tinta">
                Desde
                <input type="time" className="campo mt-2" value={desde} onChange={(e) => setDesde(e.target.value)} />
              </label>
              <label className="text-[13px] font-medium text-tinta">
                Hasta
                <input type="time" className="campo mt-2" value={hasta} onChange={(e) => setHasta(e.target.value)} />
              </label>
            </>
          )}
        </div>
        <label className="flex min-h-[46px] items-center justify-between rounded-2xl border border-linea bg-hundido/55 px-4">
          <span>Todo el día</span>
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-acento)]" checked={todoElDia} onChange={(e) => setTodoElDia(e.target.checked)} />
        </label>
        {propios.length > 1 && (
          <select className="campo" value={cal ?? ""} onChange={(e) => setCal(e.target.value || null)}>
            {propios.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}
        {tipo === "evento" && (
          <>
            <input className="campo" placeholder="Lugar (opcional)" value={lugar} onChange={(e) => setLugar(e.target.value)} />
            <select className="campo" value={aviso ?? ""} onChange={(e) => setAviso(e.target.value === "" ? null : Number(e.target.value))}>
              {AVISOS.map(([l, v]) => (
                <option key={l} value={v ?? ""}>
                  {l}
                </option>
              ))}
            </select>
          </>
        )}
        {!item && (
          <select className="campo" value={repetir} onChange={(e) => setRepetir(e.target.value as typeof repetir)}>
            <option value="no">No se repite</option>
            <option value="diario">Todos los días</option>
            <option value="lunes_a_viernes">De lunes a viernes</option>
            <option value="fines_de_semana">Sábados y domingos</option>
            <option value="dias">Algunos días de la semana…</option>
            <option value="semanal">Cada semana</option>
            <option value="mensual">Cada mes</option>
          </select>
        )}
        {!item && repetir === "dias" && (
          <div className="flex justify-between gap-1" role="group" aria-label="Días que se repite">
            {DIAS_EDITOR.map(([d, letra]) => {
              const on = diasSemana.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDiasSemana(on ? diasSemana.filter((x) => x !== d) : [...diasSemana, d])}
                  className={`grid h-10 w-10 place-items-center rounded-full text-sm font-semibold transition ${on ? "text-white" : "border border-linea bg-white text-suave"}`}
                  style={on ? { background: "var(--degradado)" } : undefined}
                >
                  {letra}
                </button>
              );
            })}
          </div>
        )}
        {!item && repetir !== "no" && (
          <label className="flex items-center gap-3 text-sm text-suave">
            <span className="shrink-0">Se repite hasta</span>
            <input type="date" className="campo flex-1" value={repetirHasta} min={fecha} onChange={(e) => setRepetirHasta(e.target.value)} />
          </label>
        )}
        {item?.repite && <p className="text-sm text-suave">Se repite: los cambios se aplican a toda la serie.</p>}
        <textarea className="campo min-h-20 resize-none" placeholder="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
        {error && <p className="text-sm text-peligro">{error}</p>}
        <div className="flex gap-2">
          {item && (
            <button className="boton boton-peligro !w-11 !px-0" onClick={borrar} disabled={guardando} aria-label="Borrar">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button className="boton boton-primario flex-1" onClick={guardar} disabled={guardando || !titulo.trim() || (!item && repetir === "dias" && diasSemana.length === 0)}>
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />} Guardar
          </button>
        </div>
      </div>
    </Hoja>
  );
}
