"use client";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { useActionState } from "react";
import { Marca } from "@/components/Barra";
import { entrar } from "../acciones";

export function Login() {
  const [estado, accion, pendiente] = useActionState(entrar, {});
  return (
    <main className="mx-auto flex min-h-dvh max-w-[400px] flex-col justify-center gap-8 px-5 py-10">
      <div className="anim-entrar text-center">
        <div className="mx-auto w-fit">
          <Marca tamano={64} />
        </div>
        <h1 className="mt-6 text-[2.3rem] font-semibold leading-tight tracking-[-0.03em]">Tu agenda</h1>
        <p className="mt-1.5 text-[15.5px] text-suave">Hablale, organizate y mirá todo junto.</p>
      </div>
      <form action={accion} className="anim-entrar tarjeta space-y-4 p-6" style={{ "--d": "0.06s" } as React.CSSProperties}>
        <label className="block text-[13.5px] font-medium">
          Mail
          <span className="relative mt-2 block">
            <Mail className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-tenue" />
            <input className="campo !pl-11" name="email" type="email" autoComplete="email" placeholder="vos@mail.com" required />
          </span>
        </label>
        <label className="block text-[13.5px] font-medium">
          Contraseña
          <span className="relative mt-2 block">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-tenue" />
            <input className="campo !pl-11" name="password" type="password" autoComplete="current-password" placeholder="••••••••" required />
          </span>
        </label>
        {estado?.error && <p className="aviso aviso-error !py-3 !text-sm">{estado.error}</p>}
        <button className="boton boton-primario mt-2 w-full !h-12" disabled={pendiente}>
          {pendiente ? "Entrando…" : "Entrar"} {!pendiente && <ArrowRight className="h-[18px] w-[18px]" />}
        </button>
      </form>
    </main>
  );
}
