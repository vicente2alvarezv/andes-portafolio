"use client";

import { useState } from "react";
import { Variacion } from "@/components/mercado/Variacion";
import { MERCADOS } from "@/config/mercados";
import {
  inicioPeriodo,
  NOMBRE_PERIODO,
  PERIODOS,
  resumirVelas,
  velasDeAccion,
  type PaqueteVelas,
  type Periodo,
  type Vela,
} from "@/lib/calculos/velas";
import { formatearNumero, formatearPrecio } from "@/lib/format";
import { fechaCorta, GraficoVelas, rangoDeVelas, type TipoGrafico } from "./GraficoVelas";
import type { Elegida } from "./MisInversiones";
import { Opciones } from "./Opciones";
import type { VelasDiarias } from "./useVelas";

export const OPCIONES_PERIODO = (Object.keys(PERIODOS) as Periodo[]).map((p) => ({
  valor: p,
  nombre: p,
  titulo: NOMBRE_PERIODO[p],
}));

const OPCIONES_TIPO: { valor: TipoGrafico; nombre: string }[] = [
  { valor: "velas", nombre: "Velas" },
  { valor: "barras", nombre: "Barras" },
];

/** Decimales de un precio según su tamaño: pesos enteros, centavos de dólar. */
const decimalesDe = (valor: number) => (Math.abs(valor) >= 1000 ? 0 : 2);

/**
 * Rango del eje con el precio de compra adentro, si no queda tan lejos que aplaste las velas (hasta
 * media altura más arriba o abajo).
 */
function rangoConCompra(velas: readonly Vela[], compra: number | null): [number, number] {
  const [minimo, maximo] = rangoDeVelas(velas);
  if (compra === null) return [minimo, maximo];
  const margen = (maximo - minimo) / 2;
  if (compra < minimo - margen || compra > maximo + margen) return [minimo, maximo];
  return [Math.min(minimo, compra), Math.max(maximo, compra)];
}

function Tarjeta({
  elegida: { accion, inversion, ganancia },
  paquete,
  desde,
  tipo,
  periodo,
}: {
  elegida: Elegida;
  paquete: PaqueteVelas;
  desde: number;
  tipo: TipoGrafico;
  periodo: Periodo;
}) {
  const moneda = MERCADOS[accion.mercado].moneda;
  const velas = velasDeAccion(paquete, accion.clave, desde);
  const resumen = resumirVelas(velas);
  const compra = inversion.precioCompra ?? null;
  return (
    <article
      aria-label={accion.nombreCorto}
      className="w-[86%] shrink-0 snap-start rounded-xl border border-border bg-surface p-4 only:w-full md:w-auto"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-md font-semibold text-text">{accion.nombreCorto}</h3>
          <p className="truncate text-xs text-text-muted">
            {accion.ticker} · {MERCADOS[accion.mercado].nombre}
          </p>
        </div>
        {resumen && (
          <p className="shrink-0 text-right tabular-nums">
            <span className="block text-md font-semibold text-text">
              {formatearPrecio(velas.at(-1)!.cierre, moneda, decimalesDe(velas.at(-1)!.cierre))}
            </span>
            <span className="text-sm">
              <Variacion valor={resumen.cambio} />
              <span className="text-text-subtle"> en {periodo}</span>
            </span>
            {ganancia && (
              <span className="block text-sm">
                <Variacion valor={ganancia.variacion} />
                <span className="text-text-subtle"> desde tu compra</span>
              </span>
            )}
          </p>
        )}
      </header>
      {velas.length > 1 ? (
        <div className="mt-2">
          <GraficoVelas
            velas={velas}
            tipo={tipo}
            rango={rangoConCompra(velas, compra)}
            referencia={
              compra === null
                ? undefined
                : {
                    valor: compra,
                    etiqueta: `Tu compra ${formatearPrecio(compra, moneda, decimalesDe(compra))}`,
                  }
            }
            formatear={(v) => formatearPrecio(v, moneda, decimalesDe(v))}
            formatearEje={(v) => formatearNumero(v, decimalesDe(v))}
            etiqueta={`${tipo === "velas" ? "Velas" : "Barras"} diarias de ${accion.nombreCorto} desde el ${fechaCorta(velas[0]!.fecha)}`}
          />
        </div>
      ) : (
        <p className="mt-4 text-sm text-text-muted">
          Andes Screener no tiene precios diarios de esta acción en este periodo.
        </p>
      )}
    </article>
  );
}

/** Un gráfico diario por acción, con los mismos controles para todos (small multiples). */
export function VelasAcciones({
  elegidas,
  velas: { datos, reintentar },
}: {
  elegidas: readonly Elegida[];
  velas: VelasDiarias;
}) {
  const [periodo, setPeriodo] = useState<Periodo>("3M");
  const [tipo, setTipo] = useState<TipoGrafico>("velas");
  return (
    <section aria-labelledby="velas-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="velas-titulo" className="text-xl font-semibold tracking-tight text-text">
            Tus acciones, día a día
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Apertura, máximo, mínimo y cierre de cada día, con dividendos. Abajo, cuántas acciones
            se transaron.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Opciones
            etiqueta="Periodo"
            opciones={OPCIONES_PERIODO}
            valor={periodo}
            alCambiar={setPeriodo}
          />
          <Opciones
            etiqueta="Tipo de gráfico"
            opciones={OPCIONES_TIPO}
            valor={tipo}
            alCambiar={setTipo}
          />
        </div>
      </div>
      {datos === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-sm text-text-muted">Andes Screener no entregó los precios diarios.</p>
          <button
            type="button"
            onClick={reintentar}
            className="inline-flex h-11 items-center rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface-2"
          >
            Reintentar
          </button>
        </div>
      ) : datos === "cargando" ? (
        <div
          aria-busy="true"
          aria-label="Cargando los precios diarios"
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {elegidas.slice(0, 3).map((e) => (
            <div key={e.inversion.clave} className="h-72 animate-pulse rounded-xl bg-surface-2" />
          ))}
        </div>
      ) : (
        <>
          <div
            // En celular se desliza de lado, una tarjeta a la vez; en pantallas grandes, grilla.
            className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 xl:grid-cols-3"
          >
            {elegidas.map((e) => (
              <Tarjeta
                key={e.inversion.clave}
                elegida={e}
                paquete={datos}
                desde={inicioPeriodo(datos.fechas, periodo)}
                tipo={tipo}
                periodo={periodo}
              />
            ))}
          </div>
          {elegidas.length > 1 && (
            <p className="text-xs text-text-subtle md:hidden">
              Desliza de lado para ver las {elegidas.length}.
            </p>
          )}
          <p className="text-xs text-text-subtle">
            Precios diarios de Yahoo Finance vía Andes Screener, hasta el {fechaCorta(datos.hasta)}.
            Si un día viene solo con el cierre (una raya), es porque la fuente no entregó una vela
            confiable: no la completamos. Cuando eso pasa en la mayoría de los días (hoy, casi todas
            las de Chile), se dibuja una línea con los cierres.
          </p>
        </>
      )}
    </section>
  );
}
