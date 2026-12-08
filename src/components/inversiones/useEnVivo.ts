"use client";

import { createContext, useEffect, useState } from "react";
import {
  instantanea,
  seMueve,
  sumarFoto,
  type Cotizaciones,
  type Instantanea,
} from "@/lib/calculos/en-vivo";

/**
 * Cada cuánto se pregunta con la bolsa en movimiento (P11). Andes renueva cada 5 s EE.UU. y cada
 * 15 s Chile: preguntar más seguido traería el mismo precio y gastaría pedidos de Vercel.
 */
export const CADA_SEGUNDOS = 5;
/** Con la bolsa sin movimiento no llega nada nuevo: se pregunta menos, para no gastar de más. */
export const CADA_SEGUNDOS_QUIETA = 30;

/** Cada cuánto preguntar según la última respuesta: seguido solo si la bolsa se está moviendo. */
export function pausaSegundos(cotizaciones: Cotizaciones | null, ahora: number): number {
  return !cotizaciones || seMueve(cotizaciones.actualizadoEn, ahora)
    ? CADA_SEGUNDOS
    : CADA_SEGUNDOS_QUIETA;
}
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
  /** Cada cuántos segundos se está preguntando ahora (1 con la bolsa en movimiento). */
  cadaSegundos: number;
  error: boolean;
}

const INICIAL: EstadoEnVivo = {
  cotizaciones: null,
  fotos: [],
  referencia: null,
  consultadoEn: null,
  cadaSegundos: CADA_SEGUNDOS,
  error: false,
};

/** Lo que trae `useEnVivo` en "Mi portafolio", para el panel "Hoy" (una sola consulta por página). */
export const EnVivoContexto = createContext<EstadoEnVivo>(INICIAL);

/**
 * Pregunta los precios cada 5 segundos mientras la página está a la vista y la bolsa se mueve (cada
 * 30 s si no), y junta los que van llegando. Pide siempre todas las acciones (el servidor no sabe
 * cuáles mira la persona) y guarda solo las de `claves`.
 */
export function useEnVivo(claves: readonly string[]): EstadoEnVivo {
  const lista = claves.join(",");
  const [estado, setEstado] = useState<EstadoEnVivo & { lista: string }>({ ...INICIAL, lista });
  // Si cambian las acciones, se parte de nuevo (sin un efecto: se ajusta durante el render).
  if (estado.lista !== lista) setEstado({ ...INICIAL, lista });

  useEffect(() => {
    // Sin acciones no hay nada que mirar: no se pregunta.
    if (lista === "") return;
    const suyas = lista.split(",");
    let vivo = true;
    let primera = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let control: AbortController | undefined;
    let ultima: Cotizaciones | null = null;

    const consultar = async () => {
      control?.abort();
      control = new AbortController();
      try {
        const r = await fetch("/api/cotizaciones", { signal: control.signal, cache: "no-store" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const cotizaciones = (await r.json()) as Cotizaciones;
        if (!vivo) return;
        ultima = cotizaciones;
        // Una acción sin precio de ahora no deja sin foto al resto (el panel usa solo las suyas).
        const conPrecio = suyas.filter(
          (k) => k.startsWith("fondo:") || cotizaciones.precios[k]?.[0] != null,
        );
        const foto = instantanea(cotizaciones, conPrecio);
        const guardadas = primera ? leerGuardadas() : null;
        primera = false;
        const ahora = Date.now();
        setEstado((antes) => {
          const previas = guardadas ?? antes.fotos;
          const sumadas = foto ? sumarFoto(previas, foto) : previas;
          // Casi siempre no llega nada nuevo: se guarda (y se redibuja el gráfico) solo si cambió.
          const nueva = sumadas.length !== previas.length || sumadas.at(-1) !== previas.at(-1);
          if (nueva || guardadas) guardar(sumadas);
          const mismas =
            antes.cotizaciones?.actualizadoEn === cotizaciones.actualizadoEn &&
            JSON.stringify(antes.cotizaciones?.precios) === JSON.stringify(cotizaciones.precios);
          return {
            ...antes,
            cotizaciones: mismas ? antes.cotizaciones : cotizaciones,
            fotos: nueva || guardadas ? sumadas : antes.fotos,
            referencia: antes.referencia ?? foto,
            consultadoEn: ahora,
            cadaSegundos: pausaSegundos(cotizaciones, ahora),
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
      reloj = setTimeout(
        () => void consultar().then(programar),
        pausaSegundos(ultima, Date.now()) * 1000,
      );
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
