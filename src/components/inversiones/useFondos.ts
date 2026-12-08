"use client";

import { useEffect, useMemo, useState } from "react";
import type { PaqueteFondos } from "@/lib/andes";
import { fondosParaElegir, type FondoInversion } from "@/lib/calculos/fondos";

export type EstadoFondos = PaqueteFondos | "cargando" | "error";

/**
 * Fondos mutuos de Chile. Se piden recién cuando hacen falta (la persona busca o tiene un fondo) y
 * siempre todos juntos: el servidor no sabe cuáles mira.
 */
export function useFondos(pedir: boolean) {
  const [datos, setDatos] = useState<EstadoFondos>("cargando");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!pedir) return;
    const control = new AbortController();
    fetch("/api/fondos", { signal: control.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setDatos((await r.json()) as PaqueteFondos);
      })
      .catch(() => {
        if (!control.signal.aborted) setDatos("error");
      });
    return () => control.abort();
  }, [pedir, intento]);
  const lista = useMemo<FondoInversion[]>(
    () => (typeof datos === "string" ? [] : fondosParaElegir(datos)),
    [datos],
  );
  const reintentar = () => {
    setDatos("cargando");
    setIntento((n) => n + 1);
  };
  return { datos, lista, reintentar };
}
