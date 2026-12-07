"use client";

import { useEffect, useState } from "react";
import type { PaqueteVelas } from "@/lib/calculos/velas";

export type EstadoVelas = PaqueteVelas | "cargando" | "error";
export type VelasDiarias = ReturnType<typeof useVelas>;

/**
 * Velas diarias de todas las acciones. Se piden una vez por visita, solo si el portafolio tiene
 * acciones, y siempre todas: el servidor no sabe cuáles mira la persona.
 */
export function useVelas(pedir: boolean) {
  const [datos, setDatos] = useState<EstadoVelas>("cargando");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!pedir) return;
    const control = new AbortController();
    fetch("/api/velas", { signal: control.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setDatos((await r.json()) as PaqueteVelas);
      })
      .catch(() => {
        if (!control.signal.aborted) setDatos("error");
      });
    return () => control.abort();
  }, [pedir, intento]);
  const reintentar = () => {
    setDatos("cargando");
    setIntento((n) => n + 1);
  };
  return { datos, reintentar };
}
