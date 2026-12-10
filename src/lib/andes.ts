import { cacheLife } from "next/cache";
import { z } from "zod";
import { MERCADO_IDS, type MercadoId } from "@/config/mercados";
import { ANDES_URL } from "@/config/site";
import type { RetornosSemanales } from "@/lib/calculos/analisis-inversiones";
import { empaquetarVelas, type PaqueteVelas } from "@/lib/calculos/velas";
import { claveInversion, type ClaveInversion } from "@/lib/inversiones";

/**
 * Andes Screener es la fuente de datos de este sitio: entrega precios y retornos ya reparados.
 * Todo se valida antes de usarse; un campo con otro formato es un error, no un dato a medias.
 */

const numeroONulo = z.number().finite().nullable();

const esquemaFila = z.object({
  ticker: z.string(),
  simbolo: z.string(),
  nombre: z.string(),
  nombreCorto: z.string(),
  sector: z.string(),
  precio: numeroONulo,
  variacion: numeroONulo,
  aproximada: z.boolean(),
  motivo: z.string().nullable(),
  capitalizacion: numeroONulo,
  /** Andes marca los ETFs; sin el campo es una acción. */
  tipo: z.enum(["accion", "etf"]).optional(),
  /** Qué sigue un ETF, en una frase neutra (en los apalancados dice que se aleja del múltiplo). */
  descripcion: z.string().nullable().optional(),
});

const esquemaCotizaciones = z.object({
  mercado: z.enum(MERCADO_IDS),
  actualizadoEn: z.string().nullable(),
  fuente: z.object({ nombre: z.string(), retrasoMinutos: z.number() }),
  indicadores: z.array(
    z.object({ codigo: z.string(), valor: numeroONulo.optional(), variacion: numeroONulo }),
  ),
  filas: z.array(esquemaFila),
});

const serie = z.array(numeroONulo);
const esquemaRetornos = z.object({
  hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dolar: serie,
  mercados: z.object({ chile: serie, internacional: serie }),
  tasas: z.object({ chile: z.number(), internacional: z.number() }),
  acciones: z.record(z.string(), serie),
});

export type AccionInversion = z.infer<typeof esquemaFila> & {
  clave: ClaveInversion;
  mercado: MercadoId;
};

export interface Acciones {
  acciones: AccionInversion[];
  /** Variación del dólar en la última jornada. */
  dolar: number | null;
  /** Pesos por dólar ahora (para pasar a pesos lo anotado en acciones de EE.UU.). */
  valorDolar: number | null;
  actualizadoEn: string | null;
  fuente: { nombre: string; retrasoMinutos: number };
}

