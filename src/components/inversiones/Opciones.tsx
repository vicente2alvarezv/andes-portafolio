"use client";

import { cn } from "@/lib/utils";

/** Botones de una sola elección (periodo, tipo de gráfico). Grandes para el dedo. */
export function Opciones<T extends string>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  className,
}: {
  etiqueta: string;
  opciones: readonly { valor: T; nombre: string; titulo?: string }[];
  valor: T;
  alCambiar: (valor: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={cn("inline-flex rounded-lg border border-border bg-bg p-0.5", className)}
    >
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          title={o.titulo}
          onClick={() => alCambiar(o.valor)}
          className={cn(
            "h-11 min-w-11 rounded-md px-3 text-sm font-medium tabular-nums transition-colors",
            o.valor === valor
              ? "bg-surface-3 text-text"
              : "text-text-muted hover:bg-surface-2 hover:text-text",
          )}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );
}
