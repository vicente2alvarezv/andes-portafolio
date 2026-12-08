/**
 * El panel en vivo de "Mi portafolio" (P11): cuánto vale hoy el portafolio de la persona y cuánto
 * valdría la misma plata repartida como el optimizado, con cada precio nuevo que llega. Todo puro:
 * entran las cotizaciones que entrega `/api/cotizaciones` y salen los puntos del gráfico.
 *
 * No se inventa ningún punto entre dos consultas: cada punto es un precio que de verdad llegó.
 */

/** Lo que responde `/api/cotizaciones`: todas las acciones, para no revelar cuáles mira cada uno. */
export interface Cotizaciones {
  /** Hora (ISO) del precio más reciente. */
  actualizadoEn: string | null;
  retrasoMinutos: number;
  dolar: { valor: number | null; variacion: number | null };
  /** Por clave `chile:TICKER`: precio en su moneda y variación desde el cierre anterior. */
  precios: Record<string, [number | null, number | null]>;
}

/** Precios de las acciones de un portafolio en un momento, y el dólar de ese momento. */
export interface Instantanea {
  /** Hora (ISO) del precio; `null` = cierre de la jornada anterior. */
  t: string | null;
  precios: Record<string, number>;
  dolar: number | null;
}

const enDolares = (clave: string) => clave.startsWith("internacional:");
const necesitaDolar = (claves: readonly string[]) => claves.some(enDolares);

/**
 * Un fondo mutuo tiene un solo valor cuota al día: durante la jornada no se mueve. Se cuenta con un
 * precio fijo y sin variación, así pesa lo suyo sin inventar un movimiento.
 */
const FONDO_QUIETO: [number, number] = [1, 0];
const precioDe = (c: Cotizaciones, clave: string) =>
  c.precios[clave] ?? (clave.startsWith("fondo:") ? FONDO_QUIETO : undefined);

/** Los precios de ahora de esas acciones; `null` si falta alguno. */
export function instantanea(c: Cotizaciones, claves: readonly string[]): Instantanea | null {
  const precios: Record<string, number> = {};
  for (const clave of claves) {
    const precio = precioDe(c, clave)?.[0];
    if (precio == null || !(precio > 0)) return null;
    precios[clave] = precio;
  }
  const dolar = c.dolar.valor;
  if (necesitaDolar(claves) && !(dolar && dolar > 0)) return null;
  return { t: c.actualizadoEn, precios, dolar };
}

/** El cierre de la jornada anterior, deshaciendo la variación del día; `null` si falta alguna. */
export function cierreAnterior(c: Cotizaciones, claves: readonly string[]): Instantanea | null {
  const precios: Record<string, number> = {};
  for (const clave of claves) {
    const [precio, variacion] = precioDe(c, clave) ?? [null, null];
    if (precio == null || variacion == null || !(precio > 0)) return null;
    precios[clave] = precio / (1 + variacion);
  }
  const { valor, variacion } = c.dolar;
  const dolar = valor && variacion != null ? valor / (1 + variacion) : null;
  if (necesitaDolar(claves) && !(dolar && dolar > 0)) return null;
  return { t: null, precios, dolar };
}

const precioEnPesos = (foto: Instantanea, clave: string) =>
  foto.precios[clave]! * (enDolares(clave) ? foto.dolar! : 1);

const valor = (foto: Instantanea, claves: readonly string[], unidades: readonly number[]) =>
  claves.reduce((s, clave, i) => s + unidades[i]! * precioEnPesos(foto, clave), 0);

export interface PuntoEnVivo {
  t: string | null;
  actual: number;
  optimizado: number;
}

/**
 * Valor del portafolio y del optimizado en cada instantánea, partiendo los dos del mismo monto al
 * cierre anterior.
 *
 * - Lo que tiene la persona: `total` pesos repartidos según `actual` a los precios de `referencia`
 *   (cuando abrió la página). Esas son sus acciones; su valor cambia con cada precio.
 * - El optimizado: lo que valían esas acciones al cierre anterior, repartido según `optimizado`.
 *
 * Con `total` 0 (sin montos) se usa 1 y el gráfico se lee en porcentaje.
 */
export function serieEnVivo({
  claves,
  actual,
  optimizado,
  total,
  referencia,
  cierre,
  fotos,
}: {
  claves: readonly string[];
  actual: readonly number[];
  optimizado: readonly number[];
  total: number;
  referencia: Instantanea;
  cierre: Instantanea;
  fotos: readonly Instantanea[];
}): PuntoEnVivo[] {
  const monto = total > 0 ? total : 1;
  const unidades = claves.map((c, i) => (actual[i]! * monto) / precioEnPesos(referencia, c));
  const alCierre = valor(cierre, claves, unidades);
  const otras = claves.map((c, i) => (optimizado[i]! * alCierre) / precioEnPesos(cierre, c));
  const completas = fotos.filter((f) => claves.every((c) => f.precios[c] !== undefined));
  return [cierre, ...completas].map((f) => ({
    t: f.t,
    actual: valor(f, claves, unidades),
    optimizado: valor(f, claves, otras),
  }));
}

/** Fecha en Chile de un instante: los puntos de otro día no se mezclan con los de hoy. */
const diaEnChile = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date(iso));

/** Lo más que se guarda de un día: una foto cada 2 o 3 minutos alcanza de sobra. */
export const MAXIMO_FOTOS = 400;

/**
 * Suma una instantánea al historial del día. Se ignora si no trae un precio más nuevo (la fuente
 * no cambió) y se descarta lo de días anteriores. Pura.
 */
export function sumarFoto(historial: readonly Instantanea[], foto: Instantanea): Instantanea[] {
  if (foto.t === null) return [...historial];
  const ultima = historial.at(-1);
  if (ultima?.t && ultima.t >= foto.t) return [...historial];
  const dia = diaEnChile(foto.t);
  const deHoy = historial.filter((f) => f.t !== null && diaEnChile(f.t) === dia);
  return [...deHoy, foto].slice(-MAXIMO_FOTOS);
}

/** Con 20 minutos de retraso, un precio de hace más de 45 minutos es de una bolsa que no se mueve. */
const MINUTOS_SIN_MOVIMIENTO = 45;

export function seMueve(actualizadoEn: string | null, ahora: number): boolean {
  if (!actualizadoEn) return false;
  return ahora - Date.parse(actualizadoEn) < MINUTOS_SIN_MOVIMIENTO * 60_000;
}
