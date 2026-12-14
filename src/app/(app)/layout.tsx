import { Suspense } from "react";
import { Barra } from "@/components/Barra";
import { Voz } from "@/components/Voz";
import { Resumen } from "@/components/Resumen";
import { RegistrarSw } from "@/components/RegistrarSw";
import { Diagnostico } from "@/components/Diagnostico";
import { diagnosticar } from "@/lib/diagnostico";
import { sesion } from "@/lib/sesion";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { sb } = await sesion();
  const problemas = await diagnosticar(sb);
  if (problemas.some((p) => p.grave)) return <Diagnostico problemas={problemas} completo />;
  return (
    <>
      <Barra />
      <div className="lg:pl-[268px]">
        <main className="pb-barra mx-auto max-w-xl px-4 sm:px-6 lg:max-w-3xl lg:px-10">{children}</main>
      </div>
      <Suspense>
        <Voz />
      </Suspense>
      <Resumen />
      <RegistrarSw />
    </>
  );
}
