"use client";

import { useState } from "react";
import { GraficoLineas } from "@/components/graficos/GraficoLineas";
import { fechaCorta } from "@/components/inversiones/GraficoVelas";
import { claseVariacion } from "@/components/mercado/Variacion";
import type { Recorrido } from "@/lib/calculos/recorrido";
import { formatearNumero, formatearPrecio, formatearVariacion } from "@/lib/format";
import { cn } from "@/lib/utils";

const pesos = (v: number) => formatearPrecio(v, "CLP", 0);
/** `1.084.000` → `1,08 M` para el eje. */
const pesosCortos = (v: number) => `${formatearNumero(v / 1e6, 2, 2)} M`;

/** El caso de la portada en grande: las dos mezclas día a día, con la fecha que se toca. */
export function GraficoCaso({ recorrido }: { recorrido: Recorrido }) {
  const [elegido, setElegido] = useState<number | null>(null);
  const { fechas, iguales, optimizado, inicial } = recorrido;
  const i = elegido ?? fechas.length - 1;
  const diferencia = optimizado[i]! - iguales[i]!;
  const filas = [
    { nombre: "Partes iguales", valor: iguales[i]!, punto: "bg-neutral" },
    { nombre: "Optimizado", valor: optimizado[i]!, punto: "bg-primary" },
  ];
  return (
    <div>
      <div
        aria-live="polite"
        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      >
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 tabular-nums sm:flex sm:gap-8">
          {filas.map((f) => (
            <div key={f.nombre}>
              <dt className="flex items-center gap-2 text-sm text-text-muted">
                <span aria-hidden="true" className={cn("h-1 w-4 rounded-full", f.punto)} />
                {f.nombre}
              </dt>
              <dd className="titulo text-2xl text-text md:text-3xl">{pesos(f.valor)}</dd>
              <dd className={cn("text-sm font-medium", claseVariacion(f.valor / inicial - 1))}>
                {formatearVariacion(f.valor / inicial - 1, 1)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-text-muted tabular-nums sm:text-right">
          <span className="block">{fechaCorta(fechas[i]!)}</span>
          Diferencia{" "}
          <span className={cn("font-semibold", claseVariacion(diferencia / inicial))}>
            {diferencia < 0 ? "−" : "+"}
            {pesos(Math.abs(diferencia))}
          </span>
        </p>
      </div>
      <div className="mt-4">
        <GraficoLineas
          series={[
            { nombre: "Partes iguales", valores: iguales, tono: "neutral" },
            { nombre: "Optimizado", valores: optimizado, tono: "primary" },
          ]}
          elegido={elegido}
          alElegir={setElegido}
          formatearEje={pesosCortos}
          etiquetasX={[
            fechaCorta(fechas[0]!),
            fechaCorta(fechas[Math.floor((fechas.length - 1) / 2)]!),
            fechaCorta(fechas.at(-1)!),
          ]}
          referencia={{ valor: inicial, etiqueta: `Invertido: ${pesos(inicial)}` }}
          etiqueta="Valor diario de las dos mezclas en el último año"
          alto="h-64 md:h-80"
          animar
        />
      </div>
    </div>
  );
}
