import { io } from "next/cache";
import { obtenerRetornos } from "@/lib/andes";

/**
 * GET /api/retornos
 * Retornos semanales de todas las acciones, traídos desde Andes Screener. Se envían todos para que el
 * navegador calcule el riesgo de cada portafolio sin que el servidor sepa cuáles eligió la persona.
 */
export async function GET() {
  await io();
  try {
    return Response.json(await obtenerRetornos(), {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("[retornos]", error instanceof Error ? error.message : error);
    return Response.json({ error: "Andes Screener no respondió" }, { status: 502 });
  }
}
