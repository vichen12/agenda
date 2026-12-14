"use client";
import { Bell, CalendarPlus, Check, Copy, Eye, EyeOff, Link2, Loader2, LogOut, Plus, Repeat, Smartphone, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  agregarCalendarioIcs,
  agregarCalendarioPropio,
  agregarRutina,
  borrarCalendario,
  borrarRutina,
  borrarSuscripcion,
  cambiarCalendario,
  crearConexion,
  desconectarStoka,
  guardarPrefs,
  guardarSuscripcion,
  revocarConexion,
  salir,
} from "@/app/acciones";
import type { Calendario, Preferencias, RutinaFila, TipoRutina } from "@/lib/tipos";
import { Hoja } from "./Hoja";

const COLORES = ["#ea580c", "#2563eb", "#7c3aed", "#db2777", "#059669", "#ca8a04", "#0891b2", "#57534e"];
const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
const TIPOS_RUTINA: [TipoRutina, string][] = [
  ["descanso", "Descanso"],
  ["facultad", "Facultad"],
  ["trabajo", "Trabajo"],
  ["deporte", "Deporte"],
  ["otro", "Otro"],
];

interface Conexion {
  id: string;
  nombre: string;
  alcance: string;
  last_used_at: string | null;
}

function Seccion({ titulo, icono: Icono, children, ayuda }: { titulo: string; icono: typeof Bell; children: React.ReactNode; ayuda?: string }) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-tenue">
        <Icono className="h-4 w-4" /> {titulo}
      </h2>
      <div className="tarjeta p-4">{children}</div>
      {ayuda && <p className="mt-2 px-1 text-xs leading-relaxed text-tenue">{ayuda}</p>}
    </section>
  );
}

function Copiable({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(texto);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
      className="flex w-full items-center gap-2 rounded-xl bg-hundido px-3 py-2.5 text-left font-mono text-xs"
    >
      <span className="min-w-0 flex-1 break-all">{texto}</span>
      {ok ? <Check className="h-4 w-4 shrink-0 text-ok" /> : <Copy className="h-4 w-4 shrink-0 text-suave" />}
    </button>
  );
}

