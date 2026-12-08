import { cacheLife } from "next/cache";
import { obtenerAcciones, obtenerPaqueteVelas, obtenerRetornos } from "@/lib/andes";
import { calcularRecorrido, type Recorrido } from "@/lib/calculos/recorrido";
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

/**
 * El ejemplo de la portada día a día (P10): el reparto que el cálculo habría elegido hace un año,
 * con lo que se sabía entonces, frente a partes iguales. Usa precios diarios: se guarda una hora.
 */
export async function obtenerRecorrido(): Promise<Recorrido | null> {
  "use cache: remote";
  cacheLife({ stale: 900, revalidate: 3600, expire: 24 * 3600 });
  const { ejemplo } = await obtenerPortada();
  if (!ejemplo?.prueba) return null;
  const claves = ejemplo.empresas.map((e) => e.clave);
  const paquete = await obtenerPaqueteVelas(claves);
  return calcularRecorrido(
    paquete,
    claves,
    { iguales: ejemplo.empresas.map((e) => e.iguales), optimizado: ejemplo.prueba.pesos },
    ejemplo.prueba.fechas[0]!,
  );
}

/** Sin precios diarios, la portada muestra el ejemplo sin el recorrido. */
export async function intentarRecorrido(): Promise<Recorrido | null> {
  try {
    return await obtenerRecorrido();
  } catch (error) {
    console.error("[recorrido]", error instanceof Error ? error.message : error);
    return null;
  }
}
