import { ArrowDown } from "lucide-react";
import { claseVariacion } from "@/components/mercado/Variacion";
import type { Recorrido } from "@/lib/calculos/recorrido";
import type { Ejemplo } from "@/lib/ejemplo";
import {
  formatearFecha,
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
  formatearVariacion,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const pesos = (v: number) => formatearPrecio(v, "CLP", 0);

/** Línea y área de una serie en un cuadro de 100 × 100, con el mismo rango para las dos. */
function trazo(valores: readonly number[], minimo: number, maximo: number) {
  const ultimo = valores.length - 1;
  const puntos = valores.map(
    (v, k) =>
      `${((k / ultimo) * 100).toFixed(2)},${((1 - (v - minimo) / (maximo - minimo)) * 100).toFixed(2)}`,
  );
  const linea = `M${puntos.join(" L")}`;
  return { linea, area: `${linea} L100,100 L0,100 Z` };
}

function Panel({
  momento,
  nombre,
  valores,
  rango,
  cambio,
  peorCaida,
  tono,
  fantasma,
  propio,
}: {
  propio?: number;
  momento: string;
  nombre: string;
  valores: readonly number[];
  rango: readonly [number, number];
  cambio: number;
  peorCaida: number;
  tono: "neutral" | "primary";
  /** La otra serie, tenue, para comparar sobre el mismo gráfico. */
  fantasma?: readonly number[];
}) {
  const principal = trazo(valores, ...rango);
  const otra = fantasma && trazo(fantasma, ...rango);
  const destacado = tono === "primary";
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-xl border p-3 md:p-4",
        destacado ? "border-primary/45 bg-accent-soft" : "border-border bg-bg/50",
      )}
    >
      <p
        className={cn(
          "text-2xs font-semibold tracking-widest uppercase",
          destacado ? "text-primary" : "text-text-subtle",
        )}
      >
        {momento}
      </p>
      <p className="mt-0.5 truncate text-sm font-medium text-text">{nombre}</p>
      <p
        className={cn(
          "mt-2 titulo text-xl tabular-nums sm:text-2xl",
          destacado ? "text-text" : "text-text-muted",
        )}
      >
        {pesos(valores.at(-1)!)}
      </p>
      <p className="text-sm tabular-nums">
        <span className={cn("font-semibold", claseVariacion(cambio))}>
          {formatearVariacion(cambio, 1)}
        </span>{" "}
        <span className="text-text-muted">en el año</span>
      </p>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="mt-3 h-20 w-full animate-revelar overflow-visible md:h-24"
      >
        <defs>
          <linearGradient id={`relleno-${tono}`} x1="0" x2="0" y1="0" y2="1">
            <stop
              offset="0%"
              stopColor={destacado ? "var(--accent)" : "var(--neutral)"}
              stopOpacity={destacado ? 0.35 : 0.2}
            />
            <stop
              offset="100%"
              stopColor={destacado ? "var(--accent)" : "var(--neutral)"}
              stopOpacity={0}
            />
          </linearGradient>
        </defs>
        <path d={principal.area} fill={`url(#relleno-${tono})`} />
        {otra && (
          <path
            d={otra.linea}
            className="text-neutral"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.45}
            strokeWidth={1.25}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        )}
        <path
          d={principal.linea}
          className={destacado ? "text-primary" : "text-neutral"}
          fill="none"
          stroke="currentColor"
          strokeWidth={destacado ? 2.25 : 1.75}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <dl className="mt-2 grid gap-0.5 text-xs tabular-nums">
        {propio !== undefined && (
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">Riesgo propio</dt>
            <dd className={cn("font-semibold", destacado ? "text-primary" : "text-text-muted")}>
              {formatearPorcentaje(propio, 1)}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <dt className="text-text-muted">Peor caída</dt>
          <dd className="text-text-muted">{formatearPorcentaje(peorCaida, 1)}</dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * Qué pasó, en una frase honesta: si el optimizado rindió menos, también se dice. Lo que el cálculo
 * busca es menos riesgo propio, así que eso se cuenta aparte del retorno.
 */
function Veredicto({
  recorrido,
  propio,
  variacion,
}: {
  recorrido: Recorrido;
  propio: Propio | null;
  variacion: Propio | null;
}) {
  const diferencia = recorrido.optimizado.at(-1)! - recorrido.iguales.at(-1)!;
  // Lo que Cumbre busca va primero: cuánto menos se movió la plata ese año.
  const seMovioMenos = variacion && variacion.optimizado < variacion.iguales - 0.005;
  const vaiven = seMovioMenos ? (
    <>
      El optimizado se movió menos:{" "}
      <strong className="font-semibold text-primary">
        {formatearPorcentaje(variacion.optimizado, 1)}
      </strong>{" "}
      al año frente a {formatearPorcentaje(variacion.iguales, 1)}.{" "}
    </>
  ) : null;
  const puntos = (recorrido.cambio.optimizado - recorrido.cambio.iguales) * 100;
  const cifra = `${formatearNumero(Math.abs(puntos), 1, 1)} ${Math.abs(puntos) >= 0.95 && Math.abs(puntos) < 1.05 ? "punto" : "puntos"}`;
  // Medio punto o menos no es una diferencia que valga la pena contar.
  const menosPropio = propio && propio.optimizado < propio.iguales - 0.005;
  const monto = (
    <strong
      className={cn(
        "font-semibold whitespace-nowrap",
        diferencia >= 0 ? "text-positive" : "text-negative",
      )}
    >
      {diferencia >= 0 ? "+" : "−"}
      {pesos(Math.abs(diferencia))}
    </strong>
  );
  if (vaiven)
    return (
      <>
        {vaiven}
        {Math.abs(puntos) < 1 ? "Rindieron casi lo mismo" : "Y terminó"} con {monto} ({cifra}{" "}
        {puntos > 0 ? "arriba" : "abajo"}).
      </>
    );
  return (
    <>
      {Math.abs(puntos) < 1 ? (
        <>
          Rindieron casi lo mismo: el optimizado terminó {monto} ({cifra}{" "}
          {puntos > 0 ? "arriba" : "abajo"}
        </>
      ) : (
        <>
          El optimizado terminó {monto} ({cifra} {puntos > 0 ? "arriba" : "abajo"}
        </>
      )}
      )
      {menosPropio ? (
        <>
          , con menos riesgo propio:{" "}
          <strong className="font-semibold text-primary">
            {formatearPorcentaje(propio.optimizado, 1)}
          </strong>{" "}
          frente a {formatearPorcentaje(propio.iguales, 1)}.
        </>
      ) : (
        "."
      )}
    </>
  );
}

/** Riesgo propio de cada mezcla en el mismo año del recorrido (anual, con retornos semanales). */
interface Propio {
  iguales: number;
  optimizado: number;
}

/**
 * La portada en una tarjeta: la misma plata en las mismas seis empresas, repartida de dos formas
 * hace un año, y lo que valía cada una al final. Datos reales, pasado y sin proyectar nada.
 */
export function AntesDespues({ ejemplo, recorrido }: { ejemplo: Ejemplo; recorrido: Recorrido }) {
  const todos = [...recorrido.iguales, ...recorrido.optimizado];
  const minimo = Math.min(...todos);
  const maximo = Math.max(...todos);
  const aire = (maximo - minimo) * 0.06 || 1;
  const rango = [minimo - aire, maximo + aire] as const;
  const medidas = ejemplo.prueba?.medidas;
  const propio = medidas
    ? { iguales: medidas.actual.propio, optimizado: medidas.optimizado.propio }
    : null;
  return (
    <figure className="relative rounded-2xl border border-border-strong bg-surface/90 p-4 shadow-2xl shadow-black/25 backdrop-blur md:p-6">
      <figcaption>
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="text-base font-semibold text-text">
            Un caso real: {pesos(recorrido.inicial)} en 6 empresas
          </span>
          <span className="text-xs text-text-subtle">
            {formatearFecha(recorrido.desde)} → {formatearFecha(recorrido.hasta)}
          </span>
        </p>
        <p className="mt-1.5 text-sm text-text-muted">
          Mismas empresas, misma plata. Solo cambia cuánto va a cada una.
        </p>
      </figcaption>

      <div className="mt-4 grid grid-cols-2 gap-2.5 md:gap-3">
        <Panel
          momento="Antes"
          nombre="Partes iguales"
          valores={recorrido.iguales}
          rango={rango}
          cambio={recorrido.cambio.iguales}
          peorCaida={recorrido.peorCaida.iguales}
          propio={propio?.iguales}
          tono="neutral"
        />
        <Panel
          momento="Después"
          nombre="Optimizado"
          valores={recorrido.optimizado}
          rango={rango}
          cambio={recorrido.cambio.optimizado}
          peorCaida={recorrido.peorCaida.optimizado}
          propio={propio?.optimizado}
          tono="primary"
          fantasma={recorrido.iguales}
        />
      </div>

      <p className="mt-4 text-md text-text tabular-nums">
        <Veredicto
          recorrido={recorrido}
          propio={propio}
          variacion={
            medidas
              ? { iguales: medidas.actual.variacion, optimizado: medidas.optimizado.variacion }
              : null
          }
        />
      </p>
      <p className="mt-1.5 text-sm text-text-muted">
        Cumbre no busca ganarle al mercado: busca que tu plata dependa menos de lo que le pase a una
        sola empresa.
      </p>

      <ul aria-label="Las seis empresas" className="mt-3 flex flex-wrap gap-1.5">
        {ejemplo.empresas.map((e) => (
          <li
            key={e.clave}
            className="rounded-full border border-border bg-bg/40 px-2.5 py-1 text-xs text-text-muted"
          >
            {e.nombre}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-3">
        <p className="text-xs text-text-subtle">
          El reparto se eligió solo con datos hasta el {formatearFecha(recorrido.desde)} y no se
          tocó después. Lo que pasó antes no asegura lo que viene.
        </p>
        <a
          href="#ejemplo"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          Ver el caso completo
          <ArrowDown aria-hidden="true" className="size-4" />
        </a>
      </div>
    </figure>
  );
}
