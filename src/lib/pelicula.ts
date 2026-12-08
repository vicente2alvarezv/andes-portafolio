import type { Portada } from "@/lib/ejemplo";

/** Un momento de la película: cuánto se mueve la plata al año y qué parte mueve a toda la bolsa. */
export interface Tramo {
  /** Volatilidad anual (0,24 = la plata se movía ± 24% en un año típico). */
  riesgo: number;
  /** Parte de la varianza que comparten todas las empresas (0 a 1): lo que no se puede eliminar. */
  bolsa: number;
}

/** Todo lo que necesita el video de la portada (P14), calculado con los datos reales de la semana. */
export interface DatosPelicula {
  /** `pasos[n - 1]`: portafolio típico en partes iguales con n empresas de la bolsa chilena. */
  pasos: Tramo[];
  /** Cuántas acciones chilenas entraron a la curva y con cuántas semanas. */
  acciones: number;
  semanas: number;
  hasta: string;
  /** El ejemplo de la portada (3 empresas de Chile y 3 de EE.UU.), en partes iguales y con Cumbre. */
  seis: {
    nombres: string[];
    iguales: Tramo;
    cumbre: Tramo;
    desde: string;
  } | null;
}

const acotar = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Arma los datos del video a partir de la portada. La montaña es la curva de diversificación de la
 * bolsa chilena: el riesgo promedio de todas las combinaciones de n empresas. La parte azul es la
 * covarianza media (el piso), que ninguna cantidad de empresas elimina. `null` si no hay curva.
 */
export function datosPelicula(portada: Portada): DatosPelicula | null {
  const curva = portada.curvas.chile;
  if (!curva || curva.riesgos.length < 2) return null;
  const pasos = curva.riesgos.map((riesgo) => ({
    riesgo,
    bolsa: riesgo > 0 ? acotar(curva.piso ** 2 / riesgo ** 2) : 1,
  }));
  const ejemplo = portada.ejemplo;
  const tramo = (m: { variacion: number; propio: number }): Tramo => ({
    riesgo: m.variacion,
    bolsa: m.variacion > 0 ? acotar(1 - (m.propio / m.variacion) ** 2) : 1,
  });
  return {
    pasos,
    acciones: curva.acciones,
    semanas: curva.semanas,
    hasta: portada.hasta,
    seis: ejemplo && {
      nombres: ejemplo.empresas.map((e) => e.nombre),
      iguales: tramo(ejemplo.medidas.iguales),
      cumbre: tramo(ejemplo.medidas.optimizado),
      desde: ejemplo.desde,
    },
  };
}
