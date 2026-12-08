"use client";

import { useMemo, type ReactNode } from "react";
import {
  prepararCartera,
  sePuedeOptimizar,
  type Posicion,
} from "@/lib/calculos/analisis-inversiones";
import { formatearFecha } from "@/lib/format";
import { LineaMercado } from "./LineaMercado";
import type { Elegida } from "./MisInversiones";
import { PortafolioOptimizado } from "./PortafolioOptimizado";
import type { Retornos } from "./useRetornos";
import type { EstadoVelas } from "./useVelas";

/**
 * Arma la página de un portafolio: arriba el antes y después (sin pedir otro clic), después la lista
 * de acciones (`children`), los gráficos diarios (`graficos`) y el CAPM.
 */
export function Optimizador({
  nombre,
  elegidas,
  retornos,
  velas,
  graficos,
  children,
}: {
  nombre: string;
  elegidas: readonly Elegida[];
  retornos: Retornos;
  velas: EstadoVelas;
  graficos: ReactNode;
  children: ReactNode;
}) {
  const { datos, reintentar } = retornos;
  // Los precios se refrescan cada rato; el cálculo solo depende de las acciones y de cuánto vale
  // cada una (redondeado a mil pesos, para no recalcular por cada peso que se mueva).
  const posiciones = JSON.stringify(
    elegidas.map((e) => ({
      clave: e.inversion.clave,
      monto: e.valor === null ? null : Math.max(1, Math.round(e.valor / 1000)) * 1000,
    })),
  );
  const cartera = useMemo(
    () =>
      typeof datos === "string"
        ? null
        : prepararCartera(JSON.parse(posiciones) as Posicion[], datos),
    [datos, posiciones],
  );
  const nombreDe = (clave: string) =>
    elegidas.find((e) => e.inversion.clave === clave)?.accion.nombreCorto ?? clave;
  const posible = cartera !== null && sePuedeOptimizar(cartera);

  return (
    <div className="flex flex-col gap-5">
      {datos === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-sm text-text-muted">
            La fuente no entregó la historia de los precios.
          </p>
          <button
            type="button"
            onClick={reintentar}
            className="inline-flex h-11 items-center rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface-2"
          >
            Reintentar
          </button>
        </div>
      ) : datos === "cargando" ? (
        elegidas.length >= 2 && (
          <div
            aria-busy="true"
            aria-label="Calculando tu portafolio optimizado"
            className="h-96 animate-pulse rounded-2xl bg-surface-2"
          />
        )
      ) : cartera && posible ? (
        <PortafolioOptimizado
          cartera={cartera}
          nombre={nombre}
          total={elegidas
            .filter((e) => cartera.claves.includes(e.inversion.clave))
            .reduce((s, e) => s + Math.round(e.valor ?? 0), 0)}
          nombreDe={nombreDe}
          velas={velas}
        />
      ) : (
        cartera && (
          <p className="rounded-lg border border-border bg-surface px-4 py-3 text-md text-text-muted">
            {cartera.claves.length < 2
              ? "Agrega otra acción con al menos un año en la bolsa y te mostramos tu portafolio optimizado."
              : "Estas acciones no tienen un año de historia en común, así que no se pueden optimizar juntas."}
          </p>
        )
      )}
      {children}
      {cartera && cartera.nuevas.length > 0 && (
        <p className="text-sm text-text-muted">
          El cálculo no incluye a {cartera.nuevas.map(nombreDe).join(", ")}: menos de un año en la
          bolsa o le faltan precios.
        </p>
      )}
      {graficos}
      {cartera && typeof datos !== "string" && cartera.claves.length > 0 && (
        <>
          <LineaMercado claves={cartera.claves} datos={datos} nombreDe={nombreDe} />
          <p className="text-xs text-text-subtle">
            Calculado con precios semanales de Yahoo Finance hasta el {formatearFecha(datos.hasta)}.
            Describe lo que ya pasó: no proyecta rentabilidades ni recomienda comprar o vender.
          </p>
        </>
      )}
    </div>
  );
}
