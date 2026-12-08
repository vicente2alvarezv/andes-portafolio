import { expect, test } from "@playwright/test";

test("la portada explica el riesgo con datos reales", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("una caída no se lleve todo");
  // El caso real: seis empresas y los dos gráficos, antes y después, con su resultado.
  const vista = page.getByRole("figure").first();
  await expect(vista.getByRole("listitem")).toHaveCount(6, { timeout: 30_000 });
  await expect(vista).toContainText("Antes");
  await expect(vista).toContainText("Después");
  await expect(vista).toContainText("Partes iguales");
  await expect(vista).toContainText(/en el año/);
  await expect(vista).toContainText(/no asegura lo que viene/);

  const deslizador = page.getByLabel("Cantidad de empresas");
  const riesgo = page.locator("#como-funciona dd").first();
  const conUna = await riesgo.textContent();
  await deslizador.fill("15");
  await expect(riesgo).not.toHaveText(conUna!);
  await page.getByRole("button", { name: "Estados Unidos" }).click();
  await expect(page.getByText(/acciones de la bolsa de EE.UU./)).toBeVisible();

  // El caso completo, en tres pasos, con el gráfico día a día que se recorre con las flechas.
  await expect(page.getByRole("heading", { name: /Qué pasó después/ })).toBeVisible();
  const grafico = page.getByRole("application", { name: /Valor diario de las dos mezclas/ });
  await grafico.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#ejemplo").getByText("Diferencia")).toBeVisible();
  await expect(page.getByText(/No es una recomendación/).first()).toBeVisible();
});

test("el video de la portada parte solo y se recorre por capítulos", async ({ page }) => {
  await page.goto("/");
  const video = page.getByRole("region", { name: /Video: qué es el riesgo/ });
  await expect(video.getByRole("button", { name: "Pausar" })).toBeVisible({ timeout: 30_000 });
  await expect(video.getByRole("heading", { name: "Esto es el riesgo." })).toBeVisible();
  await expect(video).toContainText(/± \$\d+,\d millones/);
  await video.getByRole("button", { name: /^Capítulo 3:/ }).click();
  await expect(video.getByRole("heading", { name: /se lleva arena/ })).toBeVisible();
  await video.getByRole("button", { name: /^Capítulo 5:/ }).click();
  await expect(video.getByRole("heading", { name: /^Con Cumbre/ })).toBeVisible();
  await video.getByRole("button", { name: "Pausar" }).click();
  await expect(video.getByRole("button", { name: "Reproducir" })).toBeVisible();
});

for (const ruta of ["/", "/portafolio", "/metodologia"]) {
  test(`${ruta} no tiene desplazamiento horizontal`, async ({ page }) => {
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
}
