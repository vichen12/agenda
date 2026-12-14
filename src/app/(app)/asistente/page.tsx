import { Suspense } from "react";
import { Asistente } from "@/components/Asistente";

export default function Page() {
  return (
    <Suspense>
      <Asistente />
    </Suspense>
  );
}
