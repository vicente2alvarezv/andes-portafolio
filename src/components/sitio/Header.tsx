import { ArrowUpRight, BriefcaseBusiness } from "lucide-react";
import Link from "next/link";
import { RUTA_GUIA } from "@/config/mercados";
import { ANDES_PUBLICO } from "@/config/site";
import { Logo } from "./Logo";

const ENLACE =
  "flex min-h-11 items-center gap-1 rounded-md px-3 text-base font-medium text-text-muted transition-colors hover:text-text";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/80 backdrop-blur-md supports-[backdrop-filter]:bg-bg/65">
      <div className="mx-auto flex h-(--header-height) max-w-6xl items-center gap-2 px-4 md:px-6">
        <Logo />
        <nav aria-label="Principal" className="ml-6 hidden items-center md:flex">
          <Link href="/#como-funciona" className={ENLACE}>
            Cómo funciona
          </Link>
          <Link href="/metodologia" className={ENLACE}>
            Metodología
          </Link>
          <a href={ANDES_PUBLICO} className={ENLACE}>
            Andes Screener
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link href="/portafolio" className={`${ENLACE} max-sm:hidden`}>
            Mi portafolio
          </Link>
          {/* En el celular no cabe el texto: el mismo enlace, como ícono (quien vuelve busca esto). */}
          <Link
            href="/portafolio"
            aria-label="Mi portafolio"
            className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-2 hover:text-text sm:hidden"
          >
            <BriefcaseBusiness aria-hidden="true" className="size-5" />
          </Link>
          <Link
            href={RUTA_GUIA}
            className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-base font-semibold whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Empezar
          </Link>
        </div>
      </div>
    </header>
  );
}
