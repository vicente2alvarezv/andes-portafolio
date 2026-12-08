"use client";

import { Maximize2, X } from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { GraficoLineas, type SerieLinea } from "@/components/graficos/GraficoLineas";
import { claseVariacion } from "@/components/mercado/Variacion";
import { cierreAnterior, seMueve, serieEnVivo, type PuntoEnVivo } from "@/lib/calculos/en-vivo";
import { inicioPeriodo, velasPortafolio, type PaqueteVelas } from "@/lib/calculos/velas";
import {
  formatearHora,
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
  formatearVariacion,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { fechaCorta } from "./GraficoVelas";
import { Opciones } from "./Opciones";
import { CADA_SEGUNDOS, EnVivoContexto, type EstadoEnVivo } from "./useEnVivo";
import type { EstadoVelas } from "./useVelas";

type Vista = "hoy" | "1M" | "3M" | "6M" | "1A";
const VISTAS: { valor: Vista; nombre: string; titulo: string }[] = [
  { valor: "hoy", nombre: "Hoy", titulo: "Desde el cierre anterior, con cada precio que llega" },
  { valor: "1M", nombre: "1M", titulo: "Último mes" },
  { valor: "3M", nombre: "3M", titulo: "Últimos 3 meses" },
  { valor: "6M", nombre: "6M", titulo: "Últimos 6 meses" },
  { valor: "1A", nombre: "1A", titulo: "Último año" },
];

interface Props {
  claves: readonly string[];
  actual: readonly number[];
  optimizado: readonly number[];
  /** Lo que vale hoy el portafolio, en pesos; 0 si la persona no anotó montos. */
  total: number;
  base: string;
  nombreDe: (clave: string) => string;
  velas: EstadoVelas;
}

/** Un número que se enciende en verde o rojo cuando cambia, como en un terminal de bolsa. */
function Cifra({ valor, texto, className }: { valor: number; texto: string; className?: string }) {
  const [previo, setPrevio] = useState(valor);
  const [destello, setDestello] = useState<{ clase: string; n: number } | null>(null);
  // Se ajusta durante el render, al cambiar el valor (el patrón que recomienda React).
  if (valor !== previo) {
    setPrevio(valor);
    setDestello({
      clase: valor > previo ? "animate-destello-sube" : "animate-destello-baja",
      n: (destello?.n ?? 0) + 1,
    });
  }
  return (
    <span
      key={destello?.n ?? 0}
      className={cn("-mx-1 rounded-md px-1 tabular-nums", destello?.clase, className)}
    >
      {texto}
    </span>
  );
}

/** "hace 12 s", que avanza solo cada segundo. */
function useAhora() {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, []);
  return ahora;
}

function hace(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

function Estado({ envivo, ahora }: { envivo: EstadoEnVivo; ahora: number }) {
  const { cotizaciones, consultadoEn, cadaSegundos, error } = envivo;
  const moviendose = cotizaciones && seMueve(cotizaciones.actualizadoEn, ahora);
  const proxima = consultadoEn ? cadaSegundos - (ahora - consultadoEn) / 1000 : null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted tabular-nums">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-semibold",
          moviendose
            ? "border-positive/40 bg-positive-soft text-positive"
            : "border-border-strong text-text-muted",
        )}
      >
        <span aria-hidden="true" className="relative flex size-2">
          {moviendose && (
            <span className="absolute inset-0 animate-ping rounded-full bg-positive opacity-75" />
          )}
          <span
            className={cn(
              "relative size-2 rounded-full",
              moviendose ? "bg-positive" : "bg-text-subtle",
            )}
          />
        </span>
        {moviendose ? "En vivo" : "Bolsa sin movimiento"}
      </span>
      {cotizaciones?.actualizadoEn && (
        <span>Último precio {formatearHora(cotizaciones.actualizadoEn)}</span>
      )}
      {error ? (
        <span className="text-negative">No respondió la última consulta: se reintenta sola.</span>
      ) : (
        consultadoEn &&
        (cadaSegundos === CADA_SEGUNDOS ? (
          <span>Revisa cada {CADA_SEGUNDOS} segundos</span>
        ) : (
          <span>
            Consultado hace {hace(ahora - consultadoEn)}
            {proxima !== null && proxima > 0 && ` · otra vez en ${Math.ceil(proxima)} s`}
          </span>
        ))
      )}
    </p>
  );
}