function b64(buf: ArrayBuffer | null) {
  if (!buf) return "";
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function clave(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function Ajustes(p: {
  base: string;
  email: string;
  calendarios: Calendario[];
  rutina: RutinaFila[];
  prefs: Preferencias;
  conexiones: Conexion[];
  stoka: { conectado: boolean; error: string | null; puede: boolean };
  stokaRecien?: boolean;
  vapid: string | null;
  claude: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [hojaCal, setHojaCal] = useState(false);
  const [hojaRutina, setHojaRutina] = useState(false);
  const [token, setToken] = useState<{ alcance: string; valor: string } | null>(null);
  const [push, setPush] = useState<"no-soporta" | "apagado" | "prendido" | "cargando">("cargando");

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !p.vapid) return setPush("no-soporta");
      const reg = await navigator.serviceWorker.ready;
      const sus = await reg.pushManager.getSubscription();
      setPush(sus ? "prendido" : "apagado");
    })();
  }, [p.vapid]);

  async function hacer(f: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    const r = await f();
    if (!r.ok) setError(r.error ?? "Algo falló");
    else router.refresh();
    return r.ok;
  }

  async function prenderAvisos() {
    setPush("cargando");
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        setError("Sin permiso para avisos. Activalo en los ajustes del celu.");
        return setPush("apagado");
      }
      const reg = await navigator.serviceWorker.ready;
      const sus = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave(p.vapid!) });
      const ok = await hacer(() =>
        guardarSuscripcion({
          endpoint: sus.endpoint,
          p256dh: b64(sus.getKey("p256dh")),
          auth: b64(sus.getKey("auth")),
          dispositivo: navigator.userAgent.slice(0, 80),
        }),
      );
      setPush(ok ? "prendido" : "apagado");
    } catch {
      setError("No se pudieron prender los avisos. En iPhone, primero agregá la agenda a la pantalla de inicio.");
      setPush("apagado");
    }
  }

  async function apagarAvisos() {
    setPush("cargando");
    const reg = await navigator.serviceWorker.ready;
    const sus = await reg.pushManager.getSubscription();
    if (sus) {
      await borrarSuscripcion(sus.endpoint);
      await sus.unsubscribe();
    }
    setPush("apagado");
  }

  async function nuevaConexion(alcance: "claude" | "widget") {
    setError(null);
    const r = await crearConexion(alcance === "claude" ? "Claude" : "Widget", alcance);
    if (!r.ok) return setError(r.error);
    setToken({ alcance, valor: r.data!.token });
    router.refresh();
  }

  const claudes = p.conexiones.filter((c) => c.alcance === "claude");
  const widgets = p.conexiones.filter((c) => c.alcance === "widget");

  return (
    <div className="space-y-7">
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-peligro dark:bg-red-950/40">{error}</p>}
      {p.stokaRecien && <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-ok dark:bg-emerald-950/40">STOKA quedó conectado: tus reuniones ya aparecen en la agenda.</p>}
      {p.stoka.error && !p.stokaRecien && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">STOKA: {p.stoka.error}</p>}

      <Seccion titulo="Tus agendas" icono={CalendarPlus} ayuda="Las agendas con link .ics (Google Calendar, la de otro emprendimiento) se actualizan solas cada 5 minutos y son solo para ver.">
        <ul className="divide-y divide-linea">
          {p.calendarios.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: c.color }} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.nombre}</div>
                <div className="text-xs text-suave">
                  {c.tipo === "stoka" ? (p.stoka.conectado ? "STOKA OS · conectado · solo lectura" : "STOKA OS · sin conectar") : c.tipo === "ics" ? "Link .ics · solo lectura" : "Tuya"}
                </div>
                {c.tipo === "stoka" && p.stoka.puede && (
                  p.stoka.conectado ? (
                    <button onClick={() => confirm("¿Desconectar STOKA?") && hacer(() => desconectarStoka())} className="text-xs font-medium text-suave">
                      Desconectar
                    </button>
                  ) : (
                    <a href="/api/stoka/conectar" className="rounded-full bg-acento px-3 py-1.5 text-xs font-semibold text-white">
                      Conectar
                    </a>
                  )
                )}
              </div>
              <button onClick={() => hacer(() => cambiarCalendario(c.id, { visible: !c.visible }))} className="p-1.5 text-suave" aria-label={c.visible ? "Ocultar" : "Mostrar"}>
                {c.visible ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5 text-tenue" />}
              </button>
              {c.tipo !== "stoka" && p.calendarios.filter((x) => x.tipo === "propio").length > (c.tipo === "propio" ? 1 : 0) && (
                <button
                  onClick={() => confirm(`¿Sacar «${c.nombre}»?`) && hacer(() => borrarCalendario(c.id))}
                  className="p-1.5 text-tenue hover:text-peligro"
                  aria-label="Sacar"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
        <button onClick={() => setHojaCal(true)} className="boton boton-suave mt-3 w-full">
          <Plus className="h-4 w-4" /> Sumar una agenda
        </button>
      </Seccion>

      <Seccion titulo="Tu rutina fija" icono={Repeat} ayuda="Lo que se repite cada semana. Lo protegido no lo pisa nadie: ni Claude cuando arma tu semana.">
        {p.rutina.length === 0 ? (
          <p className="text-sm text-suave">Todavía nada. Sumá tus horarios de facultad, trabajo y descanso.</p>
        ) : (
          <ul className="divide-y divide-linea">
            {p.rutina.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.titulo}</div>
                  <div className="text-xs text-suave">
                    {r.dias.map((d) => DIAS[d - 1]).join(" ")} · {r.desde.slice(0, 5)}–{r.hasta.slice(0, 5)}
                    {r.proteger ? " · protegido" : ""}
                  </div>
                </div>
                <button onClick={() => hacer(() => borrarRutina(r.id))} className="p-1.5 text-tenue hover:text-peligro" aria-label="Borrar">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button onClick={() => setHojaRutina(true)} className="boton boton-suave mt-3 w-full">
          <Plus className="h-4 w-4" /> Sumar a la rutina
        </button>
      </Seccion>

      <Seccion titulo="Horario para planear" icono={Sparkles} ayuda="Claude solo te pone pendientes dentro de este horario.">
        <div className="flex items-center gap-3">
          <input type="time" className="campo" defaultValue={p.prefs.dia_desde.slice(0, 5)} onBlur={(e) => hacer(() => guardarPrefs({ dia_desde: e.target.value }))} />
          <span className="text-suave">a</span>
          <input type="time" className="campo" defaultValue={p.prefs.dia_hasta.slice(0, 5)} onBlur={(e) => hacer(() => guardarPrefs({ dia_hasta: e.target.value }))} />
        </div>
        {!p.claude && <p className="mt-3 text-sm text-peligro">Falta la clave de Claude: la voz y «Armar mi semana» no andan todavía.</p>}
      </Seccion>

      <Seccion titulo="Avisos" icono={Bell} ayuda="En iPhone, los avisos andan con la agenda agregada a la pantalla de inicio (Compartir → Agregar a inicio).">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-medium">En este dispositivo</div>
            <div className="text-xs text-suave">
              {push === "no-soporta" ? "Este navegador no permite avisos" : push === "prendido" ? "Prendidos" : "Apagados"}
            </div>
          </div>
          {push === "cargando" ? (
            <Loader2 className="h-5 w-5 animate-spin text-suave" />
          ) : push === "prendido" ? (
            <button className="boton boton-suave" onClick={apagarAvisos}>
              Apagar
            </button>
          ) : push === "apagado" ? (
            <button className="boton boton-primario" onClick={prenderAvisos}>
              Prender
            </button>
          ) : null}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-linea pt-4">
          <div>
            <div className="font-medium">Resumen de mañana</div>
            <div className="text-xs text-suave">Por la noche, qué tenés al otro día</div>
          </div>
          <input
            type="time"
            className="campo w-32"
            defaultValue={p.prefs.aviso_noche?.slice(0, 5) ?? ""}
            onBlur={(e) => hacer(() => guardarPrefs({ aviso_noche: e.target.value || null }))}
          />
        </div>
      </Seccion>

      <Seccion
        titulo="Hablar con Claude"
        icono={Link2}
        ayuda="Con esta conexión le decís a Claude (en Claude Duet o en claude.ai) «tengo esto el jueves» o «¿cuándo estoy libre?» y lo carga o te contesta. En Claude: Ajustes → Conectores → Agregar conector personalizado, y pegás la dirección. Es secreta: no la compartas."
      >
        {token?.alcance === "claude" ? (
          <div className="space-y-2">
            <p className="text-sm">Copiá esta dirección ahora: no se vuelve a mostrar.</p>
            <Copiable texto={`${p.base}/api/mcp/${token.valor}`} />
          </div>
        ) : claudes.length ? (
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-medium">Conectado</div>
              <div className="text-xs text-suave">{claudes[0].last_used_at ? `Usado ${new Date(claudes[0].last_used_at).toLocaleDateString("es-AR")}` : "Todavía sin usar"}</div>
            </div>
            <button className="boton boton-suave text-peligro" onClick={() => confirm("¿Desconectar a Claude?") && claudes.forEach((c) => hacer(() => revocarConexion(c.id)))}>
              Desconectar
            </button>
          </div>
        ) : (
          <button className="boton boton-primario w-full" onClick={() => nuevaConexion("claude")}>
            Crear conexión para Claude
          </button>
        )}
      </Seccion>

      <Seccion titulo="Widget" icono={Smartphone} ayuda="El widget muestra lo de hoy y mañana en la pantalla de inicio. Esta dirección solo sirve para leer.">
        {token?.alcance === "widget" ? (
          <div className="space-y-2">
            <p className="text-sm">Copiá esta dirección ahora: no se vuelve a mostrar.</p>
            <Copiable texto={`${p.base}/api/widget?t=${token.valor}`} />
          </div>
        ) : widgets.length ? (
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm font-medium">Widget conectado</div>
            <button className="boton boton-suave text-peligro" onClick={() => widgets.forEach((c) => hacer(() => revocarConexion(c.id)))}>
              Desconectar
            </button>
          </div>
        ) : (
          <button className="boton boton-suave w-full" onClick={() => nuevaConexion("widget")}>
            Crear dirección para el widget
          </button>
        )}
      </Seccion>

      <section className="flex items-center justify-between px-1 text-sm text-suave">
        <span className="truncate">{p.email}</span>
        <form action={salir}>
          <button className="flex items-center gap-1.5 font-medium text-peligro">
            <LogOut className="h-4 w-4" /> Salir
          </button>
        </form>
      </section>

      <HojaCalendario abierta={hojaCal} onCerrar={() => setHojaCal(false)} hacer={hacer} />
      <HojaRutina abierta={hojaRutina} onCerrar={() => setHojaRutina(false)} hacer={hacer} />
    </div>
  );
}

function HojaCalendario({ abierta, onCerrar, hacer }: { abierta: boolean; onCerrar: () => void; hacer: (f: () => Promise<{ ok: boolean; error?: string }>) => Promise<boolean> }) {
  const [modo, setModo] = useState<"ics" | "propio">("ics");
  const [nombre, setNombre] = useState("");
  const [url, setUrl] = useState("");
  const [color, setColor] = useState(COLORES[2]);
  const [cargando, setCargando] = useState(false);
  async function guardar() {
    setCargando(true);
    const ok = await hacer(() => (modo === "ics" ? agregarCalendarioIcs(nombre, url, color) : agregarCalendarioPropio(nombre, color)));
    setCargando(false);
    if (ok) {
      setNombre("");
      setUrl("");
      onCerrar();
    }
  }
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Sumar una agenda">
      <div className="space-y-4">
        <div className="flex gap-2">
          <button className="chip" data-activo={modo === "ics"} onClick={() => setModo("ics")}>
            Con un link
          </button>
          <button className="chip" data-activo={modo === "propio"} onClick={() => setModo("propio")}>
            Una tuya nueva
          </button>
        </div>
        <input className="campo" placeholder={modo === "ics" ? "Nombre (ej. Pixel Lógico)" : "Nombre (ej. Facultad)"} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        {modo === "ics" && (
          <>
            <input className="campo" placeholder="https://… .ics" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" />
            <p className="text-xs leading-relaxed text-tenue">
              En Google Calendar: Configuración → tu calendario → «Dirección secreta en formato iCal». Copiala y pegala acá.
            </p>
          </>
        )}
        <div className="flex gap-2">
          {COLORES.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`h-8 w-8 rounded-full transition ${color === c ? "ring-2 ring-tinta ring-offset-2 ring-offset-tarjeta" : ""}`}
              style={{ background: c }}
              aria-label={c}
            />
          ))}
        </div>
        <button className="boton boton-primario w-full" onClick={guardar} disabled={cargando || !nombre.trim() || (modo === "ics" && !url.trim())}>
          {cargando && <Loader2 className="h-4 w-4 animate-spin" />} Sumar
        </button>
      </div>
    </Hoja>
  );
}

