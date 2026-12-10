"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { EnlaceAccion } from "@/components/mercado/EnlaceAccion";
import { claseVariacion, Variacion } from "@/components/mercado/Variacion";
import { INVERSIONES, RUTA_GUIA } from "@/config/mercados";
import { cambioUltimaJornada } from "@/lib/calculos/analisis-inversiones";
import { velasConHoy } from "@/lib/calculos/en-vivo";
import { retornosConFondos, velasConFondos } from "@/lib/calculos/fondos";
import {
  gananciaDesdeCompra,
  sumarGanancias,
  valorHoy,
  type Ganancia,
} from "@/lib/calculos/posiciones";
import type { AccionInversion } from "@/lib/andes";
import { formatearPorcentaje, formatearPrecio, formatearVariacion } from "@/lib/format";
import {
  detalleDe,
  enDolares as vaEnDolares,
  enlaceDe,
  esApalancado,
  esFondo,
  monedaDe,
  type Instrumento,
} from "@/lib/instrumentos";
import {
  cambiarDetalle,
  cambiarInversion,
  esClaveFondo,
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
import { EnVivoContexto, useEnVivo } from "./useEnVivo";
import { useFondos } from "./useFondos";
import { usePortafolios } from "./usePortafolios";
import { useRetornos } from "./useRetornos";
import { useVelas } from "./useVelas";
import { VelasAcciones } from "./VelasAcciones";

export type { AccionInversion };

export interface Elegida {
  inversion: Inversion;
  /** La acción o el fondo mutuo. */
  accion: Instrumento;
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
      enDolares: vaEnDolares(accion),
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

const opcionesUnidad = (fondo: boolean): { valor: Unidad; nombre: string; titulo: string }[] => [
  { valor: "pesos", nombre: "Pesos", titulo: "Anotar un monto en pesos" },
  {
    valor: "acciones",
    nombre: fondo ? "Cuotas" : "Acciones",
    titulo: fondo ? "Anotar cuántas cuotas tienes" : "Anotar cuántas acciones tienes",
  },
];

function Fila({ accion, inversion, valor, ganancia, total }: Elegida & { total: number }) {
  const { clave, monto } = inversion;
  const unidad = inversion.unidad ?? "pesos";
  const moneda = monedaDe(accion);
  const enDolares = moneda === "USD";
  const nombre = accion.nombreCorto;
  const fondo = esFondo(accion);
  const porUnidad = fondo ? "cuota" : "acción";
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 border-b border-border py-2.5 last:border-b-0 md:gap-x-6">
      {fondo ? (
        <a
          href={enlaceDe(accion)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 min-w-0 flex-col justify-center"
        >
          <span className="truncate text-md font-semibold text-text">{nombre}</span>
          <span className="truncate text-xs text-text-muted">{detalleDe(accion)}</span>
        </a>
      ) : (
        <EnlaceAccion
          ticker={accion.ticker}
          simbolo={accion.simbolo}
          className="flex min-h-11 min-w-0 flex-col justify-center hover:no-underline"
        >
          <span className="truncate text-md font-semibold text-text">{nombre}</span>
          <span className="truncate text-xs text-text-muted">{detalleDe(accion)}</span>
        </EnlaceAccion>
      )}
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
            opciones={opcionesUnidad(fondo)}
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
              placeholder={fondo ? "N° de cuotas" : "N° de acciones"}
              aria-label={`Cuántas ${fondo ? "cuotas" : "acciones"} tienes de ${nombre}`}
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
            aria-label={`Precio al que compraste ${nombre}, en ${enDolares ? "dólares" : "pesos"} por ${porUnidad}`}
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
      {!fondo && accion.descripcion ? (
        <p className="col-span-3 mt-1.5 text-xs text-text-subtle">{accion.descripcion}</p>
      ) : (
        esApalancado(accion) && (
          <p className="col-span-3 mt-1.5 text-xs text-text-subtle">
            ETF apalancado: busca multiplicar el movimiento de cada día. En varios días seguidos, lo
            que gana o pierde puede alejarse de ese múltiplo.
          </p>
        )
      )}
    </li>
  );
}

/** Portafolios de la persona, en su dispositivo: buscador, acciones, optimizador y CAPM. */
export function MisInversiones({
  acciones,
  dolar: dolarAlCargar,
  valorDolar: valorDolarAlCargar,
}: {
  acciones: readonly AccionInversion[];
  /** Variación del dólar en la última jornada. */
  dolar: number | null;
  /** Pesos por dólar ahora. */
  valorDolar: number | null;
}) {
  const portafolios = usePortafolios();
  const retornosAcciones = useRetornos();
  const clavesActivas = (portafolios ? portafolioActivo(portafolios).inversiones : []).map(
    (i) => i.clave,
  );
  const clavesFondo = clavesActivas.filter(esClaveFondo);
  // Los precios de ahora, cada 5 segundos con la bolsa abierta (P11): mueven la lista, los gráficos
  // día a día y el panel "Hoy". Se piden todas las acciones; se guardan solo las del portafolio.
  const envivo = useEnVivo(clavesActivas);
  const { cotizaciones } = envivo;
  const dolar = cotizaciones?.dolar.variacion ?? dolarAlCargar;
  const valorDolar = cotizaciones?.dolar.valor ?? valorDolarAlCargar;
  const accionesAhora = useMemo(
    () =>
      cotizaciones
        ? acciones.map((a) => {
            const [precio, variacion] = cotizaciones.precios[a.clave] ?? [null, null];
            return precio != null && precio > 0
              ? { ...a, precio, variacion: variacion ?? a.variacion }
              : a;
          })
        : acciones,
    [acciones, cotizaciones],
  );
  const fondosDelPortafolio = clavesFondo.join(",");
  // Los precios diarios pesan más: se piden recién cuando hay alguna acción que mostrar.
  const velasAcciones = useVelas(
    portafolios !== null && portafolioActivo(portafolios).inversiones.length > 0,
  );
  const parametros = useSearchParams();
  const guiaAbierta = parametros.has("guia");
  // Andes Screener manda aquí con `?agregar=chile:SQM-B` (o `fondo:8118`) desde una ficha.
  const agregar = parametros.get("agregar");
  // Los fondos se piden recién cuando la persona busca, tiene uno o llega a agregar uno.
  const [buscando, setBuscando] = useState(false);
  const fondos = useFondos(
    buscando || fondosDelPortafolio !== "" || (agregar?.startsWith("fondo:") ?? false),
  );
  const instrumentos = useMemo<Instrumento[]>(
    () => [...accionesAhora, ...fondos.lista],
    [accionesAhora, fondos.lista],
  );
  useEffect(() => {
    if (!agregar || portafolios === null) return;
    // Un fondo espera a que lleguen los fondos para saber si existe.
    if (agregar.startsWith("fondo:") && fondos.datos === "cargando") return;
    const yaEsta = portafolioActivo(portafolios).inversiones.some((i) => i.clave === agregar);
    const elegido = instrumentos.find((a) => a.clave === agregar);
    if (elegido && !yaEsta) cambiarInversion(elegido.clave);
    window.history.replaceState(null, "", INVERSIONES.ruta);
  }, [agregar, instrumentos, portafolios, fondos.datos]);

  // Los fondos del portafolio entran al cálculo y a los gráficos como una acción más.
  const retornos = useMemo(() => {
    const { datos } = retornosAcciones;
    if (fondosDelPortafolio === "" || typeof datos === "string") return retornosAcciones;
    if (fondos.datos === "cargando") return { ...retornosAcciones, datos: "cargando" as const };
    if (fondos.datos === "error") return retornosAcciones;
    return {
      ...retornosAcciones,
      datos: retornosConFondos(datos, fondos.datos, fondosDelPortafolio.split(",")),
    };
  }, [retornosAcciones, fondos.datos, fondosDelPortafolio]);
  const velasDiarias = useMemo(() => {
    const { datos } = velasAcciones;
    if (fondosDelPortafolio === "" || typeof datos === "string") return velasAcciones;
    if (fondos.datos === "cargando") return { ...velasAcciones, datos: "cargando" as const };
    if (fondos.datos === "error") return velasAcciones;
    return {
      ...velasAcciones,
      datos: velasConFondos(datos, fondos.datos, fondosDelPortafolio.split(",")),
    };
  }, [velasAcciones, fondos.datos, fondosDelPortafolio]);
  // La vela de hoy se arma con cada precio que llega: así se mueven los gráficos día a día.
  const velas = useMemo(
    () =>
      typeof velasDiarias.datos === "string"
        ? velasDiarias
        : { ...velasDiarias, datos: velasConHoy(velasDiarias.datos, cotizaciones) },
    [velasDiarias, cotizaciones],
  );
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
  const armar = (lista: readonly Instrumento[], dolarAhora: number | null) =>
    activo.inversiones.flatMap((inversion): Elegida[] => {
      const accion = lista.find((a) => a.clave === inversion.clave);
      if (!accion) return [];
      const hoy = { precio: accion.precio, enDolares: vaEnDolares(accion) };
      return [
        {
          inversion,
          accion,
          valor: valorHoy(inversion, hoy, dolarAhora),
          ganancia: gananciaDesdeCompra(inversion, hoy, dolarAhora),
        },
      ];
    });
  // Con los precios de ahora: la lista, el resumen y los gráficos de cada acción se mueven.
  const elegidas = armar(instrumentos, valorDolar);
  // El optimizado y el panel "Hoy" parten de lo que valía al abrir la página: si no, el panel
  // contaría dos veces lo que se movió desde entonces y el cálculo se rehace con cada precio.
  const elegidasAlCargar = armar(
    instrumentos.map((i) => acciones.find((a) => a.clave === i.clave) ?? i),
    valorDolarAlCargar,
  );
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
          <Buscador
            key={activo.id}
            instrumentos={instrumentos}
            fondos={typeof fondos.datos === "string" ? fondos.datos : "listos"}
            alBuscar={() => setBuscando(true)}
          />
        </div>
      </div>
      {elegidas.length > 0 && (
        <EnVivoContexto value={envivo}>
          <Optimizador
            key={activo.id}
            nombre={activo.nombre}
            elegidas={elegidasAlCargar}
            retornos={retornos}
            velas={velas.datos}
            graficos={<VelasAcciones elegidas={elegidas} acciones={acciones} velas={velas} />}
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
                {fondosDelPortafolio !== "" && fondos.datos === "cargando" && (
                  <li aria-busy="true" className="py-3 text-sm text-text-muted">
                    Cargando tus fondos mutuos…
                  </li>
                )}
                {fondosDelPortafolio !== "" && fondos.datos === "error" && (
                  <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-text-muted">
                    Los fondos mutuos no cargaron.
                    <button
                      type="button"
                      onClick={fondos.reintentar}
                      className="inline-flex h-11 items-center rounded-md border border-border-strong px-4 font-medium hover:bg-surface-2"
                    >
                      Reintentar
                    </button>
                  </li>
                )}
              </ul>
              <p className="mt-2 text-xs text-text-subtle">
                Todo es opcional: anota un monto o cuántas acciones tienes. Si pones el precio al
                que compraste, calculamos cuánto llevas desde ese día.
                {elegidas.some((e) => e.ganancia && vaEnDolares(e.accion)) &&
                  " Las que van en dólares se miden en dólares y se pasan a pesos con el dólar de hoy, porque no sabemos a qué dólar compraste."}
              </p>
            </div>
          </Optimizador>
        </EnVivoContexto>
      )}
    </div>
  );
}