/** Decimales justos para que dos marcas seguidas del eje no se lean igual. */
const decimalesPara = (paso: number) => Math.min(4, Math.max(0, Math.ceil(-Math.log10(paso))));

/** Eje en pesos: `2,15 M`, o la cifra completa si las marcas están a menos de $10.000. */
const pesosEje = (v: number, paso: number) => {
  if (v < 1e6 || paso < 1e4) return formatearNumero(v, v >= 1000 ? 0 : 2);
  const d = decimalesPara(paso / 1e6);
  return `${formatearNumero(v / 1e6, d, d)} M`;
};

/** Eje en porcentaje desde 1 (sin montos): `+0,15%`. */
const porcentajeEje = (v: number, paso: number) =>
  formatearPorcentaje(v - 1, decimalesPara(paso * 100));

/** Las dos mezclas en el periodo elegido, ya alineadas día a día. */
function seriesDiarias(
  paquete: PaqueteVelas,
  { claves, actual, optimizado, total }: Pick<Props, "claves" | "actual" | "optimizado" | "total">,
  vista: Exclude<Vista, "hoy">,
): { fechas: string[]; actual: number[]; optimizado: number[] } | null {
  const desde = inicioPeriodo(paquete.fechas, vista);
  const inicial = total > 0 ? total : 1;
  const mezcla = (pesos: readonly number[]) =>
    velasPortafolio(
      paquete,
      claves.map((clave, i) => ({ clave, peso: pesos[i] ?? 0 })),
      desde,
      inicial,
    );
  const a = mezcla(actual);
  const b = mezcla(optimizado);
  if (!a || !b || a.velas.length !== b.velas.length || a.velas.length < 2) return null;
  return {
    fechas: a.velas.map((v) => v.fecha),
    actual: a.velas.map((v) => v.cierre),
    optimizado: b.velas.map((v) => v.cierre),
  };
}

/** Valores, cambio y gráfico de la vista elegida. */
function useVista(props: Props, envivo: EstadoEnVivo, vista: Vista) {
  const { cotizaciones, fotos, referencia } = envivo;
  const { claves, actual, optimizado, total, velas } = props;
  const hoy = useMemo((): PuntoEnVivo[] | null => {
    if (!cotizaciones || !referencia) return null;
    const cierre = cierreAnterior(cotizaciones, claves);
    if (!cierre) return null;
    return serieEnVivo({ claves, actual, optimizado, total, referencia, cierre, fotos });
  }, [cotizaciones, fotos, referencia, claves, actual, optimizado, total]);

  const diarias = useMemo(
    () =>
      vista === "hoy" || typeof velas === "string"
        ? null
        : seriesDiarias(velas, { claves, actual, optimizado, total }, vista),
    [vista, velas, claves, actual, optimizado, total],
  );

  if (vista === "hoy") {
    if (!hoy) return null;
    const ultimo = hoy.at(-1)!;
    return {
      etiquetas: hoy.map((p) => (p.t ? formatearHora(p.t) : "Cierre anterior")),
      actual: hoy.map((p) => p.actual),
      optimizado: hoy.map((p) => p.optimizado),
      inicio: { actual: hoy[0]!.actual, optimizado: hoy[0]!.optimizado },
      fin: ultimo,
      enDesarrollo: hoy.length < 3,
    };
  }
  if (!diarias) return null;
  return {
    etiquetas: diarias.fechas.map(fechaCorta),
    actual: diarias.actual,
    optimizado: diarias.optimizado,
    inicio: { actual: diarias.actual[0]!, optimizado: diarias.optimizado[0]! },
    fin: { actual: diarias.actual.at(-1)!, optimizado: diarias.optimizado.at(-1)! },
    enDesarrollo: false,
  };
}

/**
 * "Tu portafolio hoy" y el optimizado, con cada precio que llega: chico dentro del antes y después,
 * y a pantalla completa con un toque.
 */
