// Tipos del dominio. Las filas vienen de Supabase; ItemAgenda es lo que se dibuja y lo que lee Claude.

export type Prioridad = "alta" | "media" | "baja";
export type TipoEvento = "evento" | "ocupado" | "descanso";
export type TipoRutina = "descanso" | "facultad" | "trabajo" | "deporte" | "otro";

export interface Calendario {
  id: string;
  nombre: string;
  color: string;
  tipo: "propio" | "stoka" | "ics";
  ics_url: string | null;
  visible: boolean;
  orden: number;
}

export interface EventoFila {
  id: string;
  calendario_id: string | null;
  titulo: string;
  notas: string | null;
  lugar: string | null;
  tipo: TipoEvento;
  inicio: string;
  fin: string;
  todo_el_dia: boolean;
  rrule: string | null;
  avisos_min: number[];
  origen: string;
  pendiente_id: string | null;
}

export interface PendienteFila {
  id: string;
  calendario_id: string | null;
  titulo: string;
  notas: string | null;
  prioridad: Prioridad;
  vence: string | null;
  duracion_min: number;
  estado: "bandeja" | "planeado" | "hecho";
  hecho_at: string | null;
  created_at: string;
}

export interface RutinaFila {
  id: string;
  titulo: string;
  tipo: TipoRutina;
  dias: number[];
  desde: string; // "HH:MM[:SS]"
  hasta: string;
  proteger: boolean;
}

export interface Preferencias {
  dia_desde: string;
  dia_hasta: string;
  aviso_noche: string | null;
  stoka_visible: boolean;
}

export const PREFERENCIAS_DEFAULT: Preferencias = {
  dia_desde: "08:00",
  dia_hasta: "21:00",
  aviso_noche: "21:30",
  stoka_visible: true,
};

/** Un evento de afuera (STOKA o un .ics), ya normalizado. */
export interface EventoExterno {
  id: string;
  titulo: string;
  inicio: string;
  fin: string;
  todoElDia: boolean;
  lugar?: string | null;
  detalle?: string | null; // p. ej. la empresa de STOKA
}

export type OrigenItem = "propio" | "stoka" | "ics" | "rutina";

export interface ItemAgenda {
  /** Único por ocurrencia (un evento que se repite tiene una clave por día). */
  clave: string;
  origen: OrigenItem;
  /** id de la fila propia (evento o rutina) si se puede editar. */
  filaId?: string;
  titulo: string;
  inicio: string; // ISO
  fin: string; // ISO
  todoElDia: boolean;
  tipo: TipoEvento | "rutina";
  /** Para la rutina: el tipo de rutina. */
  subtipo?: TipoRutina;
  lugar?: string | null;
  notas?: string | null;
  detalle?: string | null;
  calendario: { id: string | null; nombre: string; color: string };
  /** Si Claude puede poner cosas encima (descanso y rutina protegida: no). */
  bloquea: boolean;
  repite?: boolean;
  /** Solo propios: el primer aviso y, si se repite, el inicio/fin de la serie (para editarla). */
  avisoMin?: number | null;
  serie?: { inicio: string; fin: string };
}

export interface Hueco {
  inicio: string;
  fin: string;
  minutos: number;
}

export const COLOR_STOKA = "#2563eb";
export const COLOR_RUTINA = "#94a3b8";
export const COLOR_DESCANSO = "#10b981";
export const COLOR_PROPIO = "#f97316";
