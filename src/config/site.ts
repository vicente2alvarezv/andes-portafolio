/**
 * Identidad del producto. El nombre definitivo se elige entre las direcciones de `estilos.ts`;
 * cambiarlo es cambiar este archivo.
 */
export const SITE = {
  nombre: "Andes Portafolio",
  descripcion:
    "Elige tus acciones de Chile y Estados Unidos y te ayudamos a repartir la plata para que una caída no se lleve todo. Con datos reales, gratis y sin cuenta.",
  locale: "es-CL",
  zonaHoraria: "America/Santiago",
  avisoLegal:
    "Información referencial con fines educativos. No constituye recomendación ni asesoría de inversión. Los cálculos usan precios pasados, que no aseguran resultados futuros.",
} as const;

/** Andes Screener: la fuente de los datos y el sitio hermano. */
export const ANDES_URL = (process.env.ANDES_URL ?? "https://andes-screener.vercel.app").replace(
  /\/$/,
  "",
);

/** Dirección pública de Andes Screener, para los enlaces que ve la persona. */
export const ANDES_PUBLICO = "https://andes-screener.vercel.app";