function HojaRutina({ abierta, onCerrar, hacer }: { abierta: boolean; onCerrar: () => void; hacer: (f: () => Promise<{ ok: boolean; error?: string }>) => Promise<boolean> }) {
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<TipoRutina>("descanso");
  const [dias, setDias] = useState<number[]>([1, 2, 3, 4, 5]);
  const [desde, setDesde] = useState("23:30");
  const [hasta, setHasta] = useState("07:30");
  const [proteger, setProteger] = useState(true);
  const [cargando, setCargando] = useState(false);
  async function guardar() {
    setCargando(true);
    const ok = await hacer(() => agregarRutina({ titulo: titulo || TIPOS_RUTINA.find((t) => t[0] === tipo)![1], tipo, dias, desde, hasta, proteger }));
    setCargando(false);
    if (ok) {
      setTitulo("");
      onCerrar();
    }
  }
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Sumar a la rutina">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {TIPOS_RUTINA.map(([v, l]) => (
            <button key={v} className="chip" data-activo={tipo === v} onClick={() => setTipo(v)}>
              {l}
            </button>
          ))}
        </div>
        <input className="campo" placeholder="Nombre (ej. Dormir, Facultad, Gimnasio)" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        <div className="flex justify-between gap-1">
          {DIAS.map((d, i) => (
            <button
              key={i}
              onClick={() => setDias((xs) => (xs.includes(i + 1) ? xs.filter((x) => x !== i + 1) : [...xs, i + 1]))}
              className={`h-10 w-10 rounded-full text-sm font-semibold ${dias.includes(i + 1) ? "bg-tinta text-papel" : "bg-hundido text-suave"}`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input type="time" className="campo" value={desde} onChange={(e) => setDesde(e.target.value)} />
          <span className="text-suave">a</span>
          <input type="time" className="campo" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <label className="flex items-center justify-between rounded-2xl bg-hundido px-4 py-3">
          <span>Proteger este rato</span>
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-acento)]" checked={proteger} onChange={(e) => setProteger(e.target.checked)} />
        </label>
        <button className="boton boton-primario w-full" onClick={guardar} disabled={cargando || !dias.length}>
          {cargando && <Loader2 className="h-4 w-4 animate-spin" />} Guardar
        </button>
      </div>
    </Hoja>
  );
}
