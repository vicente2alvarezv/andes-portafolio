import Link from "next/link";
import { ESTILOS } from "@/config/estilos";
import { cn } from "@/lib/utils";

/**
 * Marca: una cordillera que baja y se aplana, igual que el riesgo al sumar empresas (la curva de la
 * portada). Mientras se elige el nombre, cada dirección muestra el suyo.
 */
export function Marca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="28" height="28" rx="8" className="fill-primary" />
      <path
        d="M5 20.5 9.5 8l4 7.5 3-4 6.5 9"
        fill="none"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5" aria-label="Ir al inicio">
      <Marca />
      {ESTILOS.map((e, i) => (
        <span
          key={e.id}
          data-nombre={e.id}
          className={cn(
            "titulo text-lg whitespace-nowrap text-text",
            // Sin estilo elegido se ve el primero; con estilo, solo el suyo (ver globals.css).
            i > 0 && "hidden",
          )}
        >
          {e.nombre}
        </span>
      ))}
    </Link>
  );
}
