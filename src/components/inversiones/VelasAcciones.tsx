"use client";

import { useState, type ReactNode } from "react";
import { Variacion } from "@/components/mercado/Variacion";
import {
  inicioPeriodo,
  NOMBRE_PERIODO,
  PERIODOS,
  resumirVelas,
  velasDeAccion,
  type PaqueteVelas,
  type Periodo,
  type Vela,
} from "@/lib/calculos/velas";
import type { AccionInversion } from "@/lib/andes";
import type { FondoInversion } from "@/lib/calculos/fondos";
import {
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
  formatearVolumen,
} from "@/lib/format";
import { detalleDe, enlaceDe, esFondo, monedaDe } from "@/lib/instrumentos";
import { cn } from "@/lib/utils";
import { fechaCorta, GraficoVelas, rangoDeVelas, type TipoGrafico } from "./GraficoVelas";
import type { Elegida } from "./MisInversiones";
import { Opciones } from "./Opciones";
import { PantallaCompleta } from "./PantallaCompleta";
import type { VelasDiarias } from "./useVelas";

export const OPCIONES_PERIODO = (Object.keys(PERIODOS) as Periodo[]).map((p) => ({
  valor: p,
  nombre: p,
  titulo: NOMBRE_PERIODO[p],
}));

const OPCIONES_TIPO: { valor: TipoGrafico; nombre: string }[] = [
  { valor: "velas", nombre: "Velas" },
  { valor: "barras", nombre: "Barras" },
];

/** Decimales de un precio según su tamaño: pesos enteros, centavos de dólar. */
const decimalesDe = (valor: number) => (Math.abs(valor) >= 1000 ? 0 : 2);

/**
 * Rango del eje con el precio de compra adentro, si no queda tan lejos que aplaste las velas (hasta
 * media altura más arriba o abajo).
 */
function rangoConCompra(velas: readonly Vela[], compra: number | null): [number, number] {
  const [minimo, maximo] = rangoDeVelas(velas);
  if (compra === null) return [minimo, maximo];
  const margen = (maximo - minimo) / 2;
  if (compra < minimo - margen || compra > maximo + margen) return [minimo, maximo];
  return [Math.min(minimo, compra), Math.max(maximo, compra)];
}

