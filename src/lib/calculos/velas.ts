import { peorCaida } from "./cartera";

/**
 * Velas diarias (apertura, máximo, mínimo, cierre y volumen) de las acciones y del portafolio. Todo
 * es puro: entra el paquete que arma el servidor y salen las velas que dibuja el navegador.
 */

export type Moneda = "CLP" | "USD";

/** Una vela como la entrega Andes Screener. Sin apertura, máximo ni mínimo: solo se dibuja el cierre. */
export interface Vela {
  fecha: string;
  apertura: number | null;
  maximo: number | null;
  minimo: number | null;
  cierre: number;
  volumen: number | null;
  /** El día se armó con datos intradía o con un cierre aproximado. */
  aproximada: boolean;
}

export type VelaFuente = Omit<Vela, "cierre"> & { cierre: number | null };

/** Velas de una acción alineadas con `PaqueteVelas.fechas`; `null` en `cierre` = ese día no transó. */
export interface SerieVelas {
  moneda: Moneda;
  apertura: (number | null)[];
  maximo: (number | null)[];
  minimo: (number | null)[];
  cierre: (number | null)[];
  /** En unidades de `escalaVolumen` acciones, con cuatro cifras: alcanza para la barra y el "185,8 M". */
  volumen: (number | null)[];
  escalaVolumen: number;
  /** Posiciones de los días aproximados (casi nunca hay: así pesa menos que un arreglo de booleanos). */
  aproximadas: number[];
}

/** Todas las acciones con las mismas fechas, para mandarlas juntas al navegador. */
export interface PaqueteVelas {
  /** Última fecha con alguna vela (AAAA-MM-DD). */
  hasta: string;
  /** Días en que transó al menos una acción, en orden. */
  fechas: string[];
  /** Dólar observado en pesos al cierre de cada fecha; `null` si ese día no hubo dato. */
  dolar: (number | null)[];
  /** Claves `chile:TICKER` / `internacional:TICKER`. */
  acciones: Record<string, SerieVelas>;
}

/**
 * Menos cifras para que el paquete pese menos: pesos enteros sobre $1.000 (error < 0,05%), dos
 * decimales sobre 1 y cuatro bajo 1. Es redondeo, no se inventa nada.
 */
