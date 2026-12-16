"use client";
// La navegación con la forma de Kinora:
// - celular: las cinco pestañas arriba (Claude en el medio) y abajo una barra finita con Ajustes,
//   «App» y la marca, que deja libre la esquina derecha (ahí va la insignia de Netlify);
// - escritorio: riel flotante a la izquierda, con "Dictar" arriba y Ajustes abajo.
import { CalendarCheck2, Mic, Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LineaStoka } from "./LineaStoka";
import { BotonDescargar } from "./BotonDescargar";
import { AJUSTES, ASISTENTE, HABLAR, SECCIONES, activa, type Seccion } from "./secciones";

export function Marca({ tamano = 36 }: { tamano?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[13px] text-white shadow-[0_8px_18px_-8px_rgba(91,91,246,.9),inset_0_1px_0_rgba(255,255,255,.3)]"
      style={{ width: tamano, height: tamano, background: "var(--degradado-central)" }}
      aria-hidden="true"
    >
      <CalendarCheck2 style={{ width: tamano * 0.52, height: tamano * 0.52 }} strokeWidth={2.2} />
    </span>
  );
}

function Pestana({ s, on }: { s: Seccion; on: boolean }) {
  return (
    <Link href={s.href} aria-current={on ? "page" : undefined} className="relative flex h-full flex-col items-center justify-center gap-1 rounded-2xl outline-none">
      {on && <span className="anim-aparecer absolute inset-x-1.5 inset-y-1.5 rounded-2xl bg-hundido" aria-hidden="true" />}
      <s.Icono className="relative h-[22px] w-[22px] transition-colors" style={{ color: on ? s.color : "var(--color-suave)" }} strokeWidth={on ? 2.2 : 1.9} />
      <span className={`relative text-[11px] font-medium leading-none ${on ? "text-tinta" : "text-suave"}`}>{s.texto}</span>
    </Link>
  );
}

export function Barra() {
  const ruta = usePathname() ?? "/";
  const [hoy, semana, mes, organizar] = SECCIONES;
  const enAjustes = activa(ruta, AJUSTES.href);

  return (
    <>
      {/* ── Celular: las secciones, arriba ─────────────────────────────── */}
      <nav aria-label="Secciones" className="pt-seguro sticky top-0 z-30 border-b border-linea bg-white/95 lg:hidden">
        <div className="mx-auto grid h-[64px] max-w-xl grid-cols-5 items-stretch px-1.5 py-1">
          <Pestana s={hoy} on={activa(ruta, hoy.href)} />
          <Pestana s={semana} on={activa(ruta, semana.href)} />
          <Link
            href={HABLAR}
            aria-label="Hablar con Claude"
            aria-current={activa(ruta, ASISTENTE.href) ? "page" : undefined}
            className="group flex flex-col items-center justify-center gap-1 outline-none"
          >
            <span
              className="grid h-[34px] w-[46px] place-items-center rounded-[13px] text-white shadow-[0_8px_18px_-8px_rgba(91,91,246,.9),inset_0_1px_0_rgba(255,255,255,.3)] transition-transform duration-200 group-active:scale-95"
              style={{ background: "var(--degradado-central)" }}
            >
              <Mic className="h-[19px] w-[19px]" strokeWidth={2.2} />
            </span>
            <span className={`text-[11px] font-medium leading-none ${activa(ruta, ASISTENTE.href) ? "text-tinta" : "text-suave"}`}>Claude</span>
          </Link>
          <Pestana s={mes} on={activa(ruta, mes.href)} />
          <Pestana s={organizar} on={activa(ruta, organizar.href)} />
        </div>
      </nav>

      {/* ── Celular: lo que estaba arriba, abajo y dado vuelta ────────────
          Los botones quedan a la izquierda y la derecha queda libre: ahí va la insignia de Netlify. */}
      <footer className="fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-3 right-[var(--hueco-derecha)] z-40 transition-[right] lg:hidden">
        <div className="flex h-[56px] items-center gap-2 rounded-[22px] border border-linea bg-white/[.97] pl-2 pr-3 shadow-[0_16px_40px_-20px_rgba(15,16,32,.45)]">
          <Link
            href={AJUSTES.href}
            aria-label="Ajustes"
            aria-current={enAjustes ? "page" : undefined}
            className={`boton-redondo shrink-0 ${enAjustes ? "!border-transparent !bg-hundido !text-tinta" : ""}`}
          >
            <Settings2 className="h-5 w-5" />
          </Link>
          <BotonDescargar className="shrink-0" />
          <button
            type="button"
            onClick={() => window.__sincronizarStoka?.(true)}
            aria-label="Actualizar STOKA ahora"
            className="min-w-0 flex-1 rounded-2xl py-1 pl-1 text-left active:bg-hundido"
          >
            <LineaStoka porDefecto="tu día" corta />
          </button>
        </div>
      </footer>

      {/* ── Escritorio: riel flotante ─────────────────────────────────── */}
      <aside className="fixed inset-y-4 left-4 z-30 hidden w-[252px] flex-col overflow-hidden rounded-[28px] border border-linea bg-white/95 px-3 pb-3 pt-4 shadow-[0_24px_60px_-34px_rgba(15,16,32,.45)] lg:flex">
        <Link href="/" className="mb-5 flex items-center gap-3 px-2.5">
          <Marca tamano={40} />
          <span className="min-w-0">
            <span className="block text-[17px] font-semibold leading-tight tracking-[-0.02em]">Agenda</span>
            <LineaStoka porDefecto="Tu día, tu semana y STOKA" />
          </span>
        </Link>
        <Link
          href={HABLAR}
          className="mb-5 flex h-11 items-center gap-2.5 rounded-2xl px-3.5 text-[14.5px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(91,91,246,.85),inset_0_1px_0_rgba(255,255,255,.25)] transition hover:-translate-y-px hover:brightness-105"
          style={{ background: "var(--degradado)" }}
        >
          <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/20">
            <Mic className="h-[15px] w-[15px]" />
          </span>
          Hablar con Claude
        </Link>
        <p className="rotulo !mb-1.5 px-2.5">Tu agenda</p>
        <nav className="flex flex-col gap-0.5">
          {[...SECCIONES, ASISTENTE].map((s) => (
            <ItemRiel key={s.href} s={s} on={activa(ruta, s.href)} />
          ))}
        </nav>
        <div className="mt-auto border-t border-linea pt-2.5">
          <ItemRiel s={AJUSTES} on={enAjustes} />
        </div>
      </aside>
    </>
  );
}

function ItemRiel({ s, on }: { s: Seccion; on: boolean }) {
  return (
    <Link
      href={s.href}
      aria-current={on ? "page" : undefined}
      className={`group relative flex h-11 items-center gap-3 rounded-2xl px-3 text-[14.5px] font-medium transition-colors ${on ? "text-white" : "text-suave hover:bg-hundido hover:text-tinta"}`}
    >
      {on && <span className="absolute inset-0 rounded-2xl shadow-[0_10px_24px_-12px_rgba(91,91,246,.85)]" style={{ background: "var(--degradado)" }} aria-hidden="true" />}
      <s.Icono className="relative h-5 w-5 transition-transform group-hover:scale-110" style={{ color: on ? "#fff" : s.color }} />
      <span className="relative">{s.texto}</span>
    </Link>
  );
}
