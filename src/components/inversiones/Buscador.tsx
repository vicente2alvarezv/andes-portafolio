"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { buscarAcciones } from "@/lib/buscar-acciones";
import { detalleDe, esEtf, esFondo, etiquetasDe, type Instrumento } from "@/lib/instrumentos";
import { BotonInversion } from "./BotonInversion";
import { CampoBusqueda } from "./CampoBusqueda";

/** Para quien no sabe qué escribir: un toque llena el buscador. */
const SUGERENCIAS = ["NVDA", "AAPL", "SQM-B", "CHILE", "FALABELLA"];

/** Lupa para encontrar acciones de los dos mercados y fondos mutuos, y agregarlos a la lista. */
export function Buscador({
  instrumentos,
  fondos,
  alBuscar,
}: {
  instrumentos: readonly Instrumento[];
  /** Estado de la lista de fondos: se pide al empezar a escribir. */
  fondos: "listos" | "cargando" | "error";
  alBuscar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const resultados = buscarAcciones(
    instrumentos.map((i) => ({
      ...i,
      ticker: esFondo(i) ? i.run : i.ticker,
      etiquetas: etiquetasDe(i),
    })),
    texto,
  );
  const etfs = instrumentos.filter(esEtf).length;
  const sugeridas = SUGERENCIAS.flatMap((t) =>
    instrumentos.filter((a) => !esFondo(a) && a.ticker === t),
  );
  const cambiar = (nuevo: string) => {
    setTexto(nuevo);
    if (nuevo.trim()) alBuscar();
  };
  const acciones = instrumentos.filter((i) => !esFondo(i) && !esEtf(i)).length;
  const chip =
    "inline-flex h-11 items-center rounded-full border border-border-strong bg-surface px-3.5 font-medium text-text hover:bg-surface-2";

  return (
    <div
      role="search"
      className="flex flex-col gap-3 rounded-xl border border-primary/45 bg-primary/6 p-3 md:p-4"
    >
      <p className="flex items-center gap-2 text-md font-semibold text-text">
        <Search aria-hidden="true" className="size-4.5 text-primary" strokeWidth={2.5} />
        Busca y agrega lo que tienes
      </p>
      <CampoBusqueda
        texto={texto}
        alCambiar={cambiar}
        etiqueta="Buscar una acción, un ETF o un fondo mutuo para agregarlo"
        ejemplo={
          etfs > 0 ? "Busca: Nvidia, Copec, un ETF, un fondo…" : "Busca: Nvidia, Copec, un fondo…"
        }
      />
      <p role="status" className="sr-only">
        {texto.trim() ? `${resultados.length} resultados` : ""}
      </p>
      {texto.trim() === "" && sugeridas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
          <span>Prueba con</span>
          {sugeridas.map((a) => (
            <button
              key={a.clave}
              type="button"
              onClick={() => cambiar(a.nombreCorto)}
              className={chip}
            >
              {a.nombreCorto}
            </button>
          ))}
          {etfs > 0 && (
            <button type="button" onClick={() => cambiar("etf")} className={chip}>
              ETFs
            </button>
          )}
          <button type="button" onClick={() => cambiar("acciones")} className={chip}>
            Fondos mutuos
          </button>
        </div>
      )}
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
                    {detalleDe(a)}
                    {esFondo(a) && a.categoria && ` · ${a.categoria}`}
                  </span>
                </span>
                <BotonInversion clave={a.clave} nombre={esFondo(a) ? a.nombreCorto : a.ticker} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-1 py-2 text-sm text-text-muted">
            {fondos === "cargando"
              ? "Buscando también entre los fondos mutuos…"
              : `No está en la lista. Por ahora hay ${acciones} acciones (las del MSCI IPSA y las mayores de Estados Unidos)${etfs > 0 ? `, ${etfs} ETFs de Estados Unidos` : ""}${fondos === "listos" ? " y los fondos mutuos chilenos" : ""}.`}
          </p>
        ))}
      {texto.trim() !== "" && fondos === "error" && (
        <p className="px-1 text-xs text-text-subtle">
          Los fondos mutuos no cargaron: por ahora solo aparecen acciones.
        </p>
      )}
    </div>
  );
}
