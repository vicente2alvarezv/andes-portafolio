import { esMercadoId, type MercadoId } from "@/config/mercados";

/**
 * Los portafolios de cada persona, guardados solo en su navegador. Nada de esto llega al servidor. Si
 * el navegador bloquea el almacenamiento, duran lo que dure la pestaña.
 */
const CLAVE = "andes:portafolios";
/** Primera versión: una sola lista sin nombre. Se convierte en el primer portafolio. */
const CLAVE_ANTERIOR = "andes:inversiones";

export const NOMBRE_INICIAL = "Mi portafolio";
const NOMBRE_OPTIMIZADO = "Optimizado";
export const LARGO_NOMBRE = 30;

/** `chile:SQM-B`, `internacional:NVDA` o `fondo:8118` (un fondo mutuo chileno, por su RUN). */
export type ClaveInversion = `${MercadoId}:${string}` | `fondo:${string}`;

export const claveFondo = (run: string): ClaveInversion => `fondo:${run}`;
export const esClaveFondo = (clave: string) => clave.startsWith("fondo:");

/** Cómo anotó la persona cuánto tiene: un monto en pesos o un número de acciones. */
export type Unidad = "pesos" | "acciones";

export interface Inversion {
  clave: ClaveInversion;
  /**
   * En pesos; `null` si la persona no lo ingresó. Sin precio de compra es lo que tiene hoy; con
   * precio de compra, lo que invirtió.
   */
  monto: number | null;
  /** Por defecto, en pesos. */
  unidad?: Unidad;
  /** Número de acciones (puede tener decimales); `null` si no lo ingresó. */
  cantidad?: number | null;
  /** Precio por acción al comprar, en la moneda de la acción (US$ las de EE.UU.). Opcional. */
  precioCompra?: number | null;
}

/** Lo que la persona puede cambiar de una inversión, además de quitarla. */
export type DetalleInversion = Pick<Inversion, "monto" | "unidad" | "cantidad" | "precioCompra">;

export interface Portafolio {
  id: number;
  nombre: string;
  inversiones: Inversion[];
}

export interface Portafolios {
  lista: Portafolio[];
  /** `id` del que se está viendo. */
  activo: number;
}

export const claveInversion = (mercado: MercadoId, ticker: string): ClaveInversion =>
  `${mercado}:${ticker}`;

function desdeJson(crudo: string | null): unknown {
  try {
    return JSON.parse(crudo ?? "null");
  } catch {
    return null;
  }
}

const positivo = (x: unknown): number | null =>
  typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null;

/** Descarta cualquier cosa que no sea una inversión, sin botar el resto. */
function validarInversiones(datos: unknown): Inversion[] {
  if (!Array.isArray(datos)) return [];
  const porClave = new Map<ClaveInversion, Inversion>();
  for (const d of datos as Record<string, unknown>[]) {
    if (typeof d?.clave !== "string") continue;
    const [mercado, ticker] = d.clave.split(":");
    if (!ticker) continue;
    let clave: ClaveInversion;
    if (esMercadoId(mercado)) clave = claveInversion(mercado, ticker);
    else if (mercado === "fondo" && /^\d{1,6}$/.test(ticker)) clave = claveFondo(ticker);
    else continue;
    if (porClave.has(clave)) continue;
    const inversion: Inversion = { clave, monto: positivo(d.monto) };
    if (d.unidad === "acciones") inversion.unidad = "acciones";
    const cantidad = positivo(d.cantidad);
    if (cantidad !== null) inversion.cantidad = cantidad;
    const precioCompra = positivo(d.precioCompra);
    if (precioCompra !== null) inversion.precioCompra = precioCompra;
    porClave.set(clave, inversion);
  }
  return [...porClave.values()];
}

const limpiarNombre = (nombre: unknown) =>
  (typeof nombre === "string" ? nombre.trim().slice(0, LARGO_NOMBRE).trim() : "") || NOMBRE_INICIAL;

