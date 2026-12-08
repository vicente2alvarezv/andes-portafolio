"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { claseVariacion } from "@/components/mercado/Variacion";
import { marcasDeEje } from "@/lib/calculos/dolar";
import type { Vela } from "@/lib/calculos/velas";
import { formatearVariacion, formatearVolumen } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TipoGrafico = "velas" | "barras";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** `2026-12-07` → `7 dic`. */
export const fechaCorta = (fecha: string) => {
  const [, mes, dia] = fecha.split("-").map(Number);
  return `${dia} ${MESES[(mes ?? 1) - 1]}`;
};

/** Precio arriba y volumen abajo, en el mismo panel (como TradingView). En % del alto. */
const PRECIO_ARRIBA = 5;
const PRECIO_ABAJO = 76;
const VOLUMEN_ALTO = 19;

/** Rango del eje: mínimos y máximos o, si no los hay, aperturas y cierres. */
export function rangoDeVelas(velas: readonly Vela[]): [number, number] {
  let minimo = Infinity;
  let maximo = -Infinity;
  for (const v of velas) {
    for (const p of [v.minimo, v.maximo, v.apertura, v.cierre]) {
      if (p === null) continue;
      minimo = Math.min(minimo, p);
      maximo = Math.max(maximo, p);
    }
  }
  if (!Number.isFinite(minimo)) return [0, 1];
  if (maximo === minimo) return [minimo * 0.99, maximo * 1.01];
  return [minimo, maximo];
}

interface Trazos {
  mechaSube: string;
  mechaBaja: string;
  cuerpoSube: string;
  cuerpoBaja: string;
  volumenSube: string;
  volumenBaja: string;
  /** Si sube cada vela: verde si cierra sobre su apertura (o sobre el cierre anterior si no la hay). */
  sube: boolean[];
}

function trazar(
  velas: readonly Vela[],
  tipo: TipoGrafico,
  y: (v: number) => number,
  mayorVolumen: number,
): Trazos {
  const t: Trazos = {
    mechaSube: "",
    mechaBaja: "",
    cuerpoSube: "",
    cuerpoBaja: "",
    volumenSube: "",
    volumenBaja: "",
    sube: [],
  };
  // Con muchas velas, más anchas para que no queden huecos entre ellas.
  const ancho = velas.length > 120 ? 0.42 : 0.33;
  velas.forEach((v, i) => {
    const c = i + 0.5;
    const referencia = v.apertura ?? velas[i - 1]?.cierre ?? v.cierre;
    const sube = v.cierre >= referencia;
    t.sube.push(sube);
    const yC = y(v.cierre);
    let mecha = "";
    let cuerpo = "";
    if (v.maximo !== null && v.minimo !== null) {
      mecha += `M${c} ${y(v.maximo).toFixed(2)}V${y(v.minimo).toFixed(2)}`;
    }
    if (v.apertura === null) {
      // Sin apertura, máximo ni mínimo confiables: solo una raya en el cierre. No se inventa la vela.
      mecha += `M${c - ancho} ${yC.toFixed(2)}H${c + ancho}`;
    } else if (tipo === "velas") {
      const yA = y(v.apertura);
      const arriba = Math.min(yA, yC);
      const alto = Math.max(Math.abs(yA - yC), 0.6);
      cuerpo += `M${c - ancho} ${arriba.toFixed(2)}h${ancho * 2}v${alto.toFixed(2)}h${-ancho * 2}Z`;
    } else {
      const yA = y(v.apertura);
      if (v.maximo === null) mecha += `M${c} ${yA.toFixed(2)}V${yC.toFixed(2)}`;
      mecha += `M${c - ancho} ${yA.toFixed(2)}H${c}M${c} ${yC.toFixed(2)}H${c + ancho}`;
    }
    if (sube) {
      t.mechaSube += mecha;
      t.cuerpoSube += cuerpo;
    } else {
      t.mechaBaja += mecha;
      t.cuerpoBaja += cuerpo;
    }
    if (v.volumen && mayorVolumen > 0) {
      const alto = (v.volumen / mayorVolumen) * VOLUMEN_ALTO;
      const barra = `M${c - ancho} ${(100 - alto).toFixed(2)}h${ancho * 2}V100h${-ancho * 2}Z`;
      if (sube) t.volumenSube += barra;
      else t.volumenBaja += barra;
    }
  });
  return t;
}