export function PanelEnVivo(props: Props) {
  // La consulta vive en "Mi portafolio": la misma mueve la lista y los gráficos día a día.
  const envivo = useContext(EnVivoContexto);
  const ahora = useAhora();
  const [abierto, setAbierto] = useState(false);
  const [vista, setVista] = useState<Vista>("hoy");
  const [elegido, setElegido] = useState<number | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const datos = useVista(props, envivo, abierto ? vista : "hoy");
  const conMontos = props.total > 0;

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  const formatear = (v: number) => (conMontos ? formatearPrecio(v, "CLP", 0) : "");
  const cambioDe = (fin: number, inicio: number) => fin / inicio - 1;

  const tarjetas = (grande: boolean, i: number | null) => {
    if (!datos) return null;
    const k = i ?? datos.actual.length - 1;
    const filas = [
      {
        nombre: props.base,
        valor: datos.actual[k]!,
        inicio: datos.inicio.actual,
        punto: "bg-neutral",
      },
      {
        nombre: "Optimizado",
        valor: datos.optimizado[k]!,
        inicio: datos.inicio.optimizado,
        punto: "bg-primary",
      },
    ];
    return (
      <dl className={cn("grid grid-cols-2", grande ? "gap-6 md:gap-10" : "gap-3")}>
        {filas.map((f) => {
          const cambio = cambioDe(f.valor, f.inicio);
          return (
            <div key={f.nombre} className="min-w-0">
              <dt className="flex items-center gap-2 truncate text-sm text-text-muted">
                <span aria-hidden="true" className={cn("h-1 w-4 shrink-0 rounded-full", f.punto)} />
                {f.nombre}
              </dt>
              {conMontos && (
                <dd
                  className={cn(
                    "titulo text-text",
                    grande ? "text-3xl md:text-5xl" : "text-xl md:text-2xl",
                  )}
                >
                  <Cifra valor={Math.round(f.valor)} texto={formatear(f.valor)} />
                </dd>
              )}
              <dd
                className={cn(
                  "font-medium tabular-nums",
                  claseVariacion(cambio),
                  conMontos ? "text-sm" : grande ? "titulo text-3xl md:text-5xl" : "titulo text-xl",
                )}
              >
                {conMontos && (
                  <>
                    {f.valor - f.inicio < 0 ? "−" : "+"}
                    {formatearPrecio(Math.abs(f.valor - f.inicio), "CLP", 0)}{" "}
                  </>
                )}
                {conMontos ? `(${formatearVariacion(cambio)})` : formatearVariacion(cambio)}
              </dd>
            </div>
          );
        })}
      </dl>
    );
  };

  const series: SerieLinea[] | null = datos && [
    { nombre: props.base, valores: datos.actual, tono: "neutral" },
    { nombre: "Optimizado", valores: datos.optimizado, tono: "primary" },
  ];
  const medio = datos ? Math.floor((datos.etiquetas.length - 1) / 2) : 0;

  return (
    <section
      aria-labelledby="en-vivo-titulo"
      className="rounded-xl border border-border bg-bg/40 p-3 md:p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="en-vivo-titulo" className="text-md font-semibold text-text">
            Hoy: {props.base.toLowerCase()} y el optimizado
          </h3>
          <div className="mt-1">
            <Estado envivo={envivo} ahora={ahora} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setVista("hoy");
            setAbierto(true);
          }}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-primary/50 bg-accent-soft px-4 text-sm font-semibold text-text hover:bg-primary/25"
        >
          <Maximize2 aria-hidden="true" className="size-4" />
          Ampliar
        </button>
      </div>
      <div className="mt-3">
        {datos ? (
          tarjetas(false, null)
        ) : (
          <p className="text-sm text-text-muted">
            {envivo.error
              ? "Andes Screener no entregó los precios de ahora."
              : "Trayendo los precios de ahora…"}
          </p>
        )}
      </div>
      <p className="mt-2 text-xs text-text-subtle">
        Los dos parten del mismo monto al cierre anterior. El optimizado es lo que habrías tenido
        hoy con ese reparto: solo describe lo que pasó.
      </p>

      <dialog
        ref={dialogo}
        aria-labelledby="en-vivo-grande-titulo"
        onClose={() => setAbierto(false)}
        onCancel={() => setAbierto(false)}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-bg p-0 text-text backdrop:bg-black/70"
      >
        {abierto && (
          <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-4 overflow-y-auto px-4 py-4 *:shrink-0 md:px-8 md:py-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="en-vivo-grande-titulo" className="titulo text-2xl text-text md:text-3xl">
                  {props.base} y optimizado
                </h2>
                <div className="mt-1.5">
                  <Estado envivo={envivo} ahora={ahora} />
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setAbierto(false)}
                className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong text-text hover:bg-surface-2"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Opciones
                etiqueta="Periodo"
                opciones={VISTAS}
                valor={vista}
                alCambiar={(v) => {
                  setVista(v);
                  setElegido(null);
                }}
              />
              {datos && elegido !== null && (
                <p className="text-sm text-text-muted tabular-nums">{datos.etiquetas[elegido]}</p>
              )}
            </div>

            <div aria-live="polite">{tarjetas(true, elegido)}</div>

            <div className="shrink-0">
              {datos && series ? (
                <GraficoLineas
                  key={vista}
                  series={series}
                  elegido={elegido}
                  alElegir={setElegido}
                  formatearEje={conMontos ? pesosEje : porcentajeEje}
                  etiquetasX={[
                    datos.etiquetas[0]!,
                    ...(datos.etiquetas.length > 4 ? [datos.etiquetas[medio]!] : []),
                    datos.etiquetas.at(-1)!,
                  ]}
                  referencia={{
                    valor: datos.inicio.actual,
                    etiqueta: vista === "hoy" ? "Cierre anterior" : "Inicio",
                  }}
                  etiqueta={`${props.base} y optimizado, ${VISTAS.find((v) => v.valor === vista)!.titulo.toLowerCase()}`}
                  alto="h-[max(18rem,50dvh)]"
                  pulso={vista === "hoy"}
                />
              ) : (
                <p className="text-md text-text-muted">
                  {vista !== "hoy" && props.velas === "cargando"
                    ? "Cargando los precios diarios…"
                    : "No hay precios suficientes para dibujar este periodo."}
                </p>
              )}
            </div>

            {vista === "hoy" && datos?.enDesarrollo && (
              <p className="text-sm text-text-muted">
                El gráfico de hoy revisa los precios cada {CADA_SEGUNDOS} segundos y suma un punto
                con cada precio nuevo que llega (Andes los renueva cada 5 segundos los de EE.UU. y
                cada 15 los de Chile, con la bolsa abierta). Deja esta pantalla abierta y lo verás
                crecer.
              </p>
            )}

            <Acciones {...props} envivo={envivo} />

            <p className="text-xs text-text-subtle">
              Precios de Yahoo Finance vía Andes Screener.
              {props.claves.some((c) => c.startsWith("chile:")) &&
                ` Las acciones chilenas llegan con unos ${envivo.cotizaciones?.retrasoMinutos || 20} min de retraso; las de EE.UU., al momento.`}{" "}
              Las acciones de EE.UU. se pasan a pesos con el dólar de ahora. Describe lo que pasó:
              no proyecta nada ni recomienda comprar o vender.
            </p>
          </div>
        )}
      </dialog>
    </section>
  );
}

