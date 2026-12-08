import { resumirVelas, velasPortafolio, type PaqueteVelas } from "./velas";

/**
 * Dos mezclas de las mismas acciones, día a día, desde una fecha: cuánto habría valido la misma
 * plata repartida de cada forma, comprando el primer día y sin tocarla después (P10).
 */
export interface Recorrido {
  /** Día de la compra y último día. */
  desde: string;
  hasta: string;
  /** Pesos invertidos el primer día en cada mezcla. */
  inicial: number;
  fechas: string[];
  /** Valor al cierre de cada día, en pesos enteros. */
  iguales: number[];
  optimizado: number[];
  cambio: { iguales: number; optimizado: number };
  /** Mayor baja desde un máximo, entre cierres diarios (negativa o 0). */
  peorCaida: { iguales: number; optimizado: number };
}

/** El monto de ejemplo de la portada: un número redondo que se entiende sin explicación. */
export const MONTO_EJEMPLO = 1_000_000;

/**
 * Calcula el recorrido de dos mezclas desde el primer día posterior a `desde`. Pura. `null` si
 * falta alguna acción o no hay al menos dos días en común: no se dibuja una comparación a medias.
 */
export function calcularRecorrido(
  paquete: PaqueteVelas,
  claves: readonly string[],
  pesos: { iguales: readonly number[]; optimizado: readonly number[] },
  desde: string,
  inicial = MONTO_EJEMPLO,
): Recorrido | null {
  const k = paquete.fechas.findIndex((f) => f > desde);
  if (k === -1) return null;
  const mezcla = (p: readonly number[]) =>
    velasPortafolio(
      paquete,
      claves.map((clave, i) => ({ clave, peso: p[i] ?? 0 })),
      k,
      inicial,
    );
  const iguales = mezcla(pesos.iguales);
  const optimizado = mezcla(pesos.optimizado);
  if (!iguales || !optimizado || iguales.fuera.length > 0 || optimizado.fuera.length > 0) {
    return null;
  }
  // Mismas acciones y mismas fechas: las dos series calzan día a día.
  if (iguales.velas.length < 2 || iguales.velas.length !== optimizado.velas.length) return null;
  const a = resumirVelas(iguales.velas)!;
  const b = resumirVelas(optimizado.velas)!;
  return {
    desde: a.desde,
    hasta: a.hasta,
    inicial,
    fechas: iguales.velas.map((v) => v.fecha),
    iguales: iguales.velas.map((v) => Math.round(v.cierre)),
    optimizado: optimizado.velas.map((v) => Math.round(v.cierre)),
    cambio: { iguales: a.cambio, optimizado: b.cambio },
    peorCaida: { iguales: a.peorCaida, optimizado: b.peorCaida },
  };
}
