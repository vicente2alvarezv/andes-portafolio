import type { CSSProperties } from "react";
import { GraficoPrueba } from "@/components/inversiones/GraficoPrueba";
import { MERCADOS } from "@/config/mercados";
import type { Ejemplo as DatosEjemplo } from "@/lib/ejemplo";
import { formatearFecha, formatearPorcentaje } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Vista previa para la portada: el reparto propuesto, como se ve en la herramienta. */
export function VistaPrevia({ ejemplo }: { ejemplo: DatosEjemplo }) {
  const { iguales, optimizado } = ejemplo.medidas;
  const orden = [...ejemplo.empresas].sort((a, b) => b.optimizado - a.optimizado);
  const mayor = Math.max(orden[0]!.optimizado, orden[0]!.iguales);
  return (
    <figure className="relative rounded-2xl border border-border-strong bg-surface/90 p-5 shadow-2xl shadow-black/20 backdrop-blur md:p-6">
      <figcaption className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <span className="text-base font-semibold text-text">Antes y después</span>
        <span className="text-sm text-text-subtle">Ejemplo con datos reales</span>
      </figcaption>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-4 rounded-full bg-neutral" />
          Partes iguales
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-4 rounded-full bg-primary" />
          Optimizado
        </span>
      </p>
      <ul className="mt-4 flex flex-col gap-3">
        {orden.map((e, i) => (
          <li key={e.clave}>
            <div className="flex items-baseline justify-between gap-3 text-base">
              <span className="truncate font-medium text-text">{e.nombre}</span>
              <span className="shrink-0 tabular-nums">
                <span className="text-text-muted">{formatearPorcentaje(e.iguales, 0)}</span>
                <span aria-hidden="true" className="mx-1.5 text-text-subtle">
                  →
                </span>
                <span className="sr-only"> pasa a </span>
                <span className="font-semibold text-text">
                  {formatearPorcentaje(e.optimizado, 0)}
                </span>
              </span>
            </div>
            <div aria-hidden="true" className="mt-1.5 flex flex-col gap-0.5">
              <span
                className="block h-1.5 rounded-full bg-neutral/70"
                style={{ width: `${(e.iguales / mayor) * 100}%` }}
              />
              {/* Parte del largo de partes iguales y se mueve hasta el optimizado: se ve el cambio. */}
              <span
                className="block h-1.5 animate-desde-iguales rounded-full bg-primary"
                style={
                  {
                    width: `${(e.optimizado / mayor) * 100}%`,
                    "--desde": `${(e.iguales / mayor) * 100}%`,
                    animationDelay: `${300 + i * 80}ms`,
                  } as CSSProperties
                }
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border pt-4">
        <div>
          <p className="text-sm text-text-muted">Riesgo propio en partes iguales</p>
          <p className="mt-0.5 titulo text-2xl text-text-muted tabular-nums">
            {formatearPorcentaje(iguales.propio, 1)}
          </p>
        </div>
        <div>
          <p className="text-sm text-text-muted">Con este reparto</p>
          <p className="mt-0.5 titulo text-2xl text-primary tabular-nums">
            {formatearPorcentaje(optimizado.propio, 1)}
          </p>
        </div>
      </div>
    </figure>
  );
}

function Medida({
  etiqueta,
  detalle,
  iguales,
  optimizado,
}: {
  etiqueta: string;
  detalle: string;
  iguales: number;
  optimizado: number;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
      <p className="text-base font-semibold text-text">{etiqueta}</p>
      <p className="text-sm text-text-muted">{detalle}</p>
      <dl className="mt-auto grid grid-cols-2 gap-2 pt-2 tabular-nums">
        <div>
          <dt className="text-sm text-text-subtle">Partes iguales</dt>
          <dd className="titulo text-2xl text-text-muted">{formatearPorcentaje(iguales, 1)}</dd>
        </div>
        <div>
          <dt className="text-sm text-text-subtle">Propuesta</dt>
          <dd className="titulo text-2xl text-text">{formatearPorcentaje(optimizado, 1)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** El ejemplo completo: proporciones, medidas y la prueba con el último año. */
export function EjemploCompleto({ ejemplo }: { ejemplo: DatosEjemplo }) {
  const { iguales, optimizado } = ejemplo.medidas;
  return (
    <div className="flex flex-col gap-8">
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-base">
          <caption className="sr-only">Proporción de cada empresa</caption>
          <thead>
            <tr className="border-b border-border text-sm text-text-muted">
              <th scope="col" className="px-4 py-3 font-medium">
                Empresa
              </th>
              <th scope="col" className="px-2 py-3 text-right font-medium">
                Partes iguales
              </th>
              <th scope="col" className="w-2/5 px-4 py-3 font-medium">
                Propuesta
              </th>
            </tr>
          </thead>
          <tbody>
            {ejemplo.empresas.map((e) => (
              <tr key={e.clave} className="border-b border-border last:border-b-0">
                <th scope="row" className="px-4 py-3 font-medium text-text">
                  <span className="block truncate">{e.nombre}</span>
                  <span className="block text-sm font-normal text-text-subtle">
                    {MERCADOS[e.mercado].nombre}
                  </span>
                </th>
                <td className="px-2 py-3 text-right text-text-muted tabular-nums">
                  {formatearPorcentaje(e.iguales, 0)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="w-10 shrink-0 text-right font-semibold text-text tabular-nums">
                      {formatearPorcentaje(e.optimizado, 0)}
                    </span>
                    <span aria-hidden="true" className="h-2 flex-1 rounded-full bg-surface-3">
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          e.optimizado >= e.iguales ? "bg-primary" : "bg-primary/55",
                        )}
                        style={{ width: `${Math.min(100, e.optimizado * 250)}%` }}
                      />
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Medida
          etiqueta="Riesgo propio"
          detalle="Lo que se mueve por cosas de cada empresa. Es lo que el cálculo busca bajar."
          iguales={iguales.propio}
          optimizado={optimizado.propio}
        />
        <Medida
          etiqueta="Variación al año"
          detalle="Cuánto sube y baja en total, incluido el mercado, que no se puede evitar."
          iguales={iguales.variacion}
          optimizado={optimizado.variacion}
        />
        <Medida
          etiqueta="Peor caída"
          detalle={`La mayor baja desde un máximo, entre el ${formatearFecha(ejemplo.desde)} y el ${formatearFecha(ejemplo.hasta)}.`}
          iguales={iguales.peorCaida}
          optimizado={optimizado.peorCaida}
        />
      </div>

      {ejemplo.prueba && (
        <div className="rounded-xl border border-border bg-surface p-4 md:p-6">
          <GraficoPrueba prueba={ejemplo.prueba} base="Partes iguales" />
        </div>
      )}
    </div>
  );
}
