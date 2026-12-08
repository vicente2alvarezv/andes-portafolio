"use client";

import { Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  medir,
  optimizar,
  probarUltimoAño,
  type Cartera,
  type Medidas,
  type Objetivo,
} from "@/lib/calculos/analisis-inversiones";
import { topePorAccion } from "@/lib/calculos/cartera";
import {
  formatearFecha,
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
} from "@/lib/format";
import {
  crearPortafolio,
  LARGO_NOMBRE,
  repartirMonto,
  type ClaveInversion,
} from "@/lib/inversiones";
import { cn } from "@/lib/utils";
import { GraficoMezclas } from "./GraficoMezclas";
import { GraficoPrueba } from "./GraficoPrueba";
import { PanelEnVivo } from "./PanelEnVivo";
import type { EstadoVelas } from "./useVelas";

const OBJETIVOS: Record<Objetivo, { nombre: string; texto: string }> = {
  propio: {
    nombre: "Menos riesgo propio",
    texto:
      "Busca la mezcla donde los problemas de una sola empresa pesan menos. Según el CAPM, ese es el riesgo que se puede sacar diversificando.",
  },
  variacion: {
    nombre: "Menos variación",
    texto: "Busca la mezcla que menos subió y bajó en total, sea por las empresas o por la bolsa.",
  },
  parejo: {
    nombre: "Riesgo parejo",
    texto: "Reparte para que cada acción aporte la misma cuota de riesgo. Ninguna manda.",
  },
};

const pct = (v: number) => formatearPorcentaje(v, 0);

const MEDIDAS: readonly { campo: keyof Medidas; titulo: string; texto: string }[] = [
  { campo: "propio", titulo: "Riesgo propio", texto: "Lo que se mueve por cosas de cada empresa" },
  { campo: "variacion", titulo: "Variación al año", texto: "Cuánto sube y baja en total" },
  { campo: "peorSemana", titulo: "Peor semana", texto: "La semana que más cayó" },
  { campo: "peorCaida", titulo: "Mayor caída", texto: "La mayor baja desde un máximo" },
];

/** Diferencia de tamaño en puntos porcentuales: `6,8 pts menos` / `1,2 pts más`. */
function puntos(diferencia: number) {
  const valor = Number((diferencia * 100).toFixed(1));
  if (valor === 0) return "Igual";
  return `${formatearNumero(Math.abs(valor), 1, 1)} pts ${valor > 0 ? "más" : "menos"}`;
}

/** Antes y después de cada medida. Más riesgo nunca se pinta como bueno ni malo: se dice. */
function Medida({
  titulo,
  texto,
  antes,
  despues,
  destacada,
}: (typeof MEDIDAS)[number] & { antes: number; despues: number; destacada: boolean }) {
  // Las caídas son negativas: "menos riesgo" es un número más cerca de cero.
  const tamaño = (v: number) => Math.abs(v);
  const baja = tamaño(despues) < tamaño(antes) - 0.0005;
  const sube = tamaño(despues) > tamaño(antes) + 0.0005;
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-xl border p-3 md:p-4",
        destacada ? "border-primary/40 bg-accent-soft" : "border-border bg-bg/40",
      )}
    >
      <dt className="text-sm font-medium text-text">{titulo}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
        <span className="text-md text-text-muted">
          <span className="sr-only">antes </span>
          {formatearPorcentaje(antes, 1)}
        </span>
        <span aria-hidden="true" className="text-text-subtle">
          →
        </span>
        <span className={cn("titulo text-2xl", destacada ? "text-primary" : "text-text")}>
          <span className="sr-only">optimizado </span>
          {formatearPorcentaje(despues, 1)}
        </span>
      </dd>
      <dd className="text-xs text-text-muted">
        {baja || sube ? puntos(tamaño(despues) - tamaño(antes)) : "Igual"}
        <span className="hidden md:inline"> · {texto}</span>
      </dd>
    </div>
  );
}

