// Widget de la Agenda para iPhone (app gratis «Scriptable»).
// 1. En la agenda: Ajustes → Widget → «Crear dirección para el widget» y copiala.
// 2. En Scriptable: nuevo script, pegá todo esto y reemplazá DIRECCION por la que copiaste.
// 3. En la pantalla de inicio: mantené apretado → + → Scriptable → elegí el tamaño → tocá el widget
//    vacío → Script: este. Al tocar el widget se abre la agenda.
const DIRECCION = "PEGÁ_ACÁ_LA_DIRECCIÓN_DEL_WIDGET";

const NARANJA = new Color("#5b5bf6"); // el índigo de Kinora
const TINTA = Color.dynamic(new Color("#1c1917"), new Color("#f5f5f4"));
const SUAVE = Color.dynamic(new Color("#78716c"), new Color("#a8a29e"));
const FONDO = Color.dynamic(new Color("#fbfbfd"), new Color("#12131f"));

async function datos() {
  const req = new Request(DIRECCION);
  req.timeoutInterval = 15;
  return await req.loadJSON();
}

function fila(stack, it, chico) {
  const f = stack.addStack();
  f.centerAlignContent();
  f.spacing = 6;
  const punto = f.addText("●");
  punto.textColor = new Color(it.color);
  punto.font = Font.systemFont(chico ? 8 : 9);
  const hora = f.addText(it.hora === "Todo el día" ? "Día" : it.hora);
  hora.font = Font.semiboldMonospacedSystemFont(chico ? 11 : 12);
  hora.textColor = it.ahora ? NARANJA : SUAVE;
  const t = f.addText(it.titulo);
  t.font = it.ahora ? Font.semiboldSystemFont(chico ? 12 : 13) : Font.systemFont(chico ? 12 : 13);
  t.textColor = TINTA;
  t.lineLimit = 1;
}

async function armar() {
  const w = new ListWidget();
  w.backgroundColor = FONDO;
  w.setPadding(12, 14, 12, 14);
  w.url = DIRECCION.replace(/\/api\/widget.*$/, "/");
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const tam = config.widgetFamily || "large";
  const chico = tam === "small";
  let d;
  try {
    d = await datos();
  } catch (e) {
    const t = w.addText("Sin conexión con la agenda");
    t.font = Font.systemFont(12);
    t.textColor = SUAVE;
    return w;
  }
  if (d.error) {
    const t = w.addText(d.error);
    t.font = Font.systemFont(12);
    t.textColor = SUAVE;
    return w;
  }
  const cab = w.addText(`HOY · ${d.hoy.nombre.toUpperCase()}`);
  cab.font = Font.boldSystemFont(chico ? 10 : 11);
  cab.textColor = NARANJA;
  w.addSpacer(6);
  const max = chico ? 3 : tam === "medium" ? 4 : 7;
  const lista = w.addStack();
  lista.layoutVertically();
  lista.spacing = chico ? 3 : 5;
  if (!d.hoy.items.length) {
    const t = lista.addText("Nada más por hoy");
    t.font = Font.systemFont(13);
    t.textColor = SUAVE;
  }
  d.hoy.items.slice(0, max).forEach((it) => fila(lista, it, chico));
  const resto = max - Math.min(max, d.hoy.items.length);
  if (!chico && resto >= 2 && d.manana.items.length) {
    w.addSpacer(8);
    const m = w.addText(`MAÑANA · ${d.manana.nombre.toUpperCase()}`);
    m.font = Font.boldSystemFont(11);
    m.textColor = SUAVE;
    w.addSpacer(4);
    const l2 = w.addStack();
    l2.layoutVertically();
    l2.spacing = 5;
    d.manana.items.slice(0, resto - 1).forEach((it) => fila(l2, it, false));
  }
  if (tam === "large" && d.pendientes.length) {
    w.addSpacer(8);
    const p = w.addText(`Pendiente: ${d.pendientes.map((x) => `${x.titulo} (${x.vence})`).join(" · ")}`);
    p.font = Font.systemFont(11);
    p.textColor = SUAVE;
    p.lineLimit = 2;
  }
  w.addSpacer();
  const pie = w.addText(`Actualizado ${d.actualizado}`);
  pie.font = Font.systemFont(9);
  pie.textColor = SUAVE;
  return w;
}

const widget = await armar();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();
