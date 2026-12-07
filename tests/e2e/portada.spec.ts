import { expect, test } from "@playwright/test";

test("la portada explica el riesgo con datos reales", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("una caída no se lleve todo");
  // El ejemplo trae seis empresas reales y sus porcentajes.
  const vista = page.getByRole("figure");
  await expect(vista.getByRole("listitem")).toHaveCount(6, { timeout: 30_000 });
  // Antes y después en chico: partes iguales → optimizado.
  await expect(vista).toContainText("Partes iguales");
  await expect(vista.getByRole("listitem").first()).toContainText("pasa a");

  const deslizador = page.getByLabel("Cantidad de empresas");
  const riesgo = page.locator("dd").first();
  const conUna = await riesgo.textContent();
  await deslizador.fill("15");
  await expect(riesgo).not.toHaveText(conUna!);
  await page.getByRole("button", { name: "Estados Unidos" }).click();
  await expect(page.getByText(/acciones de la bolsa de EE.UU./)).toBeVisible();

  await expect(page.getByRole("heading", { name: "¿Habría funcionado?" })).toBeVisible();
  await expect(page.getByText(/No es una recomendación/).first()).toBeVisible();
});

for (const ruta of ["/", "/portafolio", "/metodologia"]) {
  test(`${ruta} no tiene desplazamiento horizontal`, async ({ page }) => {
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
}
