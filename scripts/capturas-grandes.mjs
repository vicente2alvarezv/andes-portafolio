// Capturas de revisión de los gráficos a pantalla completa (no es una prueba):
// node scripts/capturas-grandes.mjs <url base> <carpeta>
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3190";
const carpeta = process.argv[3] ?? ".";
const portafolio = {
  lista: [
    {
      id: 1,
      nombre: "Mi portafolio",
      inversiones: [
        { clave: "chile:SQM-B", monto: 1500000 },
        { clave: "internacional:NVDA", monto: 2000000 },
        { clave: "chile:FALABELLA", monto: 500000, precioCompra: 2800 },
        { clave: "internacional:AAPL", monto: 1000000 },
      ],
    },
  ],
  activo: 1,
};

const navegador = await chromium.launch({ channel: "chrome" });
for (const ancho of [390, 1440]) {
  const alto = ancho < 768 ? 844 : 900;
  const pagina = await navegador.newPage({
    viewport: { width: ancho, height: alto },
    deviceScaleFactor: ancho < 768 ? 2 : 1,
    locale: "es-CL",
  });
  await pagina.addInitScript(
    (p) => localStorage.setItem("andes:portafolios", JSON.stringify(p)),
    portafolio,
  );
  await pagina.goto(`${base}/portafolio`);
  const seccion = pagina.getByRole("region", { name: "Tus acciones, día a día" });
  await seccion.getByRole("article").first().waitFor({ timeout: 90_000 });
  await seccion.scrollIntoViewIfNeeded();
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: `${carpeta}/acciones-${ancho}.png` });

  await seccion.getByRole("button", { name: "Ver Nvidia en pantalla completa" }).click();
  const dialogo = pagina.getByRole("dialog");
  const grafico = dialogo.getByRole("application");
  await grafico.waitFor();
  const caja = await grafico.boundingBox();
  await pagina.mouse.move(caja.x + caja.width * 0.62, caja.y + caja.height * 0.35);
  await pagina.waitForTimeout(500);
  await pagina.screenshot({ path: `${carpeta}/accion-grande-${ancho}.png` });
  await pagina.keyboard.press("Escape");

  await pagina.getByRole("button", { name: "Ampliar las dos mezclas" }).click();
  const mezclas = pagina.getByRole("dialog").getByRole("application").first();
  await mezclas.waitFor();
  const otra = await mezclas.boundingBox();
  await pagina.mouse.move(otra.x + otra.width * 0.7, otra.y + otra.height * 0.4);
  await pagina.waitForTimeout(500);
  await pagina.screenshot({ path: `${carpeta}/mezclas-grande-${ancho}.png` });
  await pagina.close();
}
await navegador.close();
