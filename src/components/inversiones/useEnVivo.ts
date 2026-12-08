"use client";

import { useEffect, useState } from "react";
import {
  instantanea,
  sumarFoto,
  type Cotizaciones,
  type Instantanea,
} from "@/lib/calculos/en-vivo";

/** Cada cuánto se pregunta. Andes renueva cada 2 o 3 minutos: así un precio nuevo se ve al tiro. */
export const CADA_SEGUNDOS = 30;
/** Las fotos del día se guardan en este dispositivo, como los portafolios (regla 4). */
const CLAVE_GUARDADO = "cumbre:en-vivo";

function leerGuardadas(): Instantanea[] {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_GUARDADO) ?? "[]") as unknown;
    return Array.isArray(guardado) ? (guardado as Instantanea[]) : [];
  } catch {
    return [];
  }
}

function guardar(fotos: readonly Instantanea[]) {
  try {
    localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(fotos));
  } catch {
    // Sin espacio: el gráfico de hoy sigue, solo que no se guarda.
  }
}

export interface EstadoEnVivo {
  /** La última respuesta; `null` mientras llega la primera. */
  cotizaciones: Cotizaciones | null;
  /** Precios del día que fueron llegando (también de visitas anteriores de hoy). */
  fotos: Instantanea[];
  /**
   * Los precios de la primera respuesta: con ellos se fija cuántas acciones tiene la persona, y
   * eso no cambia aunque cambien los precios.
   */
  referencia: Instantanea | null;
  /** Cuándo se consultó por última vez (ms), haya o no cambiado algo. */
  consultadoEn: number | null;
  error: boolean;
}

const INICIAL: EstadoEnVivo = {
  cotizaciones: null,
  fotos: [],
  referencia: null,
  consultadoEn: null,
  error: false,
};

/**
 * Pregunta los precios cada 30 segundos mientras la página está a la vista y junta los que van
 * llegando. Pide siempre todas las acciones (el servidor no sabe cuáles mira la persona) y guarda
 * solo las de `claves`.
 */
export function useEnVivo(claves: readonly string[]): EstadoEnVivo {
  const lista = claves.join(",");
  const [estado, setEstado] = useState<EstadoEnVivo & { lista: string }>({ ...INICIAL, lista });
  // Si cambian las acciones, se parte de nuevo (sin un efecto: se ajusta durante el render).
  if (estado.lista !== lista) setEstado({ ...INICIAL, lista });

  useEffect(() => {
    const suyas = lista.split(",");
    let vivo = true;
    let primera = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let control: AbortController | undefined;

    const consultar = async () => {
      control?.abort();
      control = new AbortController();
      try {
        const r = await fetch("/api/cotizaciones", { signal: control.signal, cache: "no-store" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const cotizaciones = (await r.json()) as Cotizaciones;
        if (!vivo) return;
        const foto = instantanea(cotizaciones, suyas);
        const guardadas = primera ? leerGuardadas() : null;
        primera = false;
        setEstado((antes) => {
          const previas = guardadas ?? antes.fotos;
          const fotos = foto ? sumarFoto(previas, foto) : previas;
          guardar(fotos);
          return {
            ...antes,
            cotizaciones,
            fotos,
            referencia: antes.referencia ?? foto,
            consultadoEn: Date.now(),
            error: false,
          };
        });
      } catch {
        if (vivo && !control?.signal.aborted) {
          setEstado((antes) => ({ ...antes, consultadoEn: Date.now(), error: true }));
        }
      }
    };

    const programar = () => {
      clearTimeout(reloj);
      if (!vivo || document.visibilityState !== "visible") return;
      reloj = setTimeout(() => void consultar().then(programar), CADA_SEGUNDOS * 1000);
    };
    const alCambiarVista = () => {
      if (document.visibilityState === "visible") void consultar().then(programar);
      else clearTimeout(reloj);
    };

    void consultar().then(programar);
    document.addEventListener("visibilitychange", alCambiarVista);
    return () => {
      vivo = false;
      clearTimeout(reloj);
      control?.abort();
      document.removeEventListener("visibilitychange", alCambiarVista);
    };
  }, [lista]);

  return estado;
}
