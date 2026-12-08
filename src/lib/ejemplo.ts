import { MERCADO_IDS, type MercadoId } from "@/config/mercados";
import type { AccionInversion } from "@/lib/andes";
import {
  medir,
  optimizar,
  prepararCartera,
  probarUltimoAño,
  sePuedeOptimizar,
  tieneHistoria,
  type Medidas,
  type Prueba,
  type RetornosSemanales,
} from "@/lib/calculos/analisis-inversiones";
import { curvaDiversificacion, ultimasCompletas, type Curva } from "@/lib/calculos/diversificacion";

/** Dos años: suficiente para medir y todavía con muchas acciones con historia completa. */
const SEMANAS_CURVA = 104;
const MAXIMO_CURVA = 20;
/** Por bolsa, en el ejemplo de la portada (P3). */
const EMPRESAS_EJEMPLO = 3;
/** Entre cuántas de las más grandes de cada bolsa se busca el caso (P15): 4 → 16 combinaciones. */
const CANDIDATAS = 4;

export interface EmpresaEjemplo {
  clave: string;
  nombre: string;
  mercado: MercadoId;
  iguales: number;
  optimizado: number;
}

export interface Ejemplo {
  hasta: string;
  desde: string;
  empresas: EmpresaEjemplo[];
  medidas: { iguales: Medidas; optimizado: Medidas };
  prueba: Prueba | null;
  /**
   * Cómo se eligió el caso: entre `total` combinaciones de las más grandes, la que más bajó la
   * variación en el año de prueba. En `menos` de ellas Cumbre también se movió menos ese año.
   */
  eleccion: { candidatas: number; total: number; menos: number } | null;
}

export interface Portada {
  hasta: string;
  curvas: Partial<Record<MercadoId, Curva>>;
  ejemplo: Ejemplo | null;
}

/** Todo lo que muestra la portada, calculado con los datos reales de la semana. */
export function calcularPortada(
  datos: RetornosSemanales,
  acciones: readonly AccionInversion[],
): Portada {
  const curvas: Portada["curvas"] = {};
  for (const mercado of MERCADO_IDS) {
    const claves = acciones.filter((a) => a.mercado === mercado).map((a) => a.clave);
    const completas = ultimasCompletas(
      claves.flatMap((c) => (datos.acciones[c] ? [datos.acciones[c]] : [])),
      datos.mercados[mercado],
      SEMANAS_CURVA,
    );
    const curva =
      completas && curvaDiversificacion(completas.series, completas.indice, MAXIMO_CURVA);
    if (curva) curvas[mercado] = curva;
  }
  return { hasta: datos.hasta, curvas, ejemplo: calcularEjemplo(datos, acciones) };
}

/** Todas las formas de elegir `k` elementos de una lista, en orden. */
function combinaciones<T>(lista: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  return lista.flatMap((x, i) => combinaciones(lista.slice(i + 1), k - 1).map((c) => [x, ...c]));
}

/**
 * El caso de la portada (P15): 3 empresas de Chile y 3 de EE.UU. entre las 4 más grandes de cada
 * bolsa. De esas 16 combinaciones se muestra la que más bajó la variación en el año de prueba, que
 * el cálculo no vio: se elige por lo que Cumbre busca (menos vaivén), nunca por lo que ganó, y la
 * página dice cómo se eligió y en cuántas de las otras pasó lo mismo.
 */
function calcularEjemplo(
  datos: RetornosSemanales,
  acciones: readonly AccionInversion[],
): Ejemplo | null {
  const grandes = MERCADO_IDS.map((mercado) =>
    acciones
      .filter((a) => a.mercado === mercado && tieneHistoria(a.clave, datos))
      .sort((a, b) => (b.capitalizacion ?? 0) - (a.capitalizacion ?? 0))
      .slice(0, CANDIDATAS),
  );
  const [chile = [], eeuu = []] = grandes;
  const casos = combinaciones(chile, EMPRESAS_EJEMPLO).flatMap((a) =>
    combinaciones(eeuu, EMPRESAS_EJEMPLO).flatMap((b) => {
      const elegidas = [...a, ...b];
      const cartera = prepararCartera(
        elegidas.map((x) => ({ clave: x.clave, monto: null })),
        datos,
      );
      if (cartera.claves.length !== elegidas.length || !sePuedeOptimizar(cartera)) return [];
      const prueba = probarUltimoAño(cartera, "propio");
      const baja = prueba
        ? prueba.medidas.actual.variacion - prueba.medidas.optimizado.variacion
        : -Infinity;
      return [{ elegidas, cartera, prueba, baja }];
    }),
  );
  if (casos.length === 0) return null;
  const caso = casos.reduce((mejor, c) => (c.baja > mejor.baja ? c : mejor));
  const { elegidas, cartera, prueba } = caso;
  const pesos = optimizar(cartera, "propio");
  return {
    hasta: datos.hasta,
    desde: cartera.fechas[0]!,
    empresas: cartera.claves.map((clave, i) => {
      const accion = elegidas.find((a) => a.clave === clave)!;
      return {
        clave,
        nombre: accion.nombreCorto,
        mercado: accion.mercado,
        iguales: cartera.actual[i]!,
        optimizado: pesos[i]!,
      };
    }),
    medidas: { iguales: medir(cartera, cartera.actual), optimizado: medir(cartera, pesos) },
    prueba,
    eleccion: prueba
      ? {
          candidatas: CANDIDATAS,
          total: casos.length,
          menos: casos.filter((c) => c.baja > 0).length,
        }
      : null,
  };
}
