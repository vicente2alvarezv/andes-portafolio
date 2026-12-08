import { io } from "next/cache";
import { obtenerAccionesAlMinuto } from "@/lib/andes";
import type { Cotizaciones } from "@/lib/calculos/en-vivo";

/**
 * GET /api/cotizaciones
 * Precio y variación del día de todas las acciones, más el dólar: lo que consulta el panel en vivo
 * cada 5 segundos con la bolsa en movimiento (P11). Van todas juntas, como `/api/velas`, para que el
 * servidor no sepa qué acciones mira cada persona. La CDN la guarda 2 s: aunque haya mucha gente
 * mirando, el servidor responde a lo más una vez cada 2 s.
 */
export async function GET() {
  await io();
  try {
    const { acciones, dolar, valorDolar, actualizadoEn, fuente } = await obtenerAccionesAlMinuto();
    const cuerpo: Cotizaciones = {
      actualizadoEn,
      retrasoMinutos: fuente.retrasoMinutos,
      dolar: { valor: valorDolar, variacion: dolar },
      precios: Object.fromEntries(acciones.map((a) => [a.clave, [a.precio, a.variacion]])),
    };
    return Response.json(cuerpo, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=2, stale-while-revalidate=30" },
    });
  } catch (error) {
    console.error("[cotizaciones]", error instanceof Error ? error.message : error);
    return Response.json({ error: "Andes Screener no respondió" }, { status: 502 });
  }
}
