"use client";

import { ArrowLeft, Check, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MERCADO_IDS, type MercadoId } from "@/config/mercados";
import {
  medir,
  optimizar,
  prepararCartera,
  sePuedeOptimizar,
  tieneHistoria,
} from "@/lib/calculos/analisis-inversiones";
import { buscarAcciones } from "@/lib/buscar-acciones";
import {
  formatearFecha,
  formatearNumero,
  formatearPorcentaje,
  formatearPrecio,
} from "@/lib/format";
import {
  guardarReparto,
  leerMonto,
  repartirMonto,
  type ClaveInversion,
  type Inversion,
} from "@/lib/inversiones";
import { cn } from "@/lib/utils";
import { BOTON_OPTIMIZAR } from "./estilos";
import { CampoBusqueda } from "./CampoBusqueda";
import type { AccionInversion } from "./MisInversiones";
import type { Retornos } from "./useRetornos";

const MONTOS = [100_000, 500_000, 1_000_000] as const;
const CANTIDAD_SUGERIDAS = 8;
const TITULO_SUGERIDAS: Record<MercadoId, string> = {
  chile: "Las más grandes de Chile",
  internacional: "Las más grandes de Estados Unidos",
};

/** Dibujo sin cifras: tres empresas en partes iguales pasan a tener cada una su proporción. */
function Dibujo() {
  return (
    <div aria-hidden="true" className="flex h-16 gap-1">
      {["grow-5", "grow-3", "grow-2"].map((crecer, i) => (
        <span
          key={crecer}
          className={cn(
            "rounded-md bg-primary",
            crecer,
            i === 1 && "opacity-70",
            i === 2 && "opacity-45",
          )}
        />
      ))}
    </div>
  );
}

