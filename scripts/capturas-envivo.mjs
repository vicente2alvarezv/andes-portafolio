// Capturas de revisión de la portada y del panel en vivo (no es una prueba):
// node scripts/capturas-envivo.mjs <url base> <carpeta>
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
        { clave: "chile:FALABELLA", monto: 500000 },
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
  const errores = [];
  pagina.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  pagina.on("pageerror", (e) => errores.push(e.message));
  await pagina.addInitScript(
    (p) => localStorage.setItem("andes:portafolios", JSON.stringify(p)),
    portafolio,
  );

  await pagina.goto(`${base}/`);
  const caso = pagina.getByRole("figure").first();
  await caso.waitFor({ timeout: 60_000 });
  await pagina.waitForTimeout(2500);
  await pagina.screenshot({ path: `${carpeta}/portada-${ancho}.png` });
  await caso.screenshot({ path: `${carpeta}/portada-caso-${ancho}.png` });
  const ejemplo = pagina.locator("#ejemplo");
  await ejemplo.scrollIntoViewIfNeeded();
  await pagina.waitForTimeout(2200);
  await ejemplo.screenshot({ path: `${carpeta}/portada-ejemplo-${ancho}.png` });

  await pagina.goto(`${base}/portafolio`);
  const panel = pagina.getByRole("region", { name: /^Hoy:/ });
  await panel.waitFor({ timeout: 60_000 });
  await pagina.getByText("Las dos mezclas, día a día").waitFor({ timeout: 90_000 });
  await pagina.waitForTimeout(1500);
  await panel.screenshot({ path: `${carpeta}/envivo-panel-${ancho}.png` });
  await panel.getByRole("button", { name: "Ampliar" }).click();
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: `${carpeta}/envivo-hoy-${ancho}.png` });
  const dialogo = pagina.getByRole("dialog");
  await dialogo.getByRole("button", { name: "1A" }).click();
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: `${carpeta}/envivo-1a-${ancho}.png` });

  const anchoPagina = await pagina.evaluate(() => document.documentElement.scrollWidth);
  console.log(ancho, "scrollWidth", anchoPagina, "errores", errores);
  await pagina.close();
}
await navegador.close();
