"use client";

import { useState } from "react";
import { MERCADOS } from "@/config/mercados";
import { buscarAcciones } from "@/lib/buscar-acciones";
import { BotonInversion } from "./BotonInversion";
import { CampoBusqueda } from "./CampoBusqueda";
import type { AccionInversion } from "./MisInversiones";

/** Lupa para encontrar acciones de los dos mercados y agregarlas a la lista. */
export function Buscador({ acciones }: { acciones: readonly AccionInversion[] }) {
  const [texto, setTexto] = useState("");
  const resultados = buscarAcciones(acciones, texto);

  return (
    <div role="search" className="flex flex-col gap-2">
      <CampoBusqueda
        texto={texto}
        alCambiar={setTexto}
        etiqueta="Buscar una acción para agregarla"
      />
      <p role="status" className="sr-only">
        {texto.trim() ? `${resultados.length} resultados` : ""}
      </p>
      {texto.trim() !== "" &&
        (resultados.length > 0 ? (
          <ul
            aria-label="Resultados"
            className="rounded-lg border border-border bg-surface px-4 py-1"
          >
            {resultados.map((a) => (
              <li
                key={a.clave}
                className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-b-0"
              >
                <span className="min-w-0">
                  <span className="block truncate text-md font-medium text-text">
                    {a.nombreCorto}
                  </span>
                  <span className="block truncate text-xs text-text-muted">
                    {a.ticker} · {MERCADOS[a.mercado].nombre}
                  </span>
                </span>
                <BotonInversion mercado={a.mercado} ticker={a.ticker} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-1 py-2 text-sm text-text-muted">
            No está en la lista. Por ahora hay {acciones.length} acciones: las del MSCI IPSA y las
            mayores de Estados Unidos.
          </p>
        ))}
    </div>
  );
}
