"use client";

import { useId, type KeyboardEvent, type PointerEvent } from "react";
import { marcasDeEje } from "@/lib/calculos/dolar";
import { cn } from "@/lib/utils";

export type Tono = "neutral" | "primary";

export interface SerieLinea {
  nombre: string;
  valores: readonly number[];
  tono: Tono;
}

const TONOS: Record<Tono, { linea: string; punto: string; relleno: string }> = {
  neutral: { linea: "text-neutral", punto: "bg-neutral", relleno: "var(--neutral)" },
  primary: { linea: "text-primary", punto: "bg-primary", relleno: "var(--accent)" },
};

/** Rango con un poco de aire arriba y abajo, para que las líneas no toquen el borde. */
export function rangoDeLineas(series: readonly SerieLinea[], extra: readonly number[] = []) {
  const todos = [...series.flatMap((s) => s.valores), ...extra];
  const minimo = Math.min(...todos);
  const maximo = Math.max(...todos);
  const aire = (maximo - minimo) * 0.08 || Math.abs(maximo) * 0.01 || 1;
  return [minimo - aire, maximo + aire] as const;
}

/**
 * Líneas que comparten eje y fecha marcada (al estilo de un terminal): se recorre con el dedo, el
 * mouse o las flechas. Quien lo usa controla la posición marcada y muestra la leyenda.
 */
export function GraficoLineas({
  series,
  elegido,
  alElegir,
  formatearEje,
  etiquetasX,
  referencia,
  etiqueta,
  alto = "h-64",
  rango,
  animar = false,
  pulso = false,
}: {
  series: readonly SerieLinea[];
  /** Posición marcada; `null` = ninguna (se marca la última sin línea vertical). */
  elegido: number | null;
  alElegir: (i: number | null) => void;
  /** `paso`: distancia entre dos marcas, para elegir cuántos decimales mostrar. */
  formatearEje: (valor: number, paso: number) => string;
  /** Rótulos bajo el eje (primero, medio, último). */
  etiquetasX: readonly string[];
  /** Línea horizontal punteada, por ejemplo lo invertido al comienzo. */
  referencia?: { valor: number; etiqueta: string };
  /** Para lectores de pantalla. */
  etiqueta: string;
  alto?: string;
  rango?: readonly [number, number];
  /** Dibuja las líneas de izquierda a derecha al aparecer. */
  animar?: boolean;
  /** Un pulso en el último punto: el dato más reciente. */
  pulso?: boolean;
}) {
  const id = useId();
  const n = Math.max(...series.map((s) => s.valores.length));
  const ultimo = n - 1;
  const i = elegido === null ? ultimo : Math.min(elegido, ultimo);
  const [minimo, maximo] =
    rango ?? rangoDeLineas(series, referencia ? [referencia.valor] : undefined);
  const x = (k: number) => (ultimo === 0 ? 100 : (k / ultimo) * 100);
  const y = (v: number) => (1 - (v - minimo) / (maximo - minimo)) * 100;
  const marcas = marcasDeEje(minimo, maximo).filter((m) => m >= minimo && m <= maximo);
  const paso = marcas.length > 1 ? marcas[1]! - marcas[0]! : maximo - minimo;
  const camino = (valores: readonly number[]) =>
    `M${valores.map((v, k) => `${x(k).toFixed(2)},${y(v).toFixed(2)}`).join(" L")}`;

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const parte = (e.clientX - caja.left) / caja.width;
    alElegir(Math.max(0, Math.min(ultimo, Math.round(parte * ultimo))));
  };
  const teclado = (e: KeyboardEvent) => {
    const paso = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!paso) return;
    e.preventDefault();
    alElegir(Math.max(0, Math.min(ultimo, i + paso)));
  };

  return (
    <div>
      <div className={cn("flex gap-2", alto)}>
        <div
          role="application"
          aria-label={`${etiqueta}. Usa las flechas para recorrer las fechas.`}
          tabIndex={0}
          className="relative min-w-0 flex-1 cursor-crosshair touch-pan-y rounded-sm outline-offset-4"
          onPointerMove={mover}
          onPointerDown={mover}
          onPointerLeave={(e) => e.pointerType === "mouse" && alElegir(null)}
          onKeyDown={teclado}
          onBlur={() => alElegir(null)}
        >
          {marcas.map((m) => (
            <span
              key={m}
              aria-hidden="true"
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: `${y(m)}%` }}
            />
          ))}
          {referencia && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-dashed border-text-subtle/60"
              style={{ top: `${y(referencia.valor)}%` }}
            >
              <span className="absolute top-1 left-0 rounded-sm bg-bg/70 px-1 text-2xs text-text-subtle">
                {referencia.etiqueta}
              </span>
            </span>
          )}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className={cn(
              "absolute inset-0 size-full overflow-visible",
              animar && "animate-revelar",
            )}
          >
            <defs>
              {series.map((s, k) => (
                <linearGradient key={s.nombre} id={`${id}-${k}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={TONOS[s.tono].relleno} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={TONOS[s.tono].relleno} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            {series.map((s, k) =>
              // Solo la última serie lleva relleno: es la protagonista y no se tapan entre sí.
              k === series.length - 1 && s.valores.length > 1 ? (
                <path
                  key={`${s.nombre}-relleno`}
                  d={`${camino(s.valores)} L${x(s.valores.length - 1)},100 L0,100 Z`}
                  fill={`url(#${id}-${k})`}
                />
              ) : null,
            )}
            {series.map((s) => (
              <path
                key={s.nombre}
                d={camino(s.valores)}
                className={TONOS[s.tono].linea}
                fill="none"
                stroke="currentColor"
                strokeWidth={s.tono === "primary" ? 2.25 : 1.75}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {elegido !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-text-subtle/60"
              style={{ left: `${x(i)}%` }}
            />
          )}
          {series.map((s) => {
            const v = s.valores[Math.min(i, s.valores.length - 1)];
            if (v === undefined) return null;
            return (
              <span
                key={s.nombre}
                aria-hidden="true"
                className="absolute size-2.5 -translate-1/2"
                style={{ left: `${x(Math.min(i, s.valores.length - 1))}%`, top: `${y(v)}%` }}
              >
                {pulso && elegido === null && (
                  <span
                    className={cn(
                      "absolute inset-0 animate-ping rounded-full opacity-60",
                      TONOS[s.tono].punto,
                    )}
                  />
                )}
                <span
                  className={cn(
                    "absolute inset-0 rounded-full ring-2 ring-surface",
                    TONOS[s.tono].punto,
                  )}
                />
              </span>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className="relative w-16 shrink-0 text-2xs text-text-subtle tabular-nums"
        >
          {marcas.map((m) => (
            <span key={m} className="absolute -translate-y-1/2" style={{ top: `${y(m)}%` }}>
              {formatearEje(m, paso)}
            </span>
          ))}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mt-1.5 flex justify-between pr-18 text-2xs text-text-subtle tabular-nums"
      >
        {etiquetasX.map((t, k) => (
          <span key={`${t}-${k}`}>{t}</span>
        ))}
      </div>
    </div>
  );
}
