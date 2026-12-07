// Capturas de revisión (no es una prueba): node tests/capturas.mjs <url base> <carpeta>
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
  const pagina = await navegador.newPage({
    viewport: { width: ancho, height: ancho < 768 ? 844 : 900 },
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
  await pagina.goto(`${base}/portafolio`);
  await pagina.getByRole("region", { name: /optimizado/ }).waitFor({ timeout: 60_000 });
  await pagina.getByText("Las dos mezclas, día a día").waitFor({ timeout: 90_000 });
  await pagina
    .getByRole("region", { name: "Tus acciones, día a día" })
    .getByRole("article")
    .first()
    .waitFor();
  await pagina.waitForTimeout(1200);
  const anchoPagina = await pagina.evaluate(() => document.documentElement.scrollWidth);
  console.log(ancho, "scrollWidth", anchoPagina, "errores", errores);
  await pagina.screenshot({ path: `${carpeta}/portafolio-${ancho}.png`, fullPage: true });
  // Pantallas sucesivas desde el antes y después, del tamaño del teléfono, para revisarlas de cerca.
  const inicio = await pagina
    .getByRole("region", { name: /optimizado/ })
    .evaluate((e) => e.getBoundingClientRect().top + window.scrollY - 8);
  const alto = ancho < 768 ? 844 : 900;
  for (let k = 0; k < (ancho < 768 ? 5 : 3); k++) {
    await pagina.screenshot({
      path: `${carpeta}/portafolio-${ancho}-${k + 1}.png`,
      fullPage: true,
      clip: { x: 0, y: inicio + k * alto, width: ancho, height: alto },
    });
  }
  await pagina.goto(`${base}/`);
  await pagina.waitForTimeout(2500);
  await pagina.screenshot({ path: `${carpeta}/portada-${ancho}.png`, fullPage: false });
  await pagina.close();
}
await navegador.close();