/** Cada acción con su precio y su variación de hoy, encendiéndose cuando cambia. */
function Acciones({
  claves,
  actual,
  optimizado,
  nombreDe,
  envivo,
}: Props & { envivo: EstadoEnVivo }) {
  const precios = envivo.cotizaciones?.precios;
  if (!precios) return null;
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Precio de hoy de cada acción</caption>
        <thead>
          <tr className="border-b border-border text-xs text-text-muted">
            <th scope="col" className="px-3 py-2 font-medium">
              Acción
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Precio
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Hoy
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Reparto
            </th>
          </tr>
        </thead>
        <tbody>
          {claves.map((clave, i) => {
            const [precio, variacion] = precios[clave] ?? [null, null];
            const usd = clave.startsWith("internacional:");
            return (
              <tr key={clave} className="border-b border-border last:border-b-0">
                <th scope="row" className="max-w-40 truncate px-3 py-2.5 font-medium text-text">
                  {nombreDe(clave)}
                </th>
                <td className="px-2 py-2.5 text-right text-text">
                  {precio === null ? (
                    "—"
                  ) : (
                    <Cifra valor={precio} texto={formatearPrecio(precio, usd ? "USD" : "CLP")} />
                  )}
                </td>
                <td
                  className={cn("px-2 py-2.5 text-right tabular-nums", claseVariacion(variacion))}
                >
                  {variacion === null ? "—" : formatearVariacion(variacion)}
                </td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap text-text-muted tabular-nums">
                  {formatearPorcentaje(actual[i]!, 0)}
                  <span aria-hidden="true" className="mx-1 text-text-subtle">
                    →
                  </span>
                  <span className="sr-only"> pasa a </span>
                  <span className="font-semibold text-text">
                    {formatearPorcentaje(optimizado[i]!, 0)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
