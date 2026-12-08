"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { EnlaceAccion } from "@/components/mercado/EnlaceAccion";
import { claseVariacion, Variacion } from "@/components/mercado/Variacion";
import { INVERSIONES, MERCADOS, RUTA_GUIA } from "@/config/mercados";
import { cambioUltimaJornada } from "@/lib/calculos/analisis-inversiones";
import {
  gananciaDesdeCompra,
  sumarGanancias,
  valorHoy,
  type Ganancia,
} from "@/lib/calculos/posiciones";
import type { AccionInversion } from "@/lib/andes";
import { formatearPorcentaje, formatearPrecio, formatearVariacion } from "@/lib/format";
import {
  cambiarDetalle,
  cambiarInversion,
  portafolioActivo,
  type Inversion,
  type Unidad,
} from "@/lib/inversiones";
import { cn } from "@/lib/utils";
import { Buscador } from "./Buscador";
import { CampoNumero } from "./CampoNumero";
import { Opciones } from "./Opciones";
import { BOTON_OPTIMIZAR } from "./estilos";
import { GuiaPortafolio } from "./GuiaPortafolio";
import { Optimizador } from "./Optimizador";
import { SelectorPortafolio } from "./SelectorPortafolio";
import { usePortafolios } from "./usePortafolios";
import { useRetornos } from "./useRetornos";
import { useVelas } from "./useVelas";
import { VelasAcciones } from "./VelasAcciones";

export type { AccionInversion };

export interface Elegida {
  inversion: Inversion;
  accion: AccionInversion;
  /** Cuánto vale hoy, en pesos; `null` si no anotó cuánto tiene. Es lo que pesa en la mezcla. */
  valor: number | null;
  /** Desde la compra; `null` sin precio de compra. */
  ganancia: Ganancia | null;
}

/** Para quien llega sin saber de qué se trata: qué hace la página y por dónde partir. */
function Bienvenida() {
  return (
    <section
      aria-labelledby="bienvenida-titulo"
      className="flex flex-col gap-4 rounded-xl border border-border-strong bg-surface p-5 md:p-8"
    >
      <h2
        id="bienvenida-titulo"
        className="max-w-xl text-xl font-semibold tracking-tight text-balance text-text md:text-2xl"
      >
        Te ayudamos a repartir tu plata entre tus acciones
      </h2>
      <p className="max-w-xl text-md text-text-muted">
        Elige las empresas, pon un monto y mira qué proporción poner en cada una para tener menos
        riesgo. No necesitas saber de bolsa.
      </p>
      <Link href={RUTA_GUIA} className={cn(BOTON_OPTIMIZAR, "md:self-start")}>
        Optimiza tu portafolio
      </Link>
    </section>
  );
}

/** `+$12.300 (+4,10%)` con su color; el signo siempre se ve. */
function Cambio({ pesos, variacion }: { pesos: number; variacion: number }) {
  return (
    <span className={cn("font-medium", claseVariacion(variacion))}>
      {pesos < 0 ? "−" : "+"}
      {formatearPrecio(Math.abs(pesos), "CLP", 0)} ({formatearVariacion(variacion)})
    </span>
  );
}

/** Total del portafolio, cuánto lleva desde la compra (si la anotó) y la última jornada. */
function Resumen({ elegidas, dolar }: { elegidas: readonly Elegida[]; dolar: number | null }) {
  const total = elegidas.reduce((s, e) => s + (e.valor ?? 0), 0);
  if (total === 0) return null;
  const desdeCompra = sumarGanancias(elegidas.map((e) => e.ganancia));
  const cambio = cambioUltimaJornada(
    elegidas.map(({ valor, accion }) => ({
      monto: valor,
      variacion: accion.variacion,
      enDolares: accion.mercado === "internacional",
    })),
    dolar,
  );
  const conValor = elegidas.filter((e) => e.valor !== null).length;
  return (
    <div>
      <p className="text-4xl font-semibold tracking-tight text-text tabular-nums">
        {formatearPrecio(total, "CLP", 0)}
      </p>
      {desdeCompra && (
        <p className="mt-1 text-md text-text-muted tabular-nums">
          <Cambio pesos={desdeCompra.ganancia} variacion={desdeCompra.variacion} /> desde tu compra
          {desdeCompra.cuantas < conValor &&
            ` (en ${desdeCompra.cuantas} de ${conValor}, las que tienen precio de compra)`}
        </p>
      )}
      {cambio && (
        <p className="mt-1 text-sm text-text-muted tabular-nums">
          <Cambio pesos={cambio.cambio} variacion={cambio.variacion} /> en la última jornada
        </p>
      )}
    </div>
  );
}

