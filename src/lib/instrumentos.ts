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

/** Un fondo que transa en bolsa como una acción (Andes lo marca con `tipo: "etf"`). */
export const esEtf = (i: Instrumento): boolean =>
  !esFondo(i) && (i.tipo === "etf" || /^etf\b/i.test(i.sector));

/** Busca multiplicar (o invertir) el movimiento de cada día de otra cosa. */
export const esApalancado = (i: Instrumento) =>
  !esFondo(i) &&
  esEtf(i) &&
  /apalancad|inverso|\b[23]x\b/i.test(`${i.sector} ${i.nombre} ${i.nombreCorto}`);

/** Segunda línea: `SQM-B · Chile`, `NVDL · ETF apalancado` o `Fondo mutuo · BTG Pactual`. */
export const detalleDe = (i: Instrumento) =>
  esFondo(i)
    ? ["Fondo mutuo", i.administradora].filter(Boolean).join(" · ")
    : esEtf(i)
      ? // Todos los ETFs son de EE.UU.: sin el país, la línea cabe en un celular.
        `${i.ticker} · ${/^etf\b/i.test(i.sector) ? i.sector : "ETF"}`
      : `${i.ticker} · ${MERCADOS[i.mercado].nombre}`;

/** Lo que encuentra cada uno en el buscador además de su nombre: "etf" y su tipo. */
export const etiquetasDe = (i: Instrumento) =>
  esFondo(i) ? "fondo mutuo" : esEtf(i) ? `etf ${i.sector}` : "";

/** Dónde ver más: la ficha del fondo en Andes Screener o la acción en Yahoo Finance. */
export const enlaceDe = (i: Instrumento) =>
  esFondo(i) ? `${ANDES_PUBLICO}/fondos/${i.run}` : enlaceYahoo(i.simbolo);
