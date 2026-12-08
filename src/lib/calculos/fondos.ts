import type { PaqueteFondos } from "@/lib/andes";
import { claveFondo, esClaveFondo, type ClaveInversion } from "@/lib/inversiones";
import type { RetornosSemanales } from "./analisis-inversiones";
import type { PaqueteVelas, SerieVelas } from "./velas";

/**
 * Fondos mutuos dentro de Cumbre (P10): se suman a las acciones como una más. Su "precio" es el
 * valor cuota del día, sus retornos semanales vienen netos de costos y su gráfico diario es solo el
 * cierre (un fondo no tiene apertura, máximo ni mínimo). Todo puro.
 */

type Fondo = PaqueteFondos["fondos"][number];

export interface FondoInversion {
  tipo: "fondo";
  clave: ClaveInversion;
  run: string;
  nombre: string;
  nombreCorto: string;
  administradora: string;
  categoria: string | null;
  moneda: "CLP" | "USD";
  /** Último valor cuota, en la moneda del fondo; `null` si no hay. */
  precio: number | null;
  /** Fecha de ese valor cuota. */
  fecha: string | null;
  /** Cambio del valor cuota respecto del día anterior con dato. */
  variacion: number | null;
  aproximada: false;
  motivo: null;
  /** Acciones que Andes cotiza, en % del fondo, de mayor a menor. */
  cartera: { clave: string; porcentaje: number }[];
}

/** Siglas que van en mayúsculas en los nombres de fondos y administradoras. */
const SIGLAS = new Set([
  "BCI",
  "BTG",
  "BICE",
  "ETF",
  "IPSA",
  "MSCI",
  "USA",
  "EEUU",
  "APV",
  "LV",
  "UF",
  "ESG",
  "AGF",
  "SURA",
  "S&P",
  "II",
  "III",
  "IV",
  "CLP",
  "USD",
  "GDP",
  "MM",
]);

/** `VISION MONEY MARKET` → `Vision Money Market`, sin tocar las siglas. Pura. */
export function nombrePropio(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => {
      if (SIGLAS.has(p.toUpperCase())) return p.toUpperCase();
      if (i > 0 && ["de", "del", "y", "en", "la", "las", "los"].includes(p)) return p;
      return p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(" ");
}

/** Marcas que se escriben de una forma propia. */
const MARCAS: Record<string, string> = {
  BANCOESTADO: "BancoEstado",
  LARRAINVIAL: "LarrainVial",
  SOYFOCUS: "SoyFocus",
};

/** `BTG PACTUAL CHILE S.A. ADMINISTRADORA GENERAL DE FONDOS` → `BTG Pactual`. Pura. */
export function administradoraCorta(nombre: string | null | undefined): string {
  if (!nombre) return "";
  const corte = nombre
    .toUpperCase()
    // "ADMINISTRADORA GENERAL DE FONDOS SURA S.A." pone la marca al final.
    .replace(/^ADMINISTRADORA GENERAL DE FONDOS\s+/, "")
    .split(
      /\s+(?:ADMINISTRADORA|ASSET|S\.A\.|SA\b|AGF|INVERSIONES|ADM\.|CHILE|GESTI[OÓ]N|FONDOS)(?=\s|$)/,
    )[0]!;
  return MARCAS[corte] ?? nombrePropio(corte || nombre);
}

/**
 * Nombre para mostrar: el nombre completo sin "Fondo mutuo" (`Banchile Selección Acciones
 * Chilenas`), porque el corto de la AAFM viene abreviado (`FM BCH SEL ACCIONES`). Pura.
 */
export function nombreFondo(nombre: string, nombreLargo: string | null | undefined): string {
  const largo = nombreLargo?.replace(/^FONDO MUTUO\s+/i, "").trim();
  return nombrePropio(largo || nombre);
}

/** El último valor con dato y su cambio contra el anterior con dato. */
function ultimoValor(valores: readonly (number | null)[], dias: readonly string[]) {
  let ultimo = -1;
  for (let i = valores.length - 1; i >= 0; i--) {
    if (valores[i] != null) {
      ultimo = i;
      break;
    }
  }
  if (ultimo < 0) return { precio: null, fecha: null, variacion: null };
  let previo = -1;
  for (let i = ultimo - 1; i >= 0; i--) {
    if (valores[i] != null) {
      previo = i;
      break;
    }
  }
  const precio = valores[ultimo]!;
  return {
    precio,
    fecha: dias[ultimo] ?? null,
    variacion: previo >= 0 ? precio / valores[previo]! - 1 : null,
  };
}

/** Los fondos listos para buscarlos y agregarlos. Pura. */
export function fondosParaElegir(p: PaqueteFondos): FondoInversion[] {
  return p.fondos.map((f: Fondo) => ({
    tipo: "fondo",
    clave: claveFondo(f.run),
    run: f.run,
    nombre: nombrePropio(f.nombreLargo ?? f.nombre),
    nombreCorto: nombreFondo(f.nombre, f.nombreLargo),
    administradora: administradoraCorta(f.administradora),
    categoria: f.categoria,
    moneda: f.moneda,
    ...ultimoValor(f.valores, p.dias),
    aproximada: false,
    motivo: null,
    cartera: [...f.cartera].sort((a, b) => b.porcentaje - a.porcentaje),
  }));
}

const DIA = 86_400_000;
const semanasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / (7 * DIA));