export interface PropsGraficoVelas {
  velas: readonly Vela[];
  tipo: TipoGrafico;
  /** Para la leyenda: `$54.795` o `US$ 151,66`. */
  formatear: (valor: number) => string;
  /** Para el eje, más corto. Por defecto, `formatear`. */
  formatearEje?: (valor: number) => string;
  /** Rango compartido con otro gráfico, para compararlos a la misma escala. */
  rango?: [number, number];
  /** Vela marcada, si la controla quien lo usa (para mover dos gráficos juntos). */
  indice?: number | null;
  alCambiarIndice?: (indice: number | null) => void;
  /** Para lectores de pantalla: qué muestra. */
  etiqueta: string;
  alto?: string;
  /** Barras de cierre a cierre (portafolios): la leyenda muestra solo el valor al cierre. */
  soloCierre?: boolean;
  /** Línea horizontal de referencia (el precio al que compró la persona), si cae en el rango. */
  referencia?: { valor: number; etiqueta: string };
  /**
   * A pantalla completa: más líneas de guía, fechas a lo largo del eje y una cruz que sigue el dedo
   * con el precio a esa altura (como en TradingView).
   */
  grande?: boolean;
}

/** Cuántas fechas se rotulan abajo en el modo grande (en el celular, una sí y una no). */
const FECHAS_GRANDE = 5;

/**
 * Gráfico de velas o barras diarias con volumen, al estilo de TradingView. La leyenda muestra la
 * última vela o la que se toca; con el teclado se recorre con las flechas.
 */
