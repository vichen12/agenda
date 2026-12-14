import { Suspense } from "react";
import { Barra } from "@/components/Barra";
import { Voz } from "@/components/Voz";
import { RegistrarSw } from "@/components/RegistrarSw";
import { sesion } from "@/lib/sesion";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await sesion();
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
