import { expect, test } from "@playwright/test";

test("crear un portafolio, optimizarlo y que siga ahí al volver", async ({ page }) => {
  await page.goto("/portafolio");
  await expect(page.getByRole("heading", { name: /Te ayudamos a repartir/ })).toBeVisible();

  const buscador = page.getByLabel("Buscar una acción para agregarla");
  for (const [texto, ticker] of [
    ["falabella", "FALABELLA"],
    ["nvidia", "NVDA"],
    ["anthropic", "ANT"],
  ]) {
    await buscador.fill(texto!);
    await page.getByRole("button", { name: `${ticker}: agregar a tu portafolio` }).click();
  }
  await buscador.fill("");
  await page.getByLabel("Cuánto tienes en Nvidia, en pesos").pressSequentially("1500000");
  await page.getByLabel("Cuánto tienes en Falabella, en pesos").pressSequentially("500000");
  await expect(page.getByText("$2.000.000")).toBeVisible();
  await expect(page.getByText(/no incluye a Anthropic/)).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: "Optimizar portafolio" }).click();
  const resultado = page.getByRole("region", { name: "Portafolio optimizado" });
  await expect(resultado).toBeInViewport();
  await expect(resultado.getByText("75%").first()).toBeVisible();
  await resultado.getByRole("button", { name: "Riesgo parejo" }).click();
  await expect(resultado.getByText(/misma cuota de riesgo/)).toBeVisible();

  // Se guarda como otro portafolio y el original no cambia.
  await resultado.getByRole("button", { name: "Guardar como otro portafolio" }).click();
  const pestañas = page.getByRole("group", { name: "Tus portafolios" });
  await expect(pestañas.getByRole("button", { name: /optimizado/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await pestañas.getByRole("button", { name: "Mi portafolio", exact: true }).click();
  await expect(page.getByLabel("Cuánto tienes en Nvidia, en pesos")).toHaveValue("1.500.000");

  await page.reload();
  await expect(page.getByLabel("Cuánto tienes en Nvidia, en pesos")).toHaveValue("1.500.000");
  await page.getByRole("button", { name: "Quitar Nvidia" }).click();
  await expect(page.getByLabel("Cuánto tienes en Nvidia, en pesos")).toHaveCount(0);
});

test("desde la portada, la guía deja el portafolio armado", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Arma tu portafolio" }).click();
  const guia = page.getByRole("dialog", { name: /Te ayudamos a repartir/ });
  await guia.getByRole("button", { name: "Empezar" }).click();

  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByRole("heading", { name: /Qué empresas/ })).toBeVisible();
  await expect(dialogo.getByRole("button", { name: "Elige al menos dos" })).toBeDisabled();
  await dialogo.getByRole("button", { name: "Nvidia" }).click();
  await dialogo.getByLabel("Buscar una empresa para el portafolio").fill("falabella");
  await dialogo.getByRole("button", { name: "Falabella" }).click();
  await dialogo.getByLabel("Borrar la búsqueda").click();
  await dialogo.getByRole("button", { name: "Continuar con 2 empresas" }).click();

  await dialogo.getByRole("button", { name: "$500.000" }).click();
  await dialogo.getByRole("button", { name: "Ver cómo repartirla" }).click();
  await expect(dialogo.getByRole("list", { name: "Cuánto en cada empresa" })).toContainText("%");
  await dialogo.getByRole("button", { name: "Guardar mi portafolio" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/portafolio$/);
  await expect(page.getByText("$500.000")).toBeVisible();
  await expect(page.getByLabel("Cuánto tienes en Nvidia, en pesos")).not.toHaveValue("");
});

test("crear, renombrar y borrar un portafolio", async ({ page }) => {
  await page.goto("/portafolio");
  const pestañas = page.getByRole("group", { name: "Tus portafolios" });
  await pestañas.getByRole("button", { name: "Crear portafolio" }).click();
  await page.getByLabel("Nombre").fill("Retiro");
  await page.getByRole("button", { name: "Crear", exact: true }).click();
  await pestañas.getByRole("button", { name: /^Retiro/ }).click();
  await page.getByLabel("Nombre").fill("Casa");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await pestañas.getByRole("button", { name: /^Casa/ }).click();
  await page.getByRole("button", { name: "Borrar este portafolio" }).click();
  await page.getByRole("button", { name: "Sí, borrar “Casa”" }).click();
  await expect(pestañas.getByRole("button", { name: /^Casa/ })).toHaveCount(0);
  await expect(pestañas.getByRole("button", { name: /^Mi portafolio/ })).toBeVisible();
});

test("la lista de la persona no viaja al servidor", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "andes:inversiones",
      JSON.stringify([{ clave: "chile:FALABELLA", monto: 987654 }]),
    ),
  );
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(`${r.url()} ${r.postData() ?? ""}`));
  await page.goto("/portafolio");
  await expect(page.getByRole("heading", { name: /CAPM/ })).toBeVisible({ timeout: 30_000 });
  expect(pedidos.filter((p) => /FALABELLA|987654/.test(p))).toEqual([]);
});

test("una acción enviada desde Andes Screener queda agregada una sola vez", async ({ page }) => {
  await page.goto("/portafolio?agregar=chile:FALABELLA");
  await expect(page).toHaveURL(/\/portafolio$/);
  await expect(page.getByLabel("Cuánto tienes en Falabella, en pesos")).toBeVisible();
  await page.goto("/portafolio?agregar=chile:FALABELLA");
  await expect(page).toHaveURL(/\/portafolio$/);
  await expect(page.getByLabel("Cuánto tienes en Falabella, en pesos")).toHaveCount(1);
  // Una clave que no existe no agrega nada.
  await page.goto("/portafolio?agregar=chile:NOEXISTE");
  await expect(page).toHaveURL(/\/portafolio$/);
  await expect(page.getByRole("button", { name: /^Quitar/ })).toHaveCount(1);
});
