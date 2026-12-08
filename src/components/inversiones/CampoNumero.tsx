"use client";

import { useState, type InputHTMLAttributes } from "react";
import { formatearNumero } from "@/lib/format";
import { leerNumero } from "@/lib/inversiones";
import { cn } from "@/lib/utils";

/**
 * Campo para cifras: acepta coma o punto decimal y puntos de miles. Mientras se escribe muestra lo
 * escrito tal cual (así la coma no desaparece); al salir, la cifra queda con el formato chileno.
 */
export function CampoNumero({
  valor,
  alCambiar,
  decimales,
  className,
  ...props
}: {
  valor: number | null;
  alCambiar: (valor: number | null) => void;
  /** Máximo de decimales: 0 para pesos enteros. */
  decimales: number;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const texto = borrador ?? (valor === null ? "" : formatearNumero(valor, decimales));
  return (
    <input
      type="text"
      // "decimal" muestra la coma en el teclado del celular; "numeric" no la tiene en iPhone.
      inputMode="decimal"
      autoComplete="off"
      value={texto}
      onChange={(e) => {
        setBorrador(e.target.value);
        alCambiar(leerNumero(e.target.value, decimales > 0));
      }}
      onBlur={() => setBorrador(null)}
      className={cn(
        "h-11 w-full min-w-0 rounded-md border border-border bg-bg px-3 text-[16px] text-text tabular-nums placeholder:text-sm placeholder:text-text-subtle",
        className,
      )}
      {...props}
    />
  );
}
