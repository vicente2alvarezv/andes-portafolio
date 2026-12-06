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

function calcularEjemplo(
  datos: RetornosSemanales,
  acciones: readonly AccionInversion[],
): Ejemplo | null {
  const elegidas = MERCADO_IDS.flatMap((mercado) =>
    acciones
      .filter((a) => a.mercado === mercado && tieneHistoria(a.clave, datos))
      .sort((a, b) => (b.capitalizacion ?? 0) - (a.capitalizacion ?? 0))
      .slice(0, EMPRESAS_EJEMPLO),
  );
  const cartera = prepararCartera(
    elegidas.map((a) => ({ clave: a.clave, monto: null })),
    datos,
  );
  if (!sePuedeOptimizar(cartera)) return null;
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
    prueba: probarUltimoAño(cartera, "propio"),
  };
}