export function GraficoVelas({
  velas,
  tipo,
  formatear,
  formatearEje = formatear,
  rango,
  indice,
  alCambiarIndice,
  etiqueta,
  alto = "h-44",
  soloCierre = false,
  referencia,
  grande = false,
}: PropsGraficoVelas) {
  const [propio, setPropio] = useState<number | null>(null);
  /** Altura del dedo o el mouse, en % del panel (solo en el modo grande). */
  const [cursorY, setCursorY] = useState<number | null>(null);
  const controlado = alCambiarIndice !== undefined;
  const elegido = controlado ? (indice ?? null) : propio;
  const elegir = (i: number | null) => (controlado ? alCambiarIndice(i) : setPropio(i));
  const n = velas.length;
  const ultimo = n - 1;
  const i = elegido === null ? ultimo : Math.min(elegido, ultimo);

  const [minimo, maximo] = rango ?? rangoDeVelas(velas);
  const y = (v: number) =>
    PRECIO_ARRIBA + (1 - (v - minimo) / (maximo - minimo)) * (PRECIO_ABAJO - PRECIO_ARRIBA);
  const marcas = marcasDeEje(minimo, maximo, grande ? 8 : 4).filter(
    (m) => m >= minimo && m <= maximo,
  );
  /** De vuelta: la altura (en %) a precio. */
  const precioEn = (pct: number) =>
    minimo + (1 - (pct - PRECIO_ARRIBA) / (PRECIO_ABAJO - PRECIO_ARRIBA)) * (maximo - minimo);
  const mayorVolumen = Math.max(0, ...velas.map((v) => v.volumen ?? 0));
  const conVolumen = mayorVolumen > 0;
  // Si la mayoría de los días llegó solo con el cierre (pasa en Chile), una línea de cierres se lee
  // mejor que una fila de rayas sueltas. Los días con vela completa siguen en la leyenda.
  const enLinea = !soloCierre && velas.filter((v) => v.apertura === null).length > n / 2;
  const linea = enLinea
    ? velas.map((v, k) => `${k === 0 ? "M" : "L"}${k + 0.5} ${y(v.cierre).toFixed(2)}`).join("")
    : "";
  const lineaSube = n > 0 && velas[n - 1]!.cierre >= velas[0]!.cierre;
  const trazos = useMemo(
    () => trazar(velas, tipo, y, mayorVolumen),
    // `y` depende solo del rango y las velas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [velas, tipo, minimo, maximo, mayorVolumen],
  );
  if (n === 0) return null;

  const vela = velas[i]!;
  const anterior = velas[i - 1]?.cierre;
  const cambio = anterior === undefined ? null : vela.cierre / anterior - 1;
  const x = (k: number) => ((k + 0.5) / n) * 100;
  const grueso = n > 80 ? 1 : 1.5;

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const parte = (e.clientX - caja.left) / caja.width;
    elegir(Math.max(0, Math.min(ultimo, Math.floor(parte * n))));
    if (grande) setCursorY(((e.clientY - caja.top) / caja.height) * 100);
  };
  const salir = () => {
    elegir(null);
    setCursorY(null);
  };
  // La cruz horizontal solo vale dentro de la zona de precios (no sobre el volumen).
  const conCruz =
    grande &&
    elegido !== null &&
    cursorY !== null &&
    cursorY >= PRECIO_ARRIBA &&
    cursorY <= PRECIO_ABAJO;
  const fechasAbajo = grande
    ? Array.from({ length: Math.min(FECHAS_GRANDE, n) }, (_, k) =>
        Math.round((k * ultimo) / Math.max(1, Math.min(FECHAS_GRANDE, n) - 1)),
      )
    : [];
  const teclado = (e: KeyboardEvent) => {
    const paso = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!paso) return;
    e.preventDefault();
    elegir(Math.max(0, Math.min(ultimo, i + paso)));
  };

  const dato = (nombre: string, valor: number | null) =>
    valor !== null && (
      <span>
        <span className="text-text-subtle">{nombre}</span>{" "}
        <span className="text-text">{formatear(valor)}</span>
      </span>
    );

  return (
    <div>
      <p
        aria-live="polite"
        className={cn(
          "flex min-h-10 flex-wrap items-baseline text-text-muted tabular-nums",
          grande ? "gap-x-4 text-sm md:text-base" : "gap-x-2.5 text-xs",
        )}
      >
        <span className="font-medium text-text-muted">{fechaCorta(vela.fecha)}</span>
        {soloCierre || (vela.apertura === null && vela.maximo === null) ? (
          <span>
            <span className="text-text-subtle">{soloCierre ? "Cierre" : "Solo cierre"}</span>{" "}
            <span className="text-text">{formatear(vela.cierre)}</span>
          </span>
        ) : (
          <>
            {dato("A", vela.apertura)}
            {dato("M", vela.maximo)}
            {dato("m", vela.minimo)}
            {dato("C", vela.cierre)}
          </>
        )}
        {cambio !== null && (
          <span className={cn("font-medium", claseVariacion(cambio))}>
            {formatearVariacion(cambio)}
          </span>
        )}
        {vela.volumen !== null && vela.volumen > 0 && (
          <span>
            <span className="text-text-subtle">Vol</span> {formatearVolumen(vela.volumen)}
          </span>
        )}
        {vela.aproximada && <span className="text-text-subtle">≈ aproximada</span>}
      </p>
      <div className={cn("mt-1 flex gap-1.5", alto)}>
        <div
          role="application"
          aria-label={`${etiqueta}. Usa las flechas para recorrer los días.`}
          tabIndex={0}
          className="relative min-w-0 flex-1 cursor-crosshair rounded-sm outline-offset-4"
          onPointerMove={mover}
          onPointerDown={mover}
          onPointerLeave={(e) => e.pointerType === "mouse" && salir()}
          onKeyDown={teclado}
          onBlur={salir}
        >
          {marcas.map((m) => (
            <span
              key={m}
              aria-hidden="true"
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: `${y(m)}%` }}
            />
          ))}
          {fechasAbajo.map((k) => (
            <span
              key={k}
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-border/70"
              style={{ left: `${x(k)}%` }}
            />
          ))}
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${n} 100`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
          >
            {conVolumen && (
              <g opacity={0.32}>
                <path d={trazos.volumenSube} className="fill-positive" />
                <path d={trazos.volumenBaja} className="fill-negative" />
              </g>
            )}
            {enLinea ? (
              <path
                d={linea}
                fill="none"
                strokeWidth={1.75}
                strokeLinejoin="round"
                className={lineaSube ? "stroke-positive" : "stroke-negative"}
                vectorEffect="non-scaling-stroke"
              />
            ) : (
              <>
                <g fill="none" strokeWidth={grueso}>
                  <path
                    d={trazos.mechaSube}
                    className="stroke-positive"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={trazos.mechaBaja}
                    className="stroke-negative"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
                <path d={trazos.cuerpoSube} className="fill-positive" />
                <path d={trazos.cuerpoBaja} className="fill-negative" />
              </>
            )}
          </svg>
          <span
            aria-hidden="true"
            className="absolute inset-x-0 border-t border-dashed border-text-subtle/50"
            style={{ top: `${y(vela.cierre)}%` }}
          />
          {referencia && referencia.valor >= minimo && referencia.valor <= maximo && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 border-t-2 border-dotted border-text-muted"
              style={{ top: `${y(referencia.valor)}%` }}
            >
              <span className="absolute left-0 -translate-y-full rounded-sm bg-bg/80 px-1 text-2xs font-medium text-text-muted">
                {referencia.etiqueta}
              </span>
            </span>
          )}
          {elegido !== null && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-y-0 w-px",
                grande ? "border-l border-dashed border-text-muted/70" : "bg-text-subtle/60",
              )}
              style={{ left: `${x(i)}%` }}
            />
          )}
          {conCruz && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-dashed border-text-muted/70"
              style={{ top: `${cursorY}%` }}
            />
          )}
          {grande && elegido !== null && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 z-10 -translate-x-1/2 translate-y-full rounded-sm bg-surface-3 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-text"
              style={{ left: `${x(i)}%` }}
            >
              {fechaCorta(vela.fecha)}
            </span>
          )}
        </div>
        <div
          aria-hidden="true"
          className={cn(
            "relative shrink-0 text-text-subtle tabular-nums",
            grande ? "w-18 text-xs" : "w-13 text-2xs",
          )}
        >
          {marcas
            // La etiqueta del cierre manda: se esconden las del eje que quedarían debajo.
            .filter((m) => Math.abs(y(m) - y(vela.cierre)) > 9)
            .map((m) => (
              <span key={m} className="absolute -translate-y-1/2" style={{ top: `${y(m)}%` }}>
                {formatearEje(m)}
              </span>
            ))}
          <span
            className={cn(
              "absolute -left-1 z-10 -translate-y-1/2 rounded-sm px-1 py-px font-semibold whitespace-nowrap text-bg",
              trazos.sube[i] ? "bg-positive" : "bg-negative",
            )}
            style={{ top: `${y(vela.cierre)}%` }}
          >
            {formatearEje(vela.cierre)}
          </span>
          {conCruz && (
            <span
              className="absolute -left-1 z-20 -translate-y-1/2 rounded-sm bg-text px-1 py-px font-semibold whitespace-nowrap text-bg"
              style={{ top: `${cursorY}%` }}
            >
              {formatearEje(precioEn(cursorY!))}
            </span>
          )}
        </div>
      </div>
      {grande ? (
        <div
          aria-hidden="true"
          className="relative mt-1.5 mr-19.5 h-4 text-xs text-text-subtle tabular-nums"
        >
          {fechasAbajo.map((k, j) => (
            <span
              key={k}
              className={cn(
                "absolute whitespace-nowrap",
                j % 2 === 1 && "max-sm:hidden",
                j === 0
                  ? ""
                  : j === fechasAbajo.length - 1
                    ? "-translate-x-full"
                    : "-translate-x-1/2",
              )}
              style={{ left: `${x(k)}%` }}
            >
              {fechaCorta(velas[k]!.fecha)}
            </span>
          ))}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="mt-1 flex justify-between pr-14.5 text-2xs text-text-subtle tabular-nums"
        >
          <span>{fechaCorta(velas[0]!.fecha)}</span>
          {n > 20 && <span>{fechaCorta(velas[Math.floor(ultimo / 2)]!.fecha)}</span>}
          <span>{fechaCorta(velas[ultimo]!.fecha)}</span>
        </div>
      )}
    </div>
  );
}
