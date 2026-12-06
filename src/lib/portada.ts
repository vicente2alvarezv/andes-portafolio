import { cacheLife } from "next/cache";
import { obtenerAcciones, obtenerRetornos } from "@/lib/andes";
import { calcularPortada, type Portada } from "@/lib/ejemplo";

/** La portada solo cambia cuando hay retornos de una semana nueva: se calcula una vez y se guarda. */
export async function obtenerPortada(): Promise<Portada> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 14 * 24 * 3600 });
  const [retornos, { acciones }] = await Promise.all([obtenerRetornos(), obtenerAcciones()]);
  return calcularPortada(retornos, acciones);
}

/** `null` si Andes Screener no respondió: la página lo dice en vez de mostrar cifras a medias. */
export async function intentarPortada(): Promise<Portada | null> {
  try {
    return await obtenerPortada();
  } catch (error) {
    console.error("[portada]", error instanceof Error ? error.message : error);
    return null;
  }
}
