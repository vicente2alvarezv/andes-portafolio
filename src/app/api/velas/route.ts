import { io } from "next/cache";
import { obtenerPaqueteVelas } from "@/lib/andes";

/**
 * GET /api/velas
 * Velas diarias del último año de todas las acciones y el dólar, traídas desde Andes Screener. Van
 * todas juntas, como `/api/retornos`, para que el servidor no sepa qué acciones mira cada persona.
 */
export async function GET() {
  await io();
  try {
    return Response.json(await obtenerPaqueteVelas(), {
      headers: {
        "Cache-Control": "public, max-age=600, s-maxage=1800, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("[velas]", error instanceof Error ? error.message : error);
    return Response.json({ error: "Andes Screener no respondió" }, { status: 502 });
  }
}