/** Lee lo guardado. Siempre hay al menos un portafolio. Pura. */
export function leerPortafolios(crudo: string | null, anterior: string | null = null): Portafolios {
  const datos = desdeJson(crudo) as { lista?: unknown; activo?: unknown } | null;
  const guardados = Array.isArray(datos?.lista) ? (datos.lista as Partial<Portafolio>[]) : [];
  const lista = guardados
    .filter((p) => p !== null && typeof p === "object")
    .map((p, i) => ({
      id: i + 1,
      nombre: limpiarNombre(p.nombre),
      inversiones: validarInversiones(p.inversiones),
    }));
  if (lista.length === 0) {
    const inversiones = validarInversiones(desdeJson(anterior));
    return { lista: [{ id: 1, nombre: NOMBRE_INICIAL, inversiones }], activo: 1 };
  }
  const posicion = guardados.findIndex((p) => p?.id === datos?.activo);
  return { lista, activo: lista[posicion]?.id ?? lista[0]!.id };
}

export function alternarInversion(lista: readonly Inversion[], clave: ClaveInversion): Inversion[] {
  return lista.some((i) => i.clave === clave)
    ? lista.filter((i) => i.clave !== clave)
    : [...lista, { clave, monto: null }];
}

/** Agrega un portafolio y lo deja a la vista. Pura. */
export function agregarPortafolio(
  p: Portafolios,
  nombre: string,
  inversiones: Inversion[] = [],
): Portafolios {
  const id = Math.max(...p.lista.map((x) => x.id)) + 1;
  return { lista: [...p.lista, { id, nombre: limpiarNombre(nombre), inversiones }], activo: id };
}

/** Quita el portafolio activo. Si era el único, queda uno vacío. Pura. */
export function quitarActivo(p: Portafolios): Portafolios {
  const lista = p.lista.filter((x) => x.id !== p.activo);
  return lista.length > 0 ? { lista, activo: lista[0]!.id } : leerPortafolios(null);
}

/** Cuántos separadores (`.` o `,`) hay en un texto. */
const contar = (texto: string, separador: string) => texto.split(separador).length - 1;

/**
 * Lo que se escribe en un campo numérico a número; `null` si no hay un número positivo. Acepta la
 * forma chilena (`1.500.000`, `3.250,75`), la de EE.UU. (`151.66`, `1,500,000`) y sin separadores.
 * Una coma sola es decimal (`1,5`), salvo en pesos enteros, donde `1,500` es mil quinientos; un punto
 * solo seguido de tres cifras es de miles (`1.500`). Pura.
 */
export function leerNumero(texto: string, decimales = true): number | null {
  const t = texto.replace(/[^\d.,]/g, "");
  if (!/\d/.test(t)) return null;
  const punto = t.lastIndexOf(".");
  const coma = t.lastIndexOf(",");
  const tresCifras = (i: number) => /^\d{3}$/.test(t.slice(i + 1));
  let decimal = -1;
  if (punto >= 0 && coma >= 0) decimal = Math.max(punto, coma);
  else if (coma >= 0 && contar(t, ",") === 1 && (decimales || !tresCifras(coma))) decimal = coma;
  else if (punto >= 0 && contar(t, ".") === 1 && !tresCifras(punto)) decimal = punto;
  const entero = (decimal >= 0 ? t.slice(0, decimal) : t).replace(/\D/g, "").slice(0, 13);
  const fraccion = decimal >= 0 ? t.slice(decimal + 1).replace(/\D/g, "") : "";
  const numero = Number(`${entero || "0"}.${fraccion || "0"}`);
  const resultado = decimales ? numero : Math.round(numero);
  return resultado > 0 ? resultado : null;
}

/** Lo que se escribe en un campo de monto (`1.500.000`) a pesos enteros; `null` si no hay un número. Pura. */
export const leerMonto = (texto: string): number | null => leerNumero(texto, false);

