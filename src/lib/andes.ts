import { cacheLife } from "next/cache";
import { z } from "zod";
import { MERCADO_IDS, type MercadoId } from "@/config/mercados";
import { ANDES_URL } from "@/config/site";
import type { RetornosSemanales } from "@/lib/calculos/analisis-inversiones";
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
});

const esquemaCotizaciones = z.object({
  mercado: z.enum(MERCADO_IDS),
  actualizadoEn: z.string().nullable(),
  fuente: z.object({ nombre: z.string(), retrasoMinutos: z.number() }),
  indicadores: z.array(z.object({ codigo: z.string(), variacion: numeroONulo })),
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
  actualizadoEn: string | null;
  fuente: { nombre: string; retrasoMinutos: number };
}

async function pedir<T>(ruta: string, esquema: z.ZodType<T>): Promise<T> {
  const respuesta = await fetch(`${ANDES_URL}${ruta}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(25_000),
  });
  if (!respuesta.ok) throw new Error(`Andes respondió ${respuesta.status} en ${ruta}`);
  return esquema.parse(await respuesta.json());
}

/** Acciones de los dos mercados con su precio y variación del día. */
export async function obtenerAcciones(): Promise<Acciones> {
  "use cache: remote";
  cacheLife({ stale: 60, revalidate: 180, expire: 3600 });
  const grupos = await Promise.all(
    MERCADO_IDS.map((m) => pedir(`/api/cotizaciones?mercado=${m}&periodo=1D`, esquemaCotizaciones)),
  );
  return {
    acciones: grupos.flatMap(({ mercado, filas }) =>
      filas.map((f) => ({ ...f, clave: claveInversion(mercado, f.ticker), mercado })),
    ),
    dolar:
      grupos.flatMap((g) => g.indicadores).find((i) => i.codigo === "usdclp")?.variacion ?? null,
    actualizadoEn:
      grupos
        .map((g) => g.actualizadoEn)
        .filter((f): f is string => f !== null)
        .sort()
        .at(-1) ?? null,
    fuente: grupos[0]!.fuente,
  };
}

/** Retornos semanales de casi tres años: cambian una vez por semana. */
export async function obtenerRetornos(): Promise<RetornosSemanales> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 14 * 24 * 3600 });
  return pedir("/api/retornos", esquemaRetornos);
}