const OPCIONES_UNIDAD: { valor: Unidad; nombre: string; titulo: string }[] = [
  { valor: "pesos", nombre: "Pesos", titulo: "Anotar un monto en pesos" },
  { valor: "acciones", nombre: "Acciones", titulo: "Anotar cuántas acciones tienes" },
];

function Fila({ accion, inversion, valor, ganancia, total }: Elegida & { total: number }) {
  const { clave, monto } = inversion;
  const unidad = inversion.unidad ?? "pesos";
  const moneda = MERCADOS[accion.mercado].moneda;
  const enDolares = moneda === "USD";
  const nombre = accion.nombreCorto;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 border-b border-border py-2.5 last:border-b-0 md:gap-x-6">
      <EnlaceAccion
        ticker={accion.ticker}
        simbolo={accion.simbolo}
        className="flex min-h-11 flex-col justify-center hover:no-underline"
      >
        <span className="truncate text-md font-semibold text-text">{nombre}</span>
        <span className="truncate text-xs text-text-muted">
          {accion.ticker} · {MERCADOS[accion.mercado].nombre}
        </span>
      </EnlaceAccion>
      <span className="text-right">
        <span className="block text-sm font-medium text-text tabular-nums">
          {accion.precio === null ? "—" : formatearPrecio(accion.precio, moneda)}
        </span>
        <Variacion
          valor={accion.variacion}
          aproximada={accion.aproximada}
          motivo={accion.motivo}
          className="text-sm"
        />
      </span>
      <button
        type="button"
        aria-label={`Quitar ${nombre}`}
        onClick={() => cambiarInversion(clave)}
        className="-mr-2 flex size-11 items-center justify-center rounded-md text-text-subtle hover:bg-surface-2 hover:text-text"
      >
        <X aria-hidden="true" className="size-4.5" />
      </button>
      <div className="col-span-3 mt-1.5 grid gap-2 text-sm text-text-muted sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center">
        <div className="flex min-w-0 items-center gap-2">
          <Opciones
            etiqueta={`Cómo anotas cuánto tienes en ${nombre}`}
            opciones={OPCIONES_UNIDAD}
            valor={unidad}
            alCambiar={(u) => cambiarDetalle(clave, { unidad: u })}
            className="shrink-0"
          />
          {unidad === "pesos" ? (
            <CampoNumero
              key="pesos"
              decimales={0}
              placeholder={inversion.precioCompra ? "Invertí (opcional)" : "Monto (opcional)"}
              aria-label={
                inversion.precioCompra
                  ? `Cuánto invertiste en ${nombre}, en pesos`
                  : `Cuánto tienes en ${nombre}, en pesos`
              }
              valor={monto}
              alCambiar={(m) => cambiarDetalle(clave, { monto: m })}
            />
          ) : (
            <CampoNumero
              key="acciones"
              decimales={6}
              placeholder="N° de acciones"
              aria-label={`Cuántas acciones tienes de ${nombre}`}
              valor={inversion.cantidad ?? null}
              alCambiar={(c) => cambiarDetalle(clave, { cantidad: c })}
            />
          )}
        </div>
        <label className="flex min-w-0 items-center gap-2">
          <span className="shrink-0">Compré a {enDolares ? "US$" : "$"}</span>
          <CampoNumero
            decimales={enDolares ? 4 : 2}
            placeholder="Precio (opcional)"
            aria-label={`Precio al que compraste ${nombre}, en ${enDolares ? "dólares" : "pesos"} por acción`}
            valor={inversion.precioCompra ?? null}
            alCambiar={(p) => cambiarDetalle(clave, { precioCompra: p })}
          />
        </label>
        {valor !== null && (
          <p className="tabular-nums sm:col-span-2 lg:col-span-1 lg:text-right">
            {(unidad === "acciones" || ganancia) && <>Vale {formatearPrecio(valor, "CLP", 0)} · </>}
            {total > 0 && <>{formatearPorcentaje(valor / total, 0)} del total</>}
            {ganancia && (
              <span className="block">
                <Cambio pesos={ganancia.ganancia} variacion={ganancia.variacion} />{" "}
                {unidad === "pesos" && monto !== null
                  ? `sobre los ${formatearPrecio(monto, "CLP", 0)} que invertiste`
                  : "desde tu compra"}
              </span>
            )}
          </p>
        )}
      </div>
    </li>
  );
}

