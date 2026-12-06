import { SEMANAS_POR_AÑO, volatilidadAnual } from "./cartera";

/**
 * Curva de diversificación (ver P2): riesgo esperado de un portafolio en partes iguales con `n`
 * acciones tomadas al azar de un grupo. Con varianza media V y covarianza media C entre pares,
 * la varianza esperada es V/n + (1 − 1/n)·C. La parte V/n es el riesgo propio, que se va diluyendo;
 * C es lo que todas comparten (el mercado) y no baja por más acciones que se sumen.
 */
export interface Curva {
  /** `riesgos[n - 1]`: volatilidad anual esperada con n acciones. */
  riesgos: number[];
  /** Volatilidad anual que queda con infinitas acciones. */
  piso: number;
  /** Volatilidad anual del índice de esa bolsa en las mismas semanas. */
  indice: number;
  /** Cuántas acciones entraron al cálculo. */
  acciones: number;
  semanas: number;
}

const media = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;

export function curvaDiversificacion(
  series: readonly (readonly number[])[],
  indice: readonly number[],
  maximo: number,
): Curva | null {
  const n = series.length;
  const t = series[0]?.length ?? 0;
  if (n < 2 || t < SEMANAS_POR_AÑO || indice.length !== t) return null;
  const centradas = series.map((s) => {
    const m = media(s);
    return s.map((v) => v - m);
  });
  const cov = (a: readonly number[], b: readonly number[]) =>
    a.reduce((x, v, k) => x + v * b[k]!, 0) / (t - 1);
  let varianzas = 0;
  let covarianzas = 0;
  for (let i = 0; i < n; i++) {
    varianzas += cov(centradas[i]!, centradas[i]!);
    for (let j = i + 1; j < n; j++) covarianzas += cov(centradas[i]!, centradas[j]!);
  }
  const v = varianzas / n;
  const c = covarianzas / ((n * (n - 1)) / 2);
  const anual = (varianza: number) => Math.sqrt(Math.max(0, varianza) * SEMANAS_POR_AÑO);
  return {
    riesgos: Array.from({ length: Math.min(maximo, n) }, (_, k) => {
      const cantidad = k + 1;
      return anual(v / cantidad + (1 - 1 / cantidad) * c);
    }),
    piso: anual(c),
    indice: volatilidadAnual(indice),
    acciones: n,
    semanas: t,
  };
}

/**
 * Las últimas `semanas` semanas de las series que tienen dato en todas ellas, junto con el índice.
 * Una acción con una sola semana vacía queda fuera: así todas se comparan en el mismo periodo.
 */
export function ultimasCompletas(
  series: readonly (readonly (number | null)[])[],
  indice: readonly (number | null)[],
  semanas: number,
): { series: number[][]; indice: number[] } | null {
  const tramo = indice.slice(-semanas);
  if (tramo.length < semanas || tramo.some((r) => r === null)) return null;
  return {
    series: series
      .map((s) => s.slice(-semanas))
      .filter((s): s is number[] => s.length === semanas && s.every((r) => r !== null)),
    indice: tramo as number[],
  };
}