/** Las acciones que tiene un fondo (según su última cartera en la CMF) y el enlace a su ficha. */
function Adentro({
  fondo,
  nombreDe,
}: {
  fondo: FondoInversion;
  nombreDe: (clave: string) => string | null;
}) {
  const primeras = fondo.cartera.slice(0, 5);
  const enAcciones = fondo.cartera.reduce((s, c) => s + c.porcentaje, 0);
  return (
    <div className="mt-3 border-t border-border pt-3 text-sm">
      {primeras.length > 0 ? (
        <>
          <p className="text-xs text-text-muted">
            Lo que tiene adentro: {formatearPorcentaje(enAcciones / 100, 0)} en acciones que
            conocemos. Las mayores:
          </p>
          <ul
            className="mt-1.5 flex flex-col gap-1"
            aria-label={`Acciones de ${fondo.nombreCorto}`}
          >
            {primeras.map((c) => (
              <li key={c.clave} className="flex items-center gap-2 tabular-nums">
                <span className="min-w-0 flex-1 truncate text-text">
                  {nombreDe(c.clave) ?? c.clave.split(":")[1]}
                </span>
                <span
                  aria-hidden="true"
                  className="h-1.5 rounded-full bg-primary/70"
                  style={{ width: `${Math.min(100, c.porcentaje) * 0.8}px` }}
                />
                <span className="w-12 text-right text-text-muted">
                  {formatearPorcentaje(c.porcentaje / 100, 1)}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-xs text-text-muted">
          No tiene acciones de las que cotizamos: invierte en bonos, depósitos u otros fondos.
        </p>
      )}
      <a
        href={enlaceDe(fondo)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-11 items-center font-medium text-primary hover:underline"
      >
        Ver todo lo que tiene, con bonos y otros fondos, en Andes Screener
      </a>
    </div>
  );
}

/** Referencia "Tu compra $X" para el gráfico, si anotó el precio de compra. */
function referenciaCompra(compra: number | null, moneda: "CLP" | "USD") {
  return compra === null
    ? undefined
    : {
        valor: compra,
        etiqueta: `Tu compra ${formatearPrecio(compra, moneda, decimalesDe(compra))}`,
      };
}

/** Lo que se ve de un vistazo arriba del gráfico grande, como en la ficha de un terminal. */
function Cifras({ velas, moneda }: { velas: readonly Vela[]; moneda: "CLP" | "USD" }) {
  const resumen = resumirVelas(velas);
  if (!resumen) return null;
  const maximo = Math.max(...velas.map((v) => v.maximo ?? v.cierre));
  const minimo = Math.min(...velas.map((v) => v.minimo ?? v.cierre));
  const volumenes = velas.flatMap((v) => (v.volumen ? [v.volumen] : []));
  const precio = (v: number) => formatearPrecio(v, moneda, decimalesDe(v));
  const datos: [string, ReactNode][] = [
    ["Máximo", precio(maximo)],
    ["Mínimo", precio(minimo)],
    ["Cambio", <Variacion key="c" valor={resumen.cambio} />],
    ["Peor caída", formatearPorcentaje(resumen.peorCaida, 1)],
  ];
  if (volumenes.length > 0) {
    datos.push([
      "Volumen promedio",
      formatearVolumen(volumenes.reduce((s, v) => s + v, 0) / volumenes.length),
    ]);
  }
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3 lg:grid-cols-5">
      {datos.map(([nombre, valor]) => (
        <div key={nombre}>
          <dt className="text-xs text-text-muted">{nombre}</dt>
          <dd className="text-md font-semibold text-text tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Una acción a pantalla completa, con su periodo y tipo propios y paso a las demás del portafolio. */
function DetalleAccion({
  elegidas,
  inicial,
  paquete,
  periodoInicial,
  tipoInicial,
  nombreDe,
}: {
  elegidas: readonly Elegida[];
  inicial: string;
  paquete: PaqueteVelas;
  periodoInicial: Periodo;
  tipoInicial: TipoGrafico;
  nombreDe: (clave: string) => string | null;
}) {
  const [clave, setClave] = useState(inicial);
  const [periodo, setPeriodo] = useState<Periodo>(periodoInicial);
  const [tipo, setTipo] = useState<TipoGrafico>(tipoInicial);
  const { accion, inversion, ganancia } =
    elegidas.find((e) => e.inversion.clave === clave) ?? elegidas[0]!;
  const moneda = monedaDe(accion);
  const fondo = esFondo(accion);
  const velas = velasDeAccion(paquete, accion.clave, inicioPeriodo(paquete.fechas, periodo));
  const resumen = resumirVelas(velas);
  const compra = inversion.precioCompra ?? null;
  return (
    <>
      {elegidas.length > 1 && (
        <div
          role="group"
          aria-label="Acción"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
        >
          {elegidas.map((e) => (
            <button
              key={e.inversion.clave}
              type="button"
              aria-pressed={e.inversion.clave === accion.clave}
              onClick={() => setClave(e.inversion.clave)}
              className={cn(
                "h-11 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                e.inversion.clave === accion.clave
                  ? "border-primary bg-accent-soft text-text"
                  : "border-border-strong text-text-muted hover:bg-surface-2 hover:text-text",
              )}
            >
              {e.accion.nombreCorto}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-sm text-text-muted">
            {accion.nombreCorto} · {detalleDe(accion)}
          </p>
          {resumen && (
            <p className="flex flex-wrap items-baseline gap-x-3 tabular-nums">
              <span className="titulo text-4xl text-text md:text-5xl">
                {formatearPrecio(velas.at(-1)!.cierre, moneda, decimalesDe(velas.at(-1)!.cierre))}
              </span>
              <span className="text-lg font-semibold">
                <Variacion valor={resumen.cambio} />
                <span className="text-md font-normal text-text-subtle">
                  {" "}
                  en {NOMBRE_PERIODO[periodo]}
                </span>
              </span>
              {ganancia && (
                <span className="text-md">
                  <Variacion valor={ganancia.variacion} />
                  <span className="text-text-subtle"> desde tu compra</span>
                </span>
              )}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Opciones
            etiqueta="Periodo"
            opciones={OPCIONES_PERIODO}
            valor={periodo}
            alCambiar={setPeriodo}
          />
          {/* Un fondo tiene un solo valor al día: velas o barras no cambian nada. */}
          {!fondo && (
            <Opciones
              etiqueta="Tipo de gráfico"
              opciones={OPCIONES_TIPO}
              valor={tipo}
              alCambiar={setTipo}
            />
          )}
        </div>
      </div>
      {velas.length > 1 ? (
        <>
          <GraficoVelas
            key={`${accion.clave}-${periodo}`}
            velas={velas}
            tipo={tipo}
            rango={rangoConCompra(velas, compra)}
            referencia={referenciaCompra(compra, moneda)}
            formatear={(v) => formatearPrecio(v, moneda, decimalesDe(v))}
            formatearEje={(v) => formatearNumero(v, decimalesDe(v))}
            etiqueta={`${fondo ? "Valor cuota diario" : tipo === "velas" ? "Velas diarias" : "Barras diarias"} de ${accion.nombreCorto}, en grande`}
            alto="h-[max(20rem,56dvh)]"
            grande
          />
          <Cifras velas={velas} moneda={moneda} />
        </>
      ) : (
        <p className="text-md text-text-muted">
          Andes Screener no tiene precios diarios {fondo ? "de este fondo" : "de esta acción"} en
          este periodo.
        </p>
      )}
      {fondo && <Adentro fondo={accion} nombreDe={nombreDe} />}
      <p className="text-xs text-text-subtle">
        {fondo
          ? "Valor cuota diario informado a la CMF, ya descontados los costos del fondo, vía Andes Screener"
          : "Precios diarios de Yahoo Finance vía Andes Screener, con dividendos"}
        , hasta el {fechaCorta(paquete.hasta)}. Pasa el dedo o el mouse por el gráfico: la cruz
        marca el día y el valor. Describe lo que pasó: no recomienda comprar o vender.
      </p>
    </>
  );
}

function Tarjeta({
  elegida: { accion, inversion, ganancia },
  elegidas,
  paquete,
  desde,
  tipo,
  periodo,
  nombreDe,
}: {
  elegida: Elegida;
  elegidas: readonly Elegida[];
  paquete: PaqueteVelas;
  desde: number;
  tipo: TipoGrafico;
  periodo: Periodo;
  nombreDe: (clave: string) => string | null;
}) {
  const moneda = monedaDe(accion);
  const fondo = esFondo(accion);
  const velas = velasDeAccion(paquete, accion.clave, desde);
  const resumen = resumirVelas(velas);
  const compra = inversion.precioCompra ?? null;
  return (
    <article
      aria-label={accion.nombreCorto}
      className="w-[86%] shrink-0 snap-start rounded-xl border border-border bg-surface p-4 only:w-full md:w-auto"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <PantallaCompleta
            titulo="Tus acciones en grande"
            etiquetaBoton={`Ver ${accion.nombreCorto} en pantalla completa`}
            compacto
          >
            {() => (
              <DetalleAccion
                elegidas={elegidas}
                inicial={accion.clave}
                paquete={paquete}
                periodoInicial={periodo}
                tipoInicial={tipo}
                nombreDe={nombreDe}
              />
            )}
          </PantallaCompleta>
          <div className="min-w-0">
            <h3 className="truncate text-md font-semibold text-text">{accion.nombreCorto}</h3>
            <p className="truncate text-xs text-text-muted">{detalleDe(accion)}</p>
          </div>
        </div>
        {resumen && (
          <p className="shrink-0 text-right tabular-nums">
            <span className="block text-md font-semibold text-text">
              {formatearPrecio(velas.at(-1)!.cierre, moneda, decimalesDe(velas.at(-1)!.cierre))}
            </span>
            <span className="text-sm">
              <Variacion valor={resumen.cambio} />
              <span className="text-text-subtle"> en {periodo}</span>
            </span>
            {ganancia && (
              <span className="block text-sm">
                <Variacion valor={ganancia.variacion} />
                <span className="text-text-subtle"> desde tu compra</span>
              </span>
            )}
          </p>
        )}
      </header>
      {velas.length > 1 ? (
        <div className="mt-2">
          <GraficoVelas
            velas={velas}
            tipo={tipo}
            rango={rangoConCompra(velas, compra)}
            referencia={referenciaCompra(compra, moneda)}
            formatear={(v) => formatearPrecio(v, moneda, decimalesDe(v))}
            formatearEje={(v) => formatearNumero(v, decimalesDe(v))}
            etiqueta={
              fondo
                ? `Valor cuota diario de ${accion.nombreCorto} desde el ${fechaCorta(velas[0]!.fecha)}`
                : `${tipo === "velas" ? "Velas" : "Barras"} diarias de ${accion.nombreCorto} desde el ${fechaCorta(velas[0]!.fecha)}`
            }
            alto="h-52"
          />
        </div>
      ) : (
        <p className="mt-4 text-sm text-text-muted">
          Andes Screener no tiene precios diarios {fondo ? "de este fondo" : "de esta acción"} en
          este periodo.
        </p>
      )}
      {esFondo(accion) && <Adentro fondo={accion} nombreDe={nombreDe} />}
    </article>
  );
}

/** Un gráfico diario por acción, con los mismos controles para todos (small multiples). */
export function VelasAcciones({
  elegidas,
  acciones,
  velas: { datos, reintentar },
}: {
  elegidas: readonly Elegida[];
  /** Para poner nombre a las acciones que tiene cada fondo. */
  acciones: readonly AccionInversion[];
  velas: VelasDiarias;
}) {
  const nombreDe = (clave: string) => acciones.find((a) => a.clave === clave)?.nombreCorto ?? null;
  const [periodo, setPeriodo] = useState<Periodo>("3M");
  const [tipo, setTipo] = useState<TipoGrafico>("velas");
  return (
    <section aria-labelledby="velas-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="velas-titulo" className="text-xl font-semibold tracking-tight text-text">
            Tus acciones, día a día
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Apertura, máximo, mínimo y cierre de cada día, con dividendos. Abajo, cuántas acciones
            se transaron.
            {elegidas.some((e) => esFondo(e.accion)) &&
              " Los fondos mutuos tienen un solo valor al día (el valor cuota), ya descontados sus costos."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Opciones
            etiqueta="Periodo"
            opciones={OPCIONES_PERIODO}
            valor={periodo}
            alCambiar={setPeriodo}
          />
          <Opciones
            etiqueta="Tipo de gráfico"
            opciones={OPCIONES_TIPO}
            valor={tipo}
            alCambiar={setTipo}
          />
        </div>
      </div>
      {datos === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-sm text-text-muted">Andes Screener no entregó los precios diarios.</p>
          <button
            type="button"
            onClick={reintentar}
            className="inline-flex h-11 items-center rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface-2"
          >
            Reintentar
          </button>
        </div>
      ) : datos === "cargando" ? (
        <div
          aria-busy="true"
          aria-label="Cargando los precios diarios"
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {elegidas.slice(0, 3).map((e) => (
            <div key={e.inversion.clave} className="h-72 animate-pulse rounded-xl bg-surface-2" />
          ))}
        </div>
      ) : (
        <>
          <div
            // En celular se desliza de lado, una tarjeta a la vez; en pantallas grandes, grilla.
            className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 xl:grid-cols-3"
          >
            {elegidas.map((e) => (
              <Tarjeta
                key={e.inversion.clave}
                elegida={e}
                elegidas={elegidas}
                paquete={datos}
                desde={inicioPeriodo(datos.fechas, periodo)}
                tipo={tipo}
                periodo={periodo}
                nombreDe={nombreDe}
              />
            ))}
          </div>
          {elegidas.length > 1 && (
            <p className="text-xs text-text-subtle md:hidden">
              Desliza de lado para ver las {elegidas.length}.
            </p>
          )}
          <p className="text-xs text-text-subtle">
            Precios diarios de Yahoo Finance vía Andes Screener, hasta el {fechaCorta(datos.hasta)}.
            Si un día viene solo con el cierre (una raya), es porque la fuente no entregó una vela
            confiable: no la completamos. Cuando eso pasa en la mayoría de los días (hoy, casi todas
            las de Chile), se dibuja una línea con los cierres.
          </p>
        </>
      )}
    </section>
  );
}
