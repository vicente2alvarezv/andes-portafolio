"use client";

import { useId, useState } from "react";
import { MERCADOS, type MercadoId } from "@/config/mercados";
import type { Curva } from "@/lib/calculos/diversificacion";
import { marcasDeEje } from "@/lib/calculos/dolar";
import { formatearPorcentaje } from "@/lib/format";
import { cn } from "@/lib/utils";

const ANCHO = 600;
const ALTO = 300;
const MARGEN = { arriba: 16, derecha: 12, abajo: 40, izquierda: 56 };

/**
 * Qué parte del riesgo es propia de las empresas. Se reparte la varianza, que sí se suma (los
 * riesgos no): así las dos partes dan 100%.
 */
const partePropia = (riesgo: number, piso: number) =>
  riesgo > 0 ? Math.max(0, 1 - piso ** 2 / riesgo ** 2) : 0;

/**
 * Riesgo típico de un portafolio en partes iguales según cuántas empresas tenga. La franja de arriba es
 * el riesgo propio, que se diluye; la de abajo, el del mercado, que se queda.
 */
export function CurvaRiesgo({ curvas }: { curvas: Partial<Record<MercadoId, Curva>> }) {
  const mercados = (Object.keys(curvas) as MercadoId[]).filter((m) => curvas[m]);
  const [mercado, setMercado] = useState<MercadoId>(mercados[0] ?? "chile");
  const [cantidad, setCantidad] = useState(1);
  const idDeslizador = useId();
  const curva = curvas[mercado];
  if (!curva) return null;

  const { riesgos, piso } = curva;
  const maximo = Math.max(...riesgos) * 1.08;
  const marcas = marcasDeEje(0, maximo * 100, 4)
    .map((m) => m / 100)
    .filter((m) => m <= maximo);
  const x = (n: number) =>
    MARGEN.izquierda +
    ((n - 1) / (riesgos.length - 1)) * (ANCHO - MARGEN.izquierda - MARGEN.derecha);
  const y = (v: number) => MARGEN.arriba + (1 - v / maximo) * (ALTO - MARGEN.arriba - MARGEN.abajo);
  const linea = riesgos.map((r, k) => `${k ? "L" : "M"}${x(k + 1)},${y(r)}`).join("");
  const franjaPropia = `${linea}L${x(riesgos.length)},${y(piso)}L${x(1)},${y(piso)}Z`;
  const elegido = riesgos[Math.min(cantidad, riesgos.length) - 1]!;
  const n = Math.min(cantidad, riesgos.length);

  return (
    <div className="flex flex-col gap-5">
      {mercados.length > 1 && (
        <div
          role="group"
          aria-label="Bolsa"
          className="flex gap-1 self-start rounded-full bg-surface-2 p-1"
        >
          {mercados.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === mercado}
              onClick={() => setMercado(m)}
              className={cn(
                "h-9 rounded-full px-4 text-base font-medium transition-colors",
                m === mercado
                  ? "bg-surface text-text shadow-sm"
                  : "text-text-muted hover:text-text",
              )}
            >
              {MERCADOS[m].nombre}
            </button>
          ))}
        </div>
      )}

      <dl aria-live="polite" className="grid grid-cols-3 gap-3">
        {[
          { etiqueta: "Riesgo al año", valor: elegido, clase: "text-text" },
          {
            etiqueta: "Parte propia",
            valor: partePropia(elegido, piso),
            clase: "text-primary",
          },
          {
            etiqueta: "Parte del mercado",
            valor: 1 - partePropia(elegido, piso),
            clase: "text-text-muted",
          },
        ].map((d) => (
          <div key={d.etiqueta} className="flex flex-col gap-0.5">
            <dt className="text-sm text-text-muted">{d.etiqueta}</dt>
            <dd className={cn("titulo text-3xl tabular-nums md:text-4xl", d.clase)}>
              {formatearPorcentaje(d.valor, 0)}
            </dd>
          </div>
        ))}
      </dl>

      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        role="img"
        aria-label={`Riesgo de un portafolio en partes iguales: ${formatearPorcentaje(riesgos[0]!, 0)} con una empresa, ${formatearPorcentaje(riesgos.at(-1)!, 0)} con ${riesgos.length}. El piso del mercado es ${formatearPorcentaje(piso, 0)}.`}
        className="w-full overflow-visible"
      >
        {marcas.map((m) => (
          <g key={m}>
            <line
              x1={MARGEN.izquierda}
              x2={ANCHO - MARGEN.derecha}
              y1={y(m)}
              y2={y(m)}
              className="stroke-border"
              strokeWidth="1"
            />
            <text
              x={MARGEN.izquierda - 8}
              y={y(m)}
              dy="0.35em"
              textAnchor="end"
              className="fill-text-subtle text-[19px] tabular-nums"
            >
              {formatearPorcentaje(m, 0)}
            </text>
          </g>
        ))}
        {/* Riesgo del mercado: el rectángulo bajo el piso. */}
        <rect
          x={x(1)}
          y={y(piso)}
          width={x(riesgos.length) - x(1)}
          height={y(0) - y(piso)}
          className="fill-text/6"
        />
        <path d={franjaPropia} className="fill-primary/14" />
        <line
          x1={x(1)}
          x2={x(riesgos.length)}
          y1={y(piso)}
          y2={y(piso)}
          strokeDasharray="5 5"
          strokeWidth="1.5"
          className="stroke-text-muted"
        />
        <text
          x={x(riesgos.length)}
          y={y(piso) + 26}
          textAnchor="end"
          className="fill-text-muted text-[19px] font-medium"
        >
          Piso: el riesgo del mercado
        </text>
        <path
          d={linea}
          fill="none"
          strokeWidth="2.5"
          strokeLinejoin="round"
          className="stroke-primary"
        />
        <line
          x1={x(n)}
          x2={x(n)}
          y1={y(elegido)}
          y2={y(0)}
          strokeWidth="1"
          className="stroke-text-subtle"
        />
        <circle
          cx={x(n)}
          cy={y(elegido)}
          r="7"
          strokeWidth="3"
          className="fill-primary stroke-bg"
        />
        {[1, 5, 10, 15, 20]
          .filter((k) => k <= riesgos.length)
          .map((k) => (
            <text
              key={k}
              x={x(k)}
              y={ALTO - 8}
              textAnchor="middle"
              className="fill-text-subtle text-[19px] tabular-nums"
            >
              {k}
            </text>
          ))}
      </svg>

      <div className="flex flex-col gap-2">
        <label htmlFor={idDeslizador} className="flex justify-between text-base text-text-muted">
          <span>Cantidad de empresas</span>
          <span className="font-semibold text-text tabular-nums">{n}</span>
        </label>
        <input
          id={idDeslizador}
          type="range"
          min={1}
          max={riesgos.length}
          value={n}
          onChange={(e) => setCantidad(Number(e.target.value))}
          className="h-11 w-full cursor-pointer accent-(--accent)"
        />
        <p className="text-sm text-text-subtle">
          Riesgo típico de todas las combinaciones posibles entre {curva.acciones} acciones de{" "}
          {MERCADOS[mercado].nombre === "Chile" ? "la bolsa chilena" : "la bolsa de EE.UU."}, con
          sus últimas {curva.semanas} semanas. El índice completo varió{" "}
          {formatearPorcentaje(curva.indice, 0)} al año en el mismo periodo.
        </p>
      </div>
    </div>
  );
}