function Empresas({
  titulo,
  acciones,
  elegidas,
  alTocar,
}: {
  titulo: string;
  acciones: readonly AccionInversion[];
  elegidas: ReadonlySet<ClaveInversion>;
  alTocar: (clave: ClaveInversion) => void;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-text-muted">{titulo}</h3>
      <ul className="grid grid-cols-2 gap-2">
        {acciones.map((a) => {
          const elegida = elegidas.has(a.clave);
          return (
            <li key={a.clave}>
              <button
                type="button"
                aria-pressed={elegida}
                onClick={() => alTocar(a.clave)}
                className={cn(
                  "flex h-12 w-full items-center justify-between gap-2 rounded-lg border px-3.5 text-left text-md font-medium text-text transition-colors",
                  elegida
                    ? "border-primary bg-accent-soft"
                    : "border-border-strong hover:bg-surface-2",
                )}
              >
                <span className="line-clamp-2 leading-tight">{a.nombreCorto}</span>
                {elegida && (
                  <Check
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                    strokeWidth={3}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Contenido({
  acciones,
  retornos,
  iniciales,
  alCerrar,
}: {
  acciones: readonly AccionInversion[];
  retornos: Retornos;
  iniciales: readonly Inversion[];
  alCerrar: () => void;
}) {
  const { datos, reintentar } = retornos;
  const [paso, setPaso] = useState(0);
  const [elegidas, setElegidas] = useState<ReadonlySet<ClaveInversion>>(
    () => new Set(iniciales.map((i) => i.clave)),
  );
  const [texto, setTexto] = useState("");
  const [monto, setMonto] = useState<number | null>(
    () => iniciales.reduce((s, i) => s + (i.monto ?? 0), 0) || null,
  );
  const cuerpo = useRef<HTMLDivElement>(null);

  const cartera = useMemo(
    () =>
      typeof datos === "string"
        ? null
        : prepararCartera(
            [...elegidas].map((clave) => ({ clave, monto: null })),
            datos,
          ),
    [datos, elegidas],
  );
  const posible = cartera !== null && sePuedeOptimizar(cartera);
  const resultado = useMemo(() => {
    if (paso !== 3 || !cartera || !posible) return null;
    const pesos = optimizar(cartera, "propio");
    return {
      pesos,
      caida: medir(cartera, pesos).peorCaida,
      caidaIguales: medir(cartera, cartera.actual).peorCaida,
    };
  }, [paso, cartera, posible]);

  const ir = (siguiente: number) => {
    setPaso(siguiente);
    cuerpo.current?.scrollTo({ top: 0 });
    cuerpo.current?.focus({ preventScroll: true });
  };
  const tocar = (clave: ClaveInversion) => {
    const siguiente = new Set(elegidas);
    if (!siguiente.delete(clave)) siguiente.add(clave);
    setElegidas(siguiente);
  };
  const nombreDe = (clave: string) => acciones.find((a) => a.clave === clave)?.nombreCorto ?? clave;
  const nuevas = cartera?.nuevas.map(nombreDe) ?? [];
  const reparto =
    resultado && monto
      ? repartirMonto(cartera!.claves as ClaveInversion[], resultado.pesos, monto)
      : [];
  const orden = [...reparto].sort((a, b) => b.monto! - a.monto!);

  const sugeridas = (mercado: MercadoId) =>
    acciones
      .filter(
        (a) =>
          a.mercado === mercado && (typeof datos === "string" || tieneHistoria(a.clave, datos)),
      )
      .sort((a, b) => (b.capitalizacion ?? 0) - (a.capitalizacion ?? 0))
      .slice(0, CANTIDAD_SUGERIDAS);
  // Las elegidas con la lupa siguen a la vista después de borrar la búsqueda.
  const visibles = new Set(MERCADO_IDS.flatMap((m) => sugeridas(m).map((a) => a.clave)));
  const otras = acciones.filter((a) => elegidas.has(a.clave) && !visibles.has(a.clave));
  const encontradas = buscarAcciones(acciones, texto);

  const pasos: { titulo: string; contenido: ReactNode; boton: ReactNode }[] = [
    {
      titulo: "Te ayudamos a repartir tu plata entre tus acciones",
      contenido: (
        <div className="flex flex-col gap-6">
          <Dibujo />
          <p className="text-lg text-text">
            Tú eliges las empresas y cuánta plata quieres repartir. Calculamos qué parte poner en
            cada una, para que te afecte menos si a una le va mal.
          </p>
          <p className="text-md text-text-muted">
            Es gratis y no compras nada aquí. Son tres pasos.
          </p>
        </div>
      ),
      boton: (
        <button type="button" onClick={() => ir(1)} className={cn(BOTON_OPTIMIZAR, "w-full")}>
          Empezar
        </button>
      ),
    },
    {
      titulo: "¿Qué empresas te interesan?",
      contenido: (
        <div className="flex flex-col gap-6">
          <p className="text-md text-text-muted">
            Elige dos o más. Pueden ser acciones que ya tienes o que estás mirando.
          </p>
          <CampoBusqueda
            texto={texto}
            alCambiar={setTexto}
            etiqueta="Buscar una empresa para el portafolio"
          />
          {texto.trim() ? (
            encontradas.length > 0 ? (
              <Empresas
                titulo="Resultados"
                acciones={encontradas}
                elegidas={elegidas}
                alTocar={tocar}
              />
            ) : (
              <p className="text-md text-text-muted">No encontramos esa empresa.</p>
            )
          ) : (
            <>
              {otras.length > 0 && (
                <Empresas
                  titulo="Las que elegiste"
                  acciones={otras}
                  elegidas={elegidas}
                  alTocar={tocar}
                />
              )}
              {MERCADO_IDS.map((m) => (
                <Empresas
                  key={m}
                  titulo={TITULO_SUGERIDAS[m]}
                  acciones={sugeridas(m)}
                  elegidas={elegidas}
                  alTocar={tocar}
                />
              ))}
            </>
          )}
        </div>
      ),
      boton: (
        <div className="flex flex-col gap-2">
          {datos === "error" ? (
            <p className="flex items-center justify-between gap-3 text-sm text-text-muted">
              No pudimos cargar los precios.
              <button
                type="button"
                onClick={reintentar}
                className="h-11 rounded-md px-3 font-semibold text-text underline"
              >
                Reintentar
              </button>
            </p>
          ) : (
            nuevas.length > 0 && (
              <p className="text-sm text-text-muted">
                Sin historia suficiente para el cálculo: {nuevas.join(", ")}.
              </p>
            )
          )}
          <button
            type="button"
            disabled={!posible}
            onClick={() => ir(2)}
            className={cn(BOTON_OPTIMIZAR, "w-full")}
          >
            {posible
              ? `Continuar con ${cartera.claves.length} empresas`
              : datos === "cargando" && elegidas.size >= 2
                ? "Cargando precios…"
                : (cartera?.claves.length ?? elegidas.size) === 1
                  ? "Elige una más"
                  : "Elige al menos dos"}
          </button>
        </div>
      ),
    },
    {
      titulo: "¿Cuánta plata quieres repartir?",
      contenido: (
        <div className="flex flex-col gap-5">
          <p className="text-md text-text-muted">
            En total, entre todas. Puede ser una cifra de prueba: no se envía ni se cobra nada.
          </p>
          <label className="flex items-center gap-2 border-b-2 border-border-strong pb-2 focus-within:border-primary">
            <span className="text-3xl font-semibold text-text-muted">$</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Monto total a repartir, en pesos"
              placeholder="0"
              value={monto === null ? "" : formatearNumero(monto)}
              onChange={(e) => setMonto(leerMonto(e.target.value))}
              onKeyDown={(e) => e.key === "Enter" && monto && ir(3)}
              className="h-14 w-full min-w-0 bg-transparent text-4xl font-semibold text-text tabular-nums outline-none placeholder:text-text-subtle"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {MONTOS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={m === monto}
                onClick={() => setMonto(m)}
                className={cn(
                  "h-11 rounded-full border px-4 text-md font-medium text-text tabular-nums",
                  m === monto
                    ? "border-primary bg-accent-soft"
                    : "border-border-strong hover:bg-surface-2",
                )}
              >
                {formatearPrecio(m, "CLP", 0)}
              </button>
            ))}
          </div>
        </div>
      ),
      boton: (
        <button
          type="button"
          disabled={!monto}
          onClick={() => ir(3)}
          className={cn(BOTON_OPTIMIZAR, "w-full")}
        >
          Ver cómo repartirla
        </button>
      ),
    },
    {
      titulo: "Así quedaría repartida",
      contenido: resultado && (
        <div className="flex flex-col gap-6">
          <ul aria-label="Cuánto en cada empresa" className="flex flex-col gap-4">
            {orden.map((i) => (
              <li key={i.clave}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-lg font-medium text-text">
                    {nombreDe(i.clave)}
                  </span>
                  <span className="text-xl font-semibold text-text tabular-nums">
                    {formatearPorcentaje(i.monto! / monto!, 0)}
                  </span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-2.5 rounded-r-sm bg-surface-3">
                  <span
                    className="block h-full animate-in rounded-r-sm bg-primary duration-700 fade-in slide-in-from-left-1/2"
                    style={{ width: `${(i.monto! / monto!) * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-sm text-text-muted tabular-nums">
                  {formatearPrecio(i.monto!, "CLP", 0)}
                </p>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 border-t border-border pt-5">
            <h3 className="text-md font-semibold text-text">¿Por qué estas proporciones?</h3>
            <p className="text-md text-text-muted">
              Las empresas con más altibajos propios reciben menos, para que ninguna pese demasiado
              si le va mal. Desde el {formatearFecha(cartera!.fechas[0]!)}, la mayor caída de esta
              mezcla fue {formatearPorcentaje(resultado.caida, 1)}; en partes iguales,{" "}
              {formatearPorcentaje(resultado.caidaIguales, 1)}.
            </p>
            <p className="text-sm text-text-subtle">
              Es un cálculo con precios pasados, no una recomendación de comprar o vender.
            </p>
          </div>
        </div>
      ),
      boton: (
        <button
          type="button"
          onClick={() => {
            guardarReparto(reparto);
            alCerrar();
            window.scrollTo({ top: 0 });
          }}
          className={cn(BOTON_OPTIMIZAR, "w-full")}
        >
          Guardar mi portafolio
        </button>
      ),
    },
  ];
  const { titulo, contenido, boton } = pasos[paso]!;

  return (
    <div className="flex h-full max-h-[inherit] flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 px-3">
        <button
          type="button"
          aria-label="Volver al paso anterior"
          onClick={() => ir(paso - 1)}
          className={cn(
            "flex size-11 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text",
            paso === 0 && "invisible",
          )}
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </button>
        <div
          role="progressbar"
          aria-label="Avance de la guía"
          aria-valuemin={0}
          aria-valuemax={3}
          aria-valuenow={paso}
          className={cn("flex flex-1 gap-1.5", paso === 0 && "invisible")}
        >
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors duration-300",
                n <= paso ? "bg-primary" : "bg-surface-3",
              )}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label="Cerrar la guía"
          onClick={alCerrar}
          className="flex size-11 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>
      <div
        ref={cuerpo}
        tabIndex={-1}
        aria-labelledby="guia-titulo"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-6 outline-none md:px-8"
      >
        <h2
          id="guia-titulo"
          className="mb-4 text-2xl font-semibold tracking-tight text-balance text-text"
        >
          {titulo}
        </h2>
        {contenido}
      </div>
      <footer className="shrink-0 border-t border-border px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-8 md:pb-5">
        {boton}
      </footer>
    </div>
  );
}

/** Guía paso a paso: elegir empresas, poner un monto y ver cuánto asignar a cada una. */
export function GuiaPortafolio({
  abierta,
  ...props
}: { abierta: boolean } & Parameters<typeof Contenido>[0]) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogo.current;
    if (abierta && !d?.open) {
      d?.showModal();
      // El foco parte en el texto del paso y no en la X: así no aparece un anillo sobre cerrar.
      d?.querySelector<HTMLElement>("[aria-labelledby='guia-titulo'][tabindex]")?.focus();
    }
    if (!abierta && d?.open) d.close();
  }, [abierta]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="guia-titulo"
      onClose={props.alCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-surface text-text backdrop:bg-bg/80 md:m-auto md:h-fit md:max-h-[88dvh] md:max-w-xl md:rounded-2xl md:border md:border-border-strong"
    >
      {abierta && <Contenido {...props} />}
    </dialog>
  );
}