/**
 * Reparte un monto según los pesos, en pesos enteros y sumando exactamente el total. Lo que pesa menos
 * de 0,5% queda fuera. Pura.
 */
export function repartirMonto(
  claves: readonly ClaveInversion[],
  pesos: readonly number[],
  total: number,
): Inversion[] {
  const partes = claves
    .map((clave, i) => ({ clave, monto: Math.round(total * pesos[i]!) }))
    .filter((p, i) => pesos[i]! >= 0.005 && p.monto > 0);
  const mayor = partes.reduce<(typeof partes)[number] | null>(
    (m, p) => (m && m.monto >= p.monto ? m : p),
    null,
  );
  if (mayor) mayor.monto += total - partes.reduce((s, p) => s + p.monto, 0);
  return partes;
}

// Estado compartido por toda la página (para useSyncExternalStore).
let actual: Portafolios | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((oyente) => oyente());

function leerDelNavegador(): Portafolios {
  try {
    return leerPortafolios(
      window.localStorage.getItem(CLAVE),
      window.localStorage.getItem(CLAVE_ANTERIOR),
    );
  } catch {
    return leerPortafolios(null);
  }
}

export function obtenerPortafolios(): Portafolios {
  actual ??= leerDelNavegador();
  return actual;
}

export const portafolioActivo = (p: Portafolios): Portafolio =>
  p.lista.find((x) => x.id === p.activo) ?? p.lista[0]!;

/** Otra pestaña cambió los portafolios. */
function alCambiarOtraPestana(e: StorageEvent) {
  if (e.key !== CLAVE && e.key !== null) return;
  actual = leerDelNavegador();
  avisar();
}

export function suscribirPortafolios(oyente: () => void): () => void {
  oyentes.add(oyente);
  // Agregar dos veces la misma función no la duplica.
  window.addEventListener("storage", alCambiarOtraPestana);
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) window.removeEventListener("storage", alCambiarOtraPestana);
  };
}

function guardar(portafolios: Portafolios): void {
  actual = portafolios;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(portafolios));
  } catch {
    // Sin almacenamiento (modo privado estricto): viven en esta pestaña.
  }
  avisar();
}

function cambiarActivo(cambio: (p: Portafolio) => Portafolio): void {
  const p = obtenerPortafolios();
  guardar({ ...p, lista: p.lista.map((x) => (x.id === p.activo ? cambio(x) : x)) });
}

export const verPortafolio = (id: number) => guardar({ ...obtenerPortafolios(), activo: id });

export const crearPortafolio = (nombre: string, inversiones?: Inversion[]) =>
  guardar(agregarPortafolio(obtenerPortafolios(), nombre, inversiones));

/** Guarda el resultado de la guía: en el portafolio a la vista si está vacío o, si no, en uno nuevo. */
export function guardarReparto(inversiones: Inversion[]): void {
  if (portafolioActivo(obtenerPortafolios()).inversiones.length === 0) {
    cambiarActivo((p) => ({ ...p, inversiones }));
  } else {
    crearPortafolio(NOMBRE_OPTIMIZADO, inversiones);
  }
}

export const borrarPortafolio = () => guardar(quitarActivo(obtenerPortafolios()));

export const renombrarPortafolio = (nombre: string) =>
  cambiarActivo((p) => ({ ...p, nombre: limpiarNombre(nombre) }));

export const cambiarInversion = (clave: ClaveInversion) =>
  cambiarActivo((p) => ({ ...p, inversiones: alternarInversion(p.inversiones, clave) }));

export const cambiarDetalle = (clave: ClaveInversion, cambio: Partial<DetalleInversion>) =>
  cambiarActivo((p) => ({
    ...p,
    inversiones: p.inversiones.map((i) => (i.clave === clave ? { ...i, ...cambio } : i)),
  }));

export const cambiarMonto = (clave: ClaveInversion, monto: number | null) =>
  cambiarDetalle(clave, { monto });
