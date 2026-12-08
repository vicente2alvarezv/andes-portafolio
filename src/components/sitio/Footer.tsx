import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { ANDES_PUBLICO, SITE } from "@/config/site";
import { Marca } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-start md:justify-between md:px-6">
        <div className="flex max-w-md flex-col gap-3">
          <Marca className="size-6" />
          <p className="text-sm text-text-muted">{SITE.avisoLegal}</p>
        </div>
        <nav aria-label="Pie de página" className="flex flex-col text-base md:items-end">
          <Link
            href="/portafolio"
            className="flex min-h-11 items-center text-text-muted hover:text-text"
          >
            Mi portafolio
          </Link>
          <Link
            href="/metodologia"
            className="flex min-h-11 items-center text-text-muted hover:text-text"
          >
            Metodología y fuentes
          </Link>
          <a
            href={ANDES_PUBLICO}
            className="inline-flex min-h-11 items-center gap-1 text-text-muted hover:text-text"
          >
            Andes Screener: qué se movió hoy en la bolsa
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        </nav>
      </div>
    </footer>
  );
}