async function pedir<T>(ruta: string, esquema: z.ZodType<T>, espera = 25_000): Promise<T> {
  const respuesta = await fetch(`${ANDES_URL}${ruta}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(espera),
  });
  if (!respuesta.ok) throw new Error(`Andes respondió ${respuesta.status} en ${ruta}`);
  return esquema.parse(await respuesta.json());
}

/** Acciones de los dos mercados con su precio y variación del día. */
export async function obtenerAcciones(): Promise<Acciones> {
  "use cache: remote";
  cacheLife({ stale: 60, revalidate: 180, expire: 3600 });
  return pedirAcciones();
}

/**
 * Lo mismo, con los precios más frescos de Andes (`fresco=1`: cada 5 s EE.UU. y cada 15 s Chile
 * con la bolsa abierta; con la bolsa cerrada, lo normal). Para el panel en vivo (P11): la página
 * pregunta cada 5 s y aquí se guarda 5 s, así un precio nuevo se ve a los pocos segundos sin
 * pedirle a Andes más de una vez cada 5 s.
 */
export async function obtenerAccionesAlMinuto(): Promise<Acciones> {
  "use cache: remote";
  cacheLife({ stale: 5, revalidate: 5, expire: 600 });
  return pedirAcciones("&fresco=1");
}

async function pedirAcciones(extra = ""): Promise<Acciones> {
  const grupos = await Promise.all(
    MERCADO_IDS.map((m) =>
      pedir(`/api/cotizaciones?mercado=${m}&periodo=1D${extra}`, esquemaCotizaciones),
    ),
  );
  const usdclp = grupos.flatMap((g) => g.indicadores).find((i) => i.codigo === "usdclp");
  return {
    acciones: grupos.flatMap(({ mercado, filas }) =>
      filas.map((f) => ({ ...f, clave: claveInversion(mercado, f.ticker), mercado })),
    ),
    dolar: usdclp?.variacion ?? null,
    valorDolar: usdclp?.valor ?? null,
    actualizadoEn:
      grupos
        .map((g) => g.actualizadoEn)
        .filter((f): f is string => f !== null)
        .sort()
        .at(-1) ?? null,
    // El retraso que se muestra es el de Chile: Yahoo da las de EE.UU. al momento.
    fuente: (grupos.find((g) => g.mercado === "chile") ?? grupos[0]!).fuente,
  };
}

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const esquemaFondos = z.object({
  fuente: z.object({ nombre: z.string(), url: z.string() }),
  hasta: fecha,
  dias: z.array(fecha),
  viernes: z.array(fecha),
  fondos: z.array(
    z.object({
      run: z.string().regex(/^\d{1,6}$/),
      nombre: z.string(),
      nombreLargo: z.string().nullish(),
      administradora: z.string().nullish(),
      categoria: z.string().nullable(),
      serie: z.string(),
      moneda: z.enum(["CLP", "USD"]),
      retornos: serie,
      valores: serie,
      cartera: z.array(z.object({ clave: z.string(), porcentaje: z.number() })),
    }),
  ),
});

export type PaqueteFondos = z.infer<typeof esquemaFondos>;

/**
 * Fondos mutuos chilenos (AAFM y CMF vía Andes): valor cuota del último año, retornos semanales y
 * las acciones que tienen. Van todos juntos, como las acciones, para que el servidor no sepa cuáles
 * mira cada persona (regla 4). Cambian una vez al día.
 */
export async function obtenerFondos(): Promise<PaqueteFondos> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 3 * 24 * 3600 });
  // Con su caché fría, Andes arma los ~420 fondos desde la AAFM y a veces pasa de 25 s.
  return pedir("/api/fondos/series", esquemaFondos, 60_000);
}

/** Retornos semanales de casi tres años: cambian una vez por semana. */
export async function obtenerRetornos(): Promise<RetornosSemanales> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 14 * 24 * 3600 });
  return pedir("/api/retornos", esquemaRetornos);
}

const esquemaVelas = z.object({
  ticker: z.string(),
  moneda: z.enum(["CLP", "USD"]),
  velas: z.array(
    z.object({
      fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      apertura: numeroONulo,
      maximo: numeroONulo,
      minimo: numeroONulo,
      cierre: numeroONulo,
      volumen: numeroONulo,
      aproximada: z.boolean(),
    }),
  ),
});

/** Días de calendario: un año más una semana, para tener el precio anterior al primer día del año. */
const DIAS_VELAS = 372;
/** Pedidos simultáneos a Andes al armar el paquete: suficientes para ir rápido sin saturarlo. */
const PEDIDOS_A_LA_VEZ = 8;

type Velas = z.infer<typeof esquemaVelas>;

/** Velas diarias de una acción o del dólar. Cambian durante la jornada: se guardan una hora. */
async function obtenerVelas(consulta: string): Promise<Velas> {
  "use cache: remote";
  cacheLife({ stale: 900, revalidate: 3600, expire: 24 * 3600 });
  return pedir(`/api/velas?${consulta}&dias=${DIAS_VELAS}`, esquemaVelas);
}

/** Corre `tarea` para cada elemento con a lo más `limite` a la vez, sin cortar si una falla. */
async function enTandas<T, R>(
  lista: readonly T[],
  limite: number,
  tarea: (x: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const resultados: PromiseSettledResult<R>[] = new Array(lista.length);
  let siguiente = 0;
  const trabajador = async () => {
    while (siguiente < lista.length) {
      const i = siguiente++;
      try {
        resultados[i] = { status: "fulfilled", value: await tarea(lista[i]!) };
      } catch (error) {
        resultados[i] = { status: "rejected", reason: error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limite, lista.length) }, trabajador));
  return resultados;
}

/**
 * Velas del último año de todas las acciones y el dólar, en un solo paquete. Se mandan todas (no
 * solo las del portafolio) para que el servidor no sepa qué eligió cada persona (regla 4 y P7).
 * Una acción que no responde queda fuera; si no responde el dólar, falla todo.
 *
 * `soloEstas` arma un paquete chico para algo público (el ejemplo de la portada), nunca para el
 * portafolio de una persona.
 */
export async function obtenerPaqueteVelas(soloEstas?: readonly string[]): Promise<PaqueteVelas> {
  const todas = (await obtenerAcciones()).acciones;
  const acciones = soloEstas ? todas.filter((a) => soloEstas.includes(a.clave)) : todas;
  const [dolar, ...series] = await enTandas([null, ...acciones], PEDIDOS_A_LA_VEZ, (a) =>
    obtenerVelas(
      a === null ? "serie=usdclp" : `mercado=${a.mercado}&accion=${encodeURIComponent(a.ticker)}`,
    ),
  );
  if (dolar!.status === "rejected") throw dolar!.reason;
  const fallidas = acciones.filter((_, i) => series[i]!.status === "rejected");
  if (fallidas.length > 0) {
    console.error("[velas] sin respuesta:", fallidas.map((a) => a.clave).join(", "));
  }
  return empaquetarVelas(
    acciones.flatMap((a, i) => {
      const r = series[i]!;
      return r.status === "fulfilled"
        ? [{ clave: a.clave, moneda: r.value.moneda, velas: r.value.velas }]
        : [];
    }),
    dolar!.value.velas,
  );
}
