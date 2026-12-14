import { Suspense } from "react";
import { Barra } from "@/components/Barra";
import { Voz } from "@/components/Voz";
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
      <main className="pb-barra pt-seguro mx-auto max-w-lg px-4">{children}</main>
      <Barra />
      <Suspense>
        <Voz />
      </Suspense>
      <RegistrarSw />
    </>
  );
}
