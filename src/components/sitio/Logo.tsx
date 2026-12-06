import Link from "next/link";
import { SITE } from "@/config/site";
import { cn } from "@/lib/utils";

/**
 * Marca: el perfil de una cumbre que baja y se aplana, igual que el riesgo al sumar empresas (la
 * curva de la portada).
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
      <span className="titulo text-lg whitespace-nowrap text-text">{SITE.nombre}</span>
    </Link>
  );
}
