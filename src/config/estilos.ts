/**
 * Direcciones visuales en evaluación. Cada una cambia nombre, colores y tipografía; la estructura es
 * la misma. Se prueban con `?estilo=<id>` y, una vez elegida, las demás se borran.
 */
export const ESTILOS = [
  {
    id: "andes",
    nombre: "Andes Portafolio",
    idea: "Hermano de Andes Screener: mismo azul noche y el verde como acento.",
  },
  {
    id: "cordada",
    nombre: "Cordada",
    idea: "Como en la montaña: amarrados, una caída no arrastra a todos. Papel cálido y títulos con serifa.",
  },
  {
    id: "cumbre",
    nombre: "Cumbre",
    idea: "Oscuro profundo con luz de amanecer: más tecnológico, al estilo de Linear o Stripe.",
  },
  {
    id: "balance",
    nombre: "Balance",
    idea: "Blanco y azul cobalto: claro y sobrio, como un banco moderno.",
  },
] as const;

export type EstiloId = (typeof ESTILOS)[number]["id"];
export const ESTILO_POR_DEFECTO: EstiloId = "andes";

/**
 * Se ejecuta antes de pintar: toma `?estilo=` (o el último usado) y lo deja en `<html data-estilo>`,
 * para que la página no parpadee con otro estilo al cargar.
 */
export const SCRIPT_ESTILO = `(()=>{try{const v=${JSON.stringify(ESTILOS.map((e) => e.id))};const q=new URLSearchParams(location.search).get("estilo");const s=v.includes(q)?q:localStorage.getItem("portafolio-estilo");if(q&&v.includes(q))localStorage.setItem("portafolio-estilo",q);if(v.includes(s))document.documentElement.dataset.estilo=s;}catch{}})();`;
