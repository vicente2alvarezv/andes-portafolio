import { io } from "next/cache";
import { obtenerFondos } from "@/lib/andes";

/**
 * GET /api/fondos
 * Todos los fondos mutuos chilenos con su valor cuota del último año, sus retornos semanales y las
 * acciones que tienen, desde Andes Screener. Van todos juntos para que el servidor no sepa qué fondos
 * mira cada persona.
 */
export async function GET() {
  await io();
  try {
    return Response.json(await obtenerFondos(), {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("[fondos]", error instanceof Error ? error.message : error);
    return Response.json({ error: "Andes Screener no respondió" }, { status: 502 });
  }
}
