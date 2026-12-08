"use client";

import { Maximize2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Un botón que abre su contenido a pantalla completa (un `<dialog>` modal: Esc o la X lo cierran).
 * El contenido se arma recién al abrir, para no dibujar dos veces cada gráfico.
 */
export function PantallaCompleta({
  titulo,
  subtitulo,
  etiquetaBoton,
  compacto = false,
  children,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  /** Para lectores de pantalla, cuando el botón es solo un ícono: "Ampliar el gráfico de SQM". */
  etiquetaBoton: string;
  /** Solo el ícono (para tarjetas chicas). */
  compacto?: boolean;
  children: () => ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <>
      <button
        type="button"
        aria-label={etiquetaBoton}
        title="Ver en pantalla completa"
        onClick={() => setAbierto(true)}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-primary/50 bg-accent-soft text-sm font-semibold text-text transition-colors hover:bg-primary/25",
          compacto ? "size-11" : "h-11 px-4",
        )}
      >
        <Maximize2 aria-hidden="true" className="size-4" />
        {!compacto && <span aria-hidden="true">Ampliar</span>}
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby={id}
        onClose={() => setAbierto(false)}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-bg p-0 text-text backdrop:bg-black/70"
      >
        {abierto && (
          <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-4 px-4 py-4 *:shrink-0 md:px-8 md:py-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id={id} className="titulo text-2xl text-text md:text-3xl">
                  {titulo}
                </h2>
                {subtitulo && <div className="mt-1 text-sm text-text-muted">{subtitulo}</div>}
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setAbierto(false)}
                className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong text-text hover:bg-surface-2"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            {children()}
          </div>
        )}
      </dialog>
    </>
  );
}
