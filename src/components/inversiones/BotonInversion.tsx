"use client";

import { Check, Plus } from "lucide-react";
import { cambiarInversion, portafolioActivo, type ClaveInversion } from "@/lib/inversiones";
import { cn } from "@/lib/utils";
import { usePortafolios } from "./usePortafolios";

/** Agrega o quita una acción o un fondo del portafolio que se está usando. Con `largo` dice dónde. */
export function BotonInversion({
  clave,
  nombre,
  largo = false,
}: {
  clave: ClaveInversion;
  /** Para lectores de pantalla: el ticker de la acción o el nombre del fondo. */
  nombre: string;
  largo?: boolean;
}) {
  const portafolios = usePortafolios();
  const agregada =
    portafolios !== null &&
    portafolioActivo(portafolios).inversiones.some((i) => i.clave === clave);
  const Icono = agregada ? Check : Plus;
  const texto = largo
    ? agregada
      ? "En tu portafolio · Quitar"
      : "Agregar a tu portafolio"
    : agregada
      ? "Agregada"
      : "Agregar";
  return (
    <button
      type="button"
      aria-label={
        largo ? undefined : `${nombre}: ${agregada ? "quitar de" : "agregar a"} tu portafolio`
      }
      onClick={() => cambiarInversion(clave)}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors",
        agregada
          ? "border border-border-strong text-text hover:bg-surface-2"
          : "bg-primary text-primary-foreground hover:bg-primary/90",
      )}
    >
      <Icono aria-hidden="true" className="size-4" strokeWidth={2.5} />
      {texto}
    </button>
  );
}
