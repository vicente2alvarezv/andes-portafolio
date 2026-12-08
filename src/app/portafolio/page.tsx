import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { MisInversiones } from "@/components/inversiones/MisInversiones";
import { obtenerAcciones } from "@/lib/andes";
import { formatearFechaHora } from "@/lib/format";

export const metadata: Metadata = {
  title: "Mi portafolio",
  description:
    "Elige acciones de Chile y Estados Unidos, reparte tu plata y mira el riesgo frente al mercado. Se guarda en tu dispositivo.",
};

/**
 * Envía las acciones de los dos mercados y el navegador muestra las elegidas: así la lista de cada
 * persona nunca llega al servidor.
 */
async function Datos() {
  await io();
  let datos: Awaited<ReturnType<typeof obtenerAcciones>>;
  try {
    datos = await obtenerAcciones();
  } catch (error) {
    console.error("[portafolio]", error instanceof Error ? error.message : error);
    return (
      <p className="rounded-xl border border-border bg-surface p-5 text-base text-text-muted">
        No pudimos traer los precios desde Andes Screener. Tus portafolios siguen guardados en este
        dispositivo: recarga la página en un rato.
      </p>
    );
  }
  const { acciones, dolar, valorDolar, actualizadoEn, fuente } = datos;
  return (
    <>
      <MisInversiones acciones={acciones} dolar={dolar} valorDolar={valorDolar} />
      <p className="mt-8 text-sm text-text-subtle">
        Precios de {fuente.nombre} vía Andes Screener: los de EE.UU. al momento y los de Chile con
        unos {fuente.retrasoMinutos || 20} min de retraso
        {actualizadoEn ? ` · actualizado ${formatearFechaHora(actualizadoEn)}` : ""}.
      </p>
    </>
  );
}

export default function PaginaPortafolio() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-8 pb-12 md:px-6 md:pt-12">
      <h1 className="titulo text-3xl text-text md:text-4xl">Mi portafolio</h1>
      <p className="mt-2 text-base text-text-muted">
        Se guarda solo en este dispositivo, sin cuenta.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-surface-2" />}>
          <Datos />
        </Suspense>
      </div>
    </div>
  );
}
