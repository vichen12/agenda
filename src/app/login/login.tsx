"use client";
import { CalendarHeart } from "lucide-react";
import { useActionState } from "react";
import { entrar } from "../acciones";

export function Login() {
  const [estado, accion, pendiente] = useActionState(entrar, {});
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-acento-suave text-acento">
          <CalendarHeart className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Tu agenda</h1>
        <p className="mt-2 text-suave">Entrá con tu mail y contraseña.</p>
      </div>
      <form action={accion} className="tarjeta space-y-3 p-5">
        <input className="campo" name="email" type="email" autoComplete="email" placeholder="Mail" required />
        <input className="campo" name="password" type="password" autoComplete="current-password" placeholder="Contraseña" required />
        {estado?.error && <p className="text-sm text-peligro">{estado.error}</p>}
        <button className="boton boton-primario w-full" disabled={pendiente}>
          {pendiente ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
