import { io } from "next/cache";
import { obtenerAccionesAlMinuto } from "@/lib/andes";
import type { Cotizaciones } from "@/lib/calculos/en-vivo";

/**
 * GET /api/cotizaciones
 * Precio y variación del día de todas las acciones, más el dólar: lo que consulta el panel en vivo
 * cada 30 segundos (P11). Van todas juntas, como `/api/velas`, para que el servidor no sepa qué
 * acciones mira cada persona.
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
      headers: { "Cache-Control": "public, max-age=10, s-maxage=15, stale-while-revalidate=60" },
    });
  } catch (error) {
    console.error("[cotizaciones]", error instanceof Error ? error.message : error);
    return Response.json({ error: "Andes Screener no respondió" }, { status: 502 });
  }
}
