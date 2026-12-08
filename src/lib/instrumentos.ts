import { MERCADOS } from "@/config/mercados";
import { ANDES_PUBLICO } from "@/config/site";
import type { AccionInversion } from "@/lib/andes";
import type { FondoInversion } from "@/lib/calculos/fondos";
import { enlaceYahoo } from "@/config/enlaces";

/** Lo que se puede poner en un portafolio: una acción de Chile o EE.UU., o un fondo mutuo chileno. */
export type Instrumento = AccionInversion | FondoInversion;

export const esFondo = (i: Instrumento): i is FondoInversion => "run" in i;

export const monedaDe = (i: Instrumento): "CLP" | "USD" =>
  esFondo(i) ? i.moneda : MERCADOS[i.mercado].moneda;

export const enDolares = (i: Instrumento) => monedaDe(i) === "USD";

/** Segunda línea: `SQM-B · Chile` o `Fondo mutuo · BTG Pactual`. */
export const detalleDe = (i: Instrumento) =>
  esFondo(i)
    ? ["Fondo mutuo", i.administradora].filter(Boolean).join(" · ")
    : `${i.ticker} · ${MERCADOS[i.mercado].nombre}`;

/** Dónde ver más: la ficha del fondo en Andes Screener o la acción en Yahoo Finance. */
export const enlaceDe = (i: Instrumento) =>
  esFondo(i) ? `${ANDES_PUBLICO}/fondos/${i.run}` : enlaceYahoo(i.simbolo);