/**
 * Suma los fondos elegidos a los retornos semanales de las acciones, en las mismas semanas (cada
 * retorno va en la semana que termina en su viernes). Los fondos en dólares quedan marcados para
 * pasarlos a pesos como las acciones de EE.UU. Pura.
 */
export function retornosConFondos(
  datos: RetornosSemanales,
  p: PaqueteFondos,
  claves: readonly string[],
): RetornosSemanales {
  const total = datos.dolar.length;
  const acciones = { ...datos.acciones };
  const enDolares = [...(datos.enDolares ?? [])];
  for (const f of p.fondos) {
    const clave = claveFondo(f.run);
    if (!claves.includes(clave)) continue;
    const serie: (number | null)[] = new Array(total).fill(null);
    f.retornos.forEach((r, k) => {
      const termina = p.viernes[k + 1];
      if (r === null || !termina) return;
      const i = total - 1 - semanasEntre(termina, datos.hasta);
      if (i >= 0 && i < total) serie[i] = r;
    });
    acciones[clave] = serie;
    if (f.moneda === "USD") enDolares.push(clave);
  }
  return { ...datos, acciones, enDolares };
}

/**
 * Suma el valor cuota diario de los fondos elegidos al paquete de velas, en las mismas fechas. Un
 * fondo solo tiene cierre: apertura, máximo, mínimo y volumen quedan vacíos. Pura.
 */
export function velasConFondos(
  paquete: PaqueteVelas,
  p: PaqueteFondos,
  claves: readonly string[],
): PaqueteVelas {
  const indice = new Map(paquete.fechas.map((f, i) => [f, i]));
  const acciones = { ...paquete.acciones };
  for (const f of p.fondos) {
    const clave = claveFondo(f.run);
    if (!claves.includes(clave)) continue;
    const cierre: (number | null)[] = paquete.fechas.map(() => null);
    f.valores.forEach((v, k) => {
      const i = indice.get(p.dias[k]!);
      if (v !== null && i !== undefined) cierre[i] = v;
    });
    const vacio = paquete.fechas.map(() => null);
    const serie: SerieVelas = {
      moneda: f.moneda,
      apertura: vacio,
      maximo: vacio,
      minimo: vacio,
      cierre,
      volumen: vacio,
      escalaVolumen: 1,
      aproximadas: [],
    };
    acciones[clave] = serie;
  }
  return { ...paquete, acciones };
}

export const tieneFondos = (claves: readonly string[]) => claves.some(esClaveFondo);