function Pesos({
  cartera,
  pesos,
  total,
  nombreDe,
  base,
}: {
  cartera: Cartera;
  pesos: readonly number[];
  total: number;
  nombreDe: (clave: string) => string;
  base: string;
}) {
  // Al abrir, las barras optimizadas parten desde las actuales y se mueven a su lugar: se ve el cambio.
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => setListo(true));
    return () => cancelAnimationFrame(cuadro);
  }, []);
  const mostrados = listo ? pesos : cartera.actual;
  const maximo = Math.max(...pesos, ...cartera.actual);
  const barra = "block h-2 rounded-r-sm transition-[width] duration-700 ease-suave";
  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-muted">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2 w-5 rounded-r-sm bg-neutral" />
          {base}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2 w-5 rounded-r-sm bg-primary" />
          Optimizado
        </span>
      </p>
      <ul aria-label="Cuánto de cada acción" className="flex flex-col gap-4">
        {cartera.claves.map((clave, i) => (
          <li key={clave}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-md font-medium text-text">{nombreDe(clave)}</span>
              <span className="shrink-0 text-md tabular-nums">
                <span className="text-text-muted">{pct(cartera.actual[i]!)}</span>
                <span aria-hidden="true" className="mx-1.5 text-text-subtle">
                  →
                </span>
                <span className="sr-only"> pasa a </span>
                <span className="font-semibold text-text">{pct(pesos[i]!)}</span>
              </span>
            </div>
            <div aria-hidden="true" className="mt-1.5 flex flex-col gap-0.5">
              <span
                className={cn(barra, "bg-neutral")}
                style={{ width: `${(cartera.actual[i]! / maximo) * 100}%` }}
              />
              <span
                className={cn(barra, "bg-primary")}
                style={{ width: `${(mostrados[i]! / maximo) * 100}%` }}
              />
            </div>
            {total > 0 && (
              <p className="mt-1 text-xs text-text-muted tabular-nums">
                {formatearPrecio(total * cartera.actual[i]!, "CLP", 0)} →{" "}
                {formatearPrecio(total * pesos[i]!, "CLP", 0)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Antes y después: el portafolio de la persona (o partes iguales, si no puso montos) frente a la
 * mezcla optimizada. Se muestra apenas hay dos acciones que se pueden optimizar, sin otro clic.
 */
export function PortafolioOptimizado({
  cartera,
  nombre,
  total,
  nombreDe,
  velas,
}: {
  cartera: Cartera;
  nombre: string;
  total: number;
  nombreDe: (clave: string) => string;
  velas: EstadoVelas;
}) {
  const [objetivo, setObjetivo] = useState<Objetivo>("propio");
  const { pesos, antes, despues, prueba } = useMemo(() => {
    const optimos = optimizar(cartera, objetivo);
    return {
      pesos: optimos,
      antes: medir(cartera, cartera.actual),
      despues: medir(cartera, optimos),
      prueba: probarUltimoAño(cartera, objetivo),
    };
  }, [cartera, objetivo]);
  const base = cartera.conMontos ? "Tu portafolio" : "Partes iguales";

  const guardar = () => {
    crearPortafolio(
      `${nombre.slice(0, LARGO_NOMBRE - 11)} optimizado`,
      repartirMonto(cartera.claves as ClaveInversion[], pesos, total),
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section
      aria-labelledby="optimizado-titulo"
      className="relative isolate overflow-hidden rounded-2xl border border-border-strong bg-surface p-4 md:p-7"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(55%_45%_at_100%_0%,var(--brillo-2),transparent_70%)]"
      />
      <p className="text-sm font-semibold tracking-wide text-primary uppercase">Antes y después</p>
      <h2 id="optimizado-titulo" className="mt-1.5 titulo text-2xl text-text md:text-3xl">
        {base} y optimizado
      </h2>
      <p className="mt-2 max-w-2xl text-md text-text-muted">
        Las mismas empresas y la misma plata, repartidas para que pesen menos los problemas de una
        sola. Con precios desde el {formatearFecha(cartera.fechas[0]!)}. No es una recomendación.
      </p>

      <dl
        aria-label={`Riesgo: ${base.toLowerCase()} y optimizado`}
        className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3"
      >
        {MEDIDAS.map((m) => (
          <Medida
            key={m.campo}
            {...m}
            antes={antes[m.campo]}
            despues={despues[m.campo]}
            destacada={m.campo === "propio"}
          />
        ))}
      </dl>

      <div
        role="group"
        aria-label="Qué buscar"
        className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0"
      >
        {(Object.keys(OBJETIVOS) as Objetivo[]).map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={o === objetivo}
            onClick={() => setObjetivo(o)}
            className={cn(
              "h-11 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
              o === objetivo
                ? "border-primary bg-accent-soft text-text"
                : "border-border-strong text-text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            {OBJETIVOS[o].nombre}
          </button>
        ))}
      </div>
      <p className="mt-2 max-w-2xl text-sm text-text-muted">{OBJETIVOS[objetivo].texto}</p>

      <div className="mt-6 grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="flex flex-col gap-5">
          <Pesos cartera={cartera} pesos={pesos} total={total} nombreDe={nombreDe} base={base} />
          {objetivo !== "parejo" && (
            <p className="text-xs text-text-subtle">
              Máximo {pct(topePorAccion(cartera.claves.length))} por acción, para que no quede todo
              en una.
            </p>
          )}
          {total > 0 && (
            <button
              type="button"
              onClick={guardar}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-strong px-5 text-sm font-semibold text-text hover:bg-surface-2 md:self-start"
            >
              <Save aria-hidden="true" className="size-4" />
              Guardar como otro portafolio
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <PanelEnVivo
            claves={cartera.claves}
            actual={cartera.actual}
            optimizado={pesos}
            total={total}
            base={base}
            nombreDe={nombreDe}
            velas={velas}
          />
          <GraficoMezclas
            velas={velas}
            claves={cartera.claves}
            mezclas={[
              { nombre: base, pesos: cartera.actual, clase: "bg-neutral" },
              { nombre: "Optimizado", pesos, clase: "bg-primary" },
            ]}
            total={total}
            nombreDe={nombreDe}
          />
        </div>
      </div>

      <div className="mt-8 border-t border-border pt-6">
        {prueba ? (
          <GraficoPrueba prueba={prueba} base={base} />
        ) : (
          <p className="text-sm text-text-muted">
            Para probar la mezcla con datos que no vio hacen falta dos años de historia en común.
          </p>
        )}
      </div>
      <p className="mt-6 text-xs text-text-subtle">
        Riesgo medido con retornos semanales en pesos desde el {formatearFecha(cartera.fechas[0]!)}.
        Describe lo que ya pasó: no proyecta rentabilidades ni recomienda comprar o vender.
      </p>
    </section>
  );
}