/** Portafolios de la persona, en su dispositivo: buscador, acciones, optimizador y CAPM. */
export function MisInversiones({
  acciones,
  dolar,
  valorDolar,
}: {
  acciones: readonly AccionInversion[];
  /** Variación del dólar en la última jornada. */
  dolar: number | null;
  /** Pesos por dólar ahora. */
  valorDolar: number | null;
}) {
  const portafolios = usePortafolios();
  const retornos = useRetornos();
  // Los precios diarios pesan más: se piden recién cuando hay alguna acción que mostrar.
  const velas = useVelas(
    portafolios !== null && portafolioActivo(portafolios).inversiones.length > 0,
  );
  const parametros = useSearchParams();
  const guiaAbierta = parametros.has("guia");
  // Andes Screener manda aquí con `?agregar=chile:SQM-B` desde la ficha de una acción.
  const agregar = parametros.get("agregar");
  useEffect(() => {
    if (!agregar || portafolios === null) return;
    const yaEsta = portafolioActivo(portafolios).inversiones.some((i) => i.clave === agregar);
    const accion = acciones.find((a) => a.clave === agregar);
    if (accion && !yaEsta) cambiarInversion(accion.clave);
    window.history.replaceState(null, "", INVERSIONES.ruta);
  }, [agregar, acciones, portafolios]);
  if (portafolios === null) {
    return (
      <div
        aria-busy="true"
        aria-label="Cargando tus portafolios"
        className="h-64 animate-pulse rounded-lg bg-surface-2"
      />
    );
  }
  const activo = portafolioActivo(portafolios);
  const elegidas = activo.inversiones.flatMap((inversion): Elegida[] => {
    const accion = acciones.find((a) => a.clave === inversion.clave);
    if (!accion) return [];
    const hoy = { precio: accion.precio, enDolares: accion.mercado === "internacional" };
    return [
      {
        inversion,
        accion,
        valor: valorHoy(inversion, hoy, valorDolar),
        ganancia: gananciaDesdeCompra(inversion, hoy, valorDolar),
      },
    ];
  });
  const total = elegidas.reduce((s, e) => s + (e.valor ?? 0), 0);

  return (
    <div className="flex flex-col gap-5">
      <GuiaPortafolio
        abierta={guiaAbierta}
        acciones={acciones}
        retornos={retornos}
        iniciales={activo.inversiones}
        // Sin pedir la página de nuevo: solo se quita `?guia` de la dirección.
        alCerrar={() => window.history.replaceState(null, "", INVERSIONES.ruta)}
      />
      <SelectorPortafolio portafolios={portafolios} />
      {elegidas.length === 0 && <Bienvenida />}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
        <Resumen elegidas={elegidas} dolar={dolar} />
        <div className="w-full max-w-2xl">
          <Buscador key={activo.id} acciones={acciones} />
        </div>
      </div>
      {elegidas.length > 0 && (
        <Optimizador
          key={activo.id}
          nombre={activo.nombre}
          elegidas={elegidas}
          retornos={retornos}
          velas={velas.datos}
          graficos={<VelasAcciones elegidas={elegidas} velas={velas} />}
        >
          <div>
            <h2 className="mb-2.5 text-md font-medium text-text">Cuánto tienes en cada una</h2>
            <ul
              aria-label={`Acciones de ${activo.nombre}`}
              className="rounded-lg border border-border bg-surface px-4 py-1"
            >
              {elegidas.map((e) => (
                <Fila key={e.inversion.clave} {...e} total={total} />
              ))}
            </ul>
            <p className="mt-2 text-xs text-text-subtle">
              Todo es opcional: anota un monto o cuántas acciones tienes. Si pones el precio al que
              compraste, calculamos cuánto llevas desde ese día.
              {elegidas.some((e) => e.ganancia && e.accion.mercado === "internacional") &&
                " Las de EE.UU. se miden en dólares y se pasan a pesos con el dólar de hoy, porque no sabemos a qué dólar compraste."}
            </p>
          </div>
        </Optimizador>
      )}
    </div>
  );
}
