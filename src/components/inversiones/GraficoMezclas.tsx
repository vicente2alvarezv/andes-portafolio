"use client";

import { useState } from "react";
import { claseVariacion } from "@/components/mercado/Variacion";
import {
  barrasCierreACierre,
  inicioPeriodo,
  resumirVelas,
  velasPortafolio,
  type PaqueteVelas,
  type Periodo,
} from "@/lib/calculos/velas";
import {
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
  formatearVariacion,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { fechaCorta, GraficoVelas, rangoDeVelas } from "./GraficoVelas";
import { Opciones } from "./Opciones";
import { PantallaCompleta } from "./PantallaCompleta";
import type { EstadoVelas } from "./useVelas";
import { OPCIONES_PERIODO } from "./VelasAcciones";

/** `$2.150.000` → `2,15 M` para el eje. */
const pesosCortos = (v: number) =>
  v >= 1e6 ? `${formatearNumero(v / 1e6, 2)} M` : formatearNumero(v, v >= 1000 ? 0 : 2);

interface PropsMezclas {
  paquete: PaqueteVelas;
  claves: readonly string[];
  mezclas: readonly { nombre: string; pesos: readonly number[]; clase: string }[];
  total: number;
  nombreDe: (clave: string) => string;
}

function Mezclas({
  grande = false,
  periodoInicial = "1A",
  ...props
}: PropsMezclas & {
  /** A pantalla completa: un gráfico bajo el otro, altos y con la cruz de precio. */
  grande?: boolean;
  periodoInicial?: Periodo;
}) {
  const { paquete, claves, mezclas, total, nombreDe } = props;
  const [periodo, setPeriodo] = useState<Periodo>(periodoInicial);
  const [indice, setIndice] = useState<number | null>(null);
  const desde = inicioPeriodo(paquete.fechas, periodo);
  // Sin montos, se parte de 1 y se muestra cuánto cambió en %.
  const inicial = total > 0 ? total : 1;
  const series = mezclas.map((m) => ({
    ...m,
    resultado: velasPortafolio(
      paquete,
      claves.map((clave, i) => ({ clave, peso: m.pesos[i]! })),
      desde,
      inicial,
    ),
  }));
  const listas = series.flatMap((s) =>
    s.resultado ? [{ ...s, velas: barrasCierreACierre(s.resultado.velas) }] : [],
  );
  if (listas.length < series.length) {
    return (
      <p className="text-sm text-text-muted">
        No hay precios diarios en común para dibujar las dos mezclas.
      </p>
    );
  }
  const todas = listas.flatMap((s) => s.velas);
  const rango = rangoDeVelas(todas);
  const formatear =
    total > 0
      ? (v: number) => formatearPrecio(v, "CLP", 0)
      : (v: number) => formatearVariacion(v - 1, 1);
  const formatearEje = total > 0 ? pesosCortos : (v: number) => formatearPorcentaje(v - 1, 0);
  const fuera = series[0]!.resultado!.fuera;

  return (
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          {!grande && (
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-md font-semibold text-text">Las dos mezclas, día a día</h3>
              <PantallaCompleta
                titulo="Las dos mezclas, día a día"
                etiquetaBoton="Ampliar las dos mezclas"
              >
                {() => <Mezclas {...props} grande periodoInicial={periodo} />}
              </PantallaCompleta>
            </div>
          )}
          <p className={cn("text-text-muted", grande ? "text-md" : "mt-0.5 text-sm")}>
            {total > 0
              ? `Si hubieras puesto tus ${formatearPrecio(total, "CLP", 0)} el ${fechaCorta(listas[0]!.velas[0]!.fecha)}, repartidos de cada forma. No es lo que ganaste ni perdiste tú: eso depende de cuándo compraste.`
              : `Cuánto subió o bajó cada mezcla desde el ${fechaCorta(listas[0]!.velas[0]!.fecha)}.`}
          </p>
        </div>
        <Opciones
          etiqueta="Periodo de las dos mezclas"
          opciones={OPCIONES_PERIODO}
          valor={periodo}
          alCambiar={setPeriodo}
        />
      </div>
      <div className={cn("grid gap-5", !grande && "@2xl:grid-cols-2")}>
        {listas.map((s) => {
          const resumen = resumirVelas(s.velas)!;
          return (
            <figure
              key={s.nombre}
              className={cn(
                "min-w-0",
                grande && "rounded-xl border border-border bg-surface p-3 md:p-4",
              )}
            >
              <figcaption
                className={cn(
                  "flex flex-wrap items-baseline justify-between gap-x-3",
                  grande ? "text-md" : "text-sm",
                )}
              >
                <span className="flex items-center gap-2 font-semibold text-text">
                  <span aria-hidden="true" className={cn("h-2 w-5 rounded-r-sm", s.clase)} />
                  {s.nombre}
                </span>
                <span className="text-text-muted tabular-nums">
                  <span className={cn("font-medium", claseVariacion(resumen.cambio))}>
                    {formatearVariacion(resumen.cambio, 1)}
                  </span>
                  {" · "}peor caída {formatearPorcentaje(resumen.peorCaida, 1)}
                </span>
              </figcaption>
              <GraficoVelas
                velas={s.velas}
                tipo="velas"
                rango={rango}
                indice={indice}
                alCambiarIndice={setIndice}
                formatear={formatear}
                formatearEje={formatearEje}
                etiqueta={`${s.nombre}: valor diario del portafolio${grande ? ", en grande" : ""}`}
                alto={grande ? "h-[max(15rem,34dvh)]" : "h-52"}
                soloCierre
                grande={grande}
              />
            </figure>
          );
        })}
      </div>
      <p className="text-xs text-text-subtle">
        Los mismos pesos de hoy aplicados hacia atrás, sin rebalancear y en pesos chilenos (las
        acciones de EE.UU. con el dólar de cada día). Cada barra va del cierre anterior al cierre
        del día: verde si subió y roja si bajó. Un portafolio no tiene máximo ni mínimo diario
        confiable, porque cada acción los toca a distinta hora y Santiago y Nueva York no abren
        juntas.
        {fuera.length > 0 && ` Sin precios diarios: ${fuera.map(nombreDe).join(", ")}.`}
      </p>
    </div>
  );
}

/** Valor diario de la mezcla actual y la optimizada, a la misma escala y con la misma fecha marcada. */
export function GraficoMezclas({
  velas,
  ...props
}: {
  velas: EstadoVelas;
  claves: readonly string[];
  mezclas: readonly { nombre: string; pesos: readonly number[]; clase: string }[];
  total: number;
  nombreDe: (clave: string) => string;
}) {
  if (velas === "cargando") {
    return (
      <div
        aria-busy="true"
        aria-label="Cargando los precios diarios"
        className="h-64 animate-pulse rounded-lg bg-surface-2"
      />
    );
  }
  if (velas === "error") {
    return (
      <p className="text-sm text-text-muted">
        Andes Screener no entregó los precios diarios: el gráfico de las dos mezclas no se puede
        dibujar ahora.
      </p>
    );
  }
  return <Mezclas paquete={velas} {...props} />;
}
