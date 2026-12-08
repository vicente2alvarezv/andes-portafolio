"use client";

import { Search, X } from "lucide-react";
import { useRef } from "react";

/** Campo de texto con lupa y botón para borrar. */
export function CampoBusqueda({
  texto,
  alCambiar,
  etiqueta,
  ejemplo = "Busca: Nvidia, Copec…",
}: {
  texto: string;
  alCambiar: (texto: string) => void;
  etiqueta: string;
  ejemplo?: string;
}) {
  const campo = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-text-muted"
      />
      {/* 16 px: con menos, el iPhone acerca la pantalla al escribir. */}
      <input
        ref={campo}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={texto}
        onChange={(e) => alCambiar(e.target.value)}
        placeholder={ejemplo}
        aria-label={etiqueta}
        className="h-13 w-full rounded-lg border border-border-strong bg-surface pr-12 pl-12 text-[16px] text-text placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-primary"
      />
      {texto && (
        <button
          type="button"
          aria-label="Borrar la búsqueda"
          onClick={() => {
            alCambiar("");
            campo.current?.focus();
          }}
          className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-md text-text-muted hover:text-text"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      )}
    </div>
  );
}
