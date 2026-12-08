import type { DetalleInversion } from "@/lib/inversiones";

/**
 * Cuánto vale hoy lo que la persona anotó y cuánto ganó o perdió desde que compró. Todo es opcional:
 * con lo que falte, el resultado queda en `null` y no se inventa.
 */

export interface PrecioHoy {
  /** Precio por acción ahora, en la moneda de la acción; `null` si la fuente no lo entregó. */
  precio: number | null;
  /** Las de EE.UU. se pasan a pesos con el dólar de hoy. */
  enDolares: boolean;
}

/** Valor hoy en pesos. Pura. */
export function valorHoy(
  d: DetalleInversion,
  { precio, enDolares }: PrecioHoy,
  dolar: number | null,
): number | null {
  if (d.unidad === "acciones") {
    const aPesos = enDolares ? dolar : 1;
    if (!d.cantidad || precio === null || !aPesos) return null;
    return d.cantidad * precio * aPesos;
  }
  if (d.monto === null) return null;
  // Con precio de compra, el monto es lo que invirtió: hoy vale lo que se movió la acción.
  if (d.precioCompra && precio !== null) return (d.monto * precio) / d.precioCompra;
  return d.monto;
}

export interface Ganancia {
  /** Lo que costó, en pesos. */
  costo: number;
  /** Lo que vale hoy, en pesos. */
  valor: number;
  ganancia: number;
  /** Cuánto se movió el precio desde la compra, en la moneda de la acción. */
  variacion: number;
}

/**
 * Ganancia o pérdida desde la compra. Las de EE.UU. se miden en dólares y se pasan a pesos con el
 * dólar de hoy, porque no sabemos a qué dólar se compraron. `null` sin precio de compra. Pura.
 */
export function gananciaDesdeCompra(
  d: DetalleInversion,
  hoy: PrecioHoy,
  dolar: number | null,
): Ganancia | null {
  if (!d.precioCompra || hoy.precio === null) return null;
  const valor = valorHoy(d, hoy, dolar);
  if (valor === null) return null;
  const variacion = hoy.precio / d.precioCompra - 1;
  const costo = valor / (1 + variacion);
  return { costo, valor, ganancia: valor - costo, variacion };
}

/** Suma de las ganancias de varias posiciones; la variación es sobre lo que costaron. Pura. */
export function sumarGanancias(
  ganancias: readonly (Ganancia | null)[],
): (Omit<Ganancia, "variacion"> & { variacion: number; cuantas: number }) | null {
  const conDato = ganancias.filter((g): g is Ganancia => g !== null);
  if (conDato.length === 0) return null;
  const costo = conDato.reduce((s, g) => s + g.costo, 0);
  const valor = conDato.reduce((s, g) => s + g.valor, 0);
  return {
    costo,
    valor,
    ganancia: valor - costo,
    variacion: costo > 0 ? valor / costo - 1 : 0,
    cuantas: conDato.length,
  };
}