export function redondearPrecio(valor: number): number {
  const decimales = Math.abs(valor) >= 1000 ? 0 : Math.abs(valor) >= 1 ? 2 : 4;
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

const redondearONulo = (v: number | null) => (v === null ? null : redondearPrecio(v));

/** Junta las velas de cada acción y del dólar en un paquete con fechas comunes. Pura. */
export function empaquetarVelas(
  series: readonly { clave: string; moneda: Moneda; velas: readonly VelaFuente[] }[],
  dolar: readonly VelaFuente[],
): PaqueteVelas {
  const conCierre = (velas: readonly VelaFuente[]) => velas.filter((v) => v.cierre !== null);
  const fechas = [...new Set(series.flatMap((s) => conCierre(s.velas).map((v) => v.fecha)))].sort();
  const posicion = new Map(fechas.map((f, k) => [f, k]));
  const vacio = () => fechas.map((): number | null => null);
  const acciones: Record<string, SerieVelas> = {};
  for (const { clave, moneda, velas } of series) {
    const mayorVolumen = Math.max(0, ...velas.map((v) => v.volumen ?? 0));
    const escalaVolumen =
      mayorVolumen > 0 ? 10 ** Math.max(0, Math.floor(Math.log10(mayorVolumen)) - 3) : 1;
    const serie: SerieVelas = {
      moneda,
      apertura: vacio(),
      maximo: vacio(),
      minimo: vacio(),
      cierre: vacio(),
      volumen: vacio(),
      escalaVolumen,
      aproximadas: [],
    };
    for (const v of conCierre(velas)) {
      const k = posicion.get(v.fecha)!;
      // Andes ya deja en null la barra incoherente: se respeta tal cual, sin rellenar.
      serie.apertura[k] = redondearONulo(v.apertura);
      serie.maximo[k] = redondearONulo(v.maximo);
      serie.minimo[k] = redondearONulo(v.minimo);
      serie.cierre[k] = redondearPrecio(v.cierre!);
      serie.volumen[k] = v.volumen === null ? null : Math.round(v.volumen / escalaVolumen);
      if (v.aproximada) serie.aproximadas.push(k);
    }
    acciones[clave] = serie;
  }
  const dolarPorFecha = new Map(
    conCierre(dolar).map((v) => [v.fecha, Math.round(v.cierre! * 100) / 100]),
  );
  return {
    hasta: fechas.at(-1) ?? "",
    fechas,
    dolar: fechas.map((f) => dolarPorFecha.get(f) ?? null),
    acciones,
  };
}

export const PERIODOS = { "1M": 1, "3M": 3, "6M": 6, "1A": 12 } as const;
export type Periodo = keyof typeof PERIODOS;
export const NOMBRE_PERIODO: Record<Periodo, string> = {
  "1M": "1 mes",
  "3M": "3 meses",
  "6M": "6 meses",
  "1A": "1 año",
};

/** Misma fecha `meses` antes (el 31 de marzo menos un mes es el 28 o 29 de febrero). */
export function restarMeses(fecha: string, meses: number): string {
  const [año, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  const total = año * 12 + (mes - 1) - meses;
  const nuevoAño = Math.floor(total / 12);
  const nuevoMes = total - nuevoAño * 12;
  const diasDelMes = new Date(Date.UTC(nuevoAño, nuevoMes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(nuevoAño, nuevoMes, Math.min(dia, diasDelMes)))
    .toISOString()
    .slice(0, 10);
}

/** Primera posición de `fechas` dentro del periodo que termina en la última fecha. */
export function inicioPeriodo(fechas: readonly string[], periodo: Periodo): number {
  if (fechas.length === 0) return 0;
  const desde = restarMeses(fechas.at(-1)!, PERIODOS[periodo]);
  // Estrictamente después: un mes = del 7 de noviembre (sin incluir) al 7 de diciembre.
  const k = fechas.findIndex((f) => f > desde);
  return k === -1 ? fechas.length - 1 : k;
}

/** Velas de una acción desde la posición `desde`, solo los días que transó. Pura. */
export function velasDeAccion(paquete: PaqueteVelas, clave: string, desde = 0): Vela[] {
  const s = paquete.acciones[clave];
  if (!s) return [];
  const aproximadas = new Set(s.aproximadas);
  const velas: Vela[] = [];
  for (let k = desde; k < paquete.fechas.length; k++) {
    const cierre = s.cierre[k];
    if (cierre == null) continue;
    velas.push({
      fecha: paquete.fechas[k]!,
      apertura: s.apertura[k] ?? null,
      maximo: s.maximo[k] ?? null,
      minimo: s.minimo[k] ?? null,
      cierre,
      volumen: s.volumen[k] == null ? null : s.volumen[k]! * s.escalaVolumen,
      aproximada: aproximadas.has(k),
    });
  }
  return velas;
}

/** Pesos que suman 1: los negativos o inválidos cuentan como 0; si no queda nada, partes iguales. */
export function normalizarPesos(pesos: readonly number[]): number[] {
  const limpios = pesos.map((p) => (Number.isFinite(p) && p > 0 ? p : 0));
  const suma = limpios.reduce((s, p) => s + p, 0);
  return suma > 0 ? limpios.map((p) => p / suma) : pesos.map(() => 1 / pesos.length);
}

export interface VelasPortafolio {
  /** Sin máximo, mínimo ni volumen: ver P8 en DECISIONS.md. */
  velas: Vela[];
  /** Las acciones que entraron, en el orden de `pesos`. */
  claves: string[];
  pesos: number[];
  /** Sin velas en el paquete o sin precio al inicio del periodo. */
  fuera: string[];
}

/**
 * Valor diario en pesos de un portafolio que compra al cierre del primer día y no vuelve a
 * rebalancear (comprar y mantener).
 *
 * - Cierre: suma de unidades × cierre de cada acción. Un día en que una bolsa no abrió, sus acciones
 *   valen su último cierre.
 * - Apertura: lo mismo con las aperturas; `null` si alguna acción que transó ese día no la tiene.
 * - Máximo y mínimo: siempre `null`. La suma de los máximos de cada acción no es el máximo del
 *   portafolio (cada una lo toca a distinta hora, y Chile y Nueva York abren a distinta hora).
 * - Acciones de EE.UU.: precio en dólares × dólar del mismo día (o el último conocido).
 *
 * Pura. `null` si ninguna acción tiene precio en el periodo.
 */
export function velasPortafolio(
  paquete: PaqueteVelas,
  posiciones: readonly { clave: string; peso: number }[],
  desde = 0,
  valorInicial = 1,
): VelasPortafolio | null {
  const conDatos = posiciones.filter((p) => paquete.acciones[p.clave]);
  const series = conDatos.map((p) => paquete.acciones[p.clave]!);
  // Se descartan las que no tienen ningún precio hasta el final del periodo.
  const tienePrecio = series.map((s) => s.cierre.some((c) => c !== null));
  const entran = conDatos.filter((_, i) => tienePrecio[i]);
  const suyas = series.filter((_, i) => tienePrecio[i]);
  if (entran.length === 0) return null;
  const pesos = normalizarPesos(entran.map((p) => p.peso));
  const enDolares = suyas.map((s) => s.moneda === "USD");
  const necesitaDolar = enDolares.some(Boolean);

  const ultimo: (number | null)[] = suyas.map(() => null);
  let dolar: number | null = null;
  let unidades: number[] | null = null;
  const velas: Vela[] = [];

  for (let k = 0; k < paquete.fechas.length; k++) {
    dolar = paquete.dolar[k] ?? dolar;
    let transo = false;
    let aproximada = false;
    let apertura: number | null = 0;
    const aperturas: (number | null)[] = [];
    for (let i = 0; i < suyas.length; i++) {
      const s = suyas[i]!;
      const cierre = s.cierre[k];
      if (cierre == null) {
        // Su bolsa no abrió: vale lo mismo que al último cierre, también a la apertura.
        aperturas.push(ultimo[i] ?? null);
        continue;
      }
      transo = true;
      aperturas.push(s.apertura[k] ?? null);
      if (s.aproximadas.includes(k)) aproximada = true;
      ultimo[i] = cierre;
    }
    if (k < desde || !transo) continue;
    if (ultimo.some((u) => u === null) || (necesitaDolar && dolar === null)) continue;
    const enPesos = (precio: number, i: number) => (enDolares[i] ? precio * dolar! : precio);
    unidades ??= pesos.map((p, i) => (p * valorInicial) / enPesos(ultimo[i]!, i));
    const u = unidades;
    const cierre = ultimo.reduce<number>((s, c, i) => s + u[i]! * enPesos(c!, i), 0);
    for (let i = 0; i < aperturas.length; i++) {
      const a = aperturas[i] ?? null;
      apertura = a === null || apertura === null ? null : apertura + u[i]! * enPesos(a, i);
    }
    velas.push({
      fecha: paquete.fechas[k]!,
      apertura,
      maximo: null,
      minimo: null,
      cierre,
      volumen: null,
      aproximada,
    });
  }
  if (velas.length === 0) return null;
  return {
    velas,
    claves: entran.map((p) => p.clave),
    pesos,
    fuera: posiciones.filter((p) => !entran.includes(p)).map((p) => p.clave),
  };
}

/**
 * Barras de cierre a cierre: cada día va del cierre anterior al de ese día, sin máximo ni mínimo.
 * Es como se dibuja el portafolio: todos los días tienen los dos datos, y son datos reales (P8). El
 * primer día no tiene cierre anterior y queda solo con su cierre.
 */
export function barrasCierreACierre(velas: readonly Vela[]): Vela[] {
  return velas.map((v, i) => ({
    ...v,
    apertura: velas[i - 1]?.cierre ?? null,
    maximo: null,
    minimo: null,
  }));
}

export interface ResumenVelas {
  desde: string;
  hasta: string;
  /** Del primer cierre al último. */
  cambio: number;
  /** Mayor baja desde un máximo, entre cierres diarios (negativa o 0). */
  peorCaida: number;
}

export function resumirVelas(velas: readonly Vela[]): ResumenVelas | null {
  if (velas.length === 0) return null;
  const retornos = velas.slice(1).map((v, i) => v.cierre / velas[i]!.cierre - 1);
  return {
    desde: velas[0]!.fecha,
    hasta: velas.at(-1)!.fecha,
    cambio: velas.at(-1)!.cierre / velas[0]!.cierre - 1,
    peorCaida: peorCaida(retornos),
  };
}
