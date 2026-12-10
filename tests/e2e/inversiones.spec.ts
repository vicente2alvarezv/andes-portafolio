import { expect, test } from "@playwright/test";

test("crear un portafolio, optimizarlo y que siga ahí al volver", async ({ page }) => {
  await page.goto("/portafolio");
  await expect(page.getByRole("heading", { name: /Te ayudamos a repartir/ })).toBeVisible();

  const buscador = page.getByLabel("Buscar una acción, un ETF o un fondo mutuo para agregarlo");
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
  // El total de arriba (el panel "Hoy" repite el monto más abajo).
  await expect(page.getByText("$2.000.000", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/no incluye a Anthropic/)).toBeVisible({ timeout: 30_000 });

  // El antes y después aparece solo, sin apretar nada.
  const resultado = page.getByRole("region", { name: "Tu portafolio y optimizado" });
  await expect(resultado).toBeVisible();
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
  // El total de arriba (el panel "Hoy" repite el monto más abajo).
  await expect(page.getByText("$500.000", { exact: true }).first()).toBeVisible();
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
  // Los precios diarios también llegan sin decir cuáles se miran.
  await expect(
    page.getByRole("region", { name: "Tus acciones, día a día" }).getByRole("article"),
  ).toHaveCount(1, { timeout: 90_000 });
  expect(pedidos.some((p) => p.includes("/api/velas"))).toBe(true);
  expect(pedidos.filter((p) => /FALABELLA|987654/.test(p))).toEqual([]);
});

const DOS_ACCIONES = {
  lista: [
    {
      id: 1,
      nombre: "Mi portafolio",
      inversiones: [
        { clave: "chile:FALABELLA", monto: 1_000_000 },
        { clave: "internacional:AAPL", monto: 3_000_000 },
      ],
    },
  ],
  activo: 1,
};

test("al abrir, el antes y después está arriba con las dos mezclas", async ({ page }) => {
  await page.addInitScript(
    (p) => localStorage.setItem("andes:portafolios", JSON.stringify(p)),
    DOS_ACCIONES,
  );
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  await page.goto("/portafolio");

  const comparacion = page.getByRole("region", { name: "Tu portafolio y optimizado" });
  await expect(comparacion).toBeVisible({ timeout: 30_000 });
  await expect(comparacion.getByText("No es una recomendación", { exact: false })).toBeVisible();
  // Va antes que la lista de acciones.
  const arriba = (await comparacion.boundingBox())!.y;
  const lista = (await page
    .getByRole("heading", { name: "Cuánto tienes en cada una" })
    .boundingBox())!.y;
  expect(arriba).toBeLessThan(lista);

  const medidas = comparacion.getByRole("definition");
  await expect(comparacion.getByText("Riesgo propio", { exact: true })).toBeVisible();
  await expect(medidas.filter({ hasText: /optimizado/ }).first()).toContainText("%");
  // Los pesos: 25% → algo, y el mismo monto total repartido de otra forma.
  const pesos = comparacion.getByRole("list", { name: "Cuánto de cada acción" });
  await expect(pesos.getByRole("listitem")).toHaveCount(2);
  await expect(pesos).toContainText("25%");

  // El gráfico diario de las dos mezclas, a la misma escala y con la misma fecha.
  await expect(comparacion.getByText("Las dos mezclas, día a día")).toBeVisible({
    timeout: 90_000,
  });
  await expect(comparacion.getByRole("figure")).toHaveCount(2);
  await expect(
    comparacion.getByText("Si hubieras puesto tus $4.000.000", { exact: false }),
  ).toBeVisible();
  const periodo = comparacion.getByRole("group", { name: "Periodo de las dos mezclas" });
  await periodo.getByRole("button", { name: "3M" }).click();
  await expect(periodo.getByRole("button", { name: "3M" })).toHaveAttribute("aria-pressed", "true");
  const graficos = comparacion.getByRole("application");
  await graficos.first().focus();
  await page.keyboard.press("ArrowLeft");
  // Al moverse en uno, el otro marca el mismo día.
  const leyendas = comparacion.getByRole("figure").locator("[aria-live]");
  const [dia1, dia2] = await Promise.all([
    leyendas.nth(0).locator("span").first().textContent(),
    leyendas.nth(1).locator("span").first().textContent(),
  ]);
  expect(dia1).toBe(dia2);

  await expect(
    comparacion.getByRole("button", { name: "Guardar como otro portafolio" }),
  ).toBeVisible();
  expect(errores).toEqual([]);
});

test("hoy, en vivo: se amplía a pantalla completa y se cierra", async ({ page }) => {
  await page.addInitScript(
    (p) => localStorage.setItem("andes:portafolios", JSON.stringify(p)),
    DOS_ACCIONES,
  );
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(r.url()));
  await page.goto("/portafolio");
  const panel = page.getByRole("region", { name: /^Hoy:/ });
  await expect(panel).toBeVisible({ timeout: 30_000 });
  // Los dos valores de hoy, con su cambio desde el cierre anterior y el signo a la vista.
  await expect(panel.getByRole("definition").first()).toContainText("$", { timeout: 30_000 });
  await expect(panel.getByText(/Último precio/)).toBeVisible();

  await panel.getByRole("button", { name: "Ampliar" }).click();
  const grande = page.getByRole("dialog", { name: "Tu portafolio y optimizado" });
  await expect(grande).toBeVisible();
  await expect(grande.getByRole("application")).toBeVisible();
  await grande.getByRole("group", { name: "Periodo" }).getByRole("button", { name: "1A" }).click();
  await expect(grande.getByRole("table")).toContainText("Falabella");
  await page.keyboard.press("Escape");
  await expect(grande).toBeHidden();
  // Se piden todas las cotizaciones, nunca solo las de la persona.
  expect(pedidos.some((u) => u.endsWith("/api/cotizaciones"))).toBe(true);
  expect(pedidos.filter((u) => /FALABELLA|AAPL/.test(u))).toEqual([]);
});

test("cada precio que llega mueve la lista y la vela de hoy de cada acción", async ({ page }) => {
  // Para ver el movimiento sin esperar a la bolsa, la prueba sube Apple un poco en cada consulta.
  // El precio calza con el cierre anterior del paquete diario, como uno de verdad.
  const velas = (await (await page.request.get("/api/velas")).json()) as {
    fechas: string[];
    acciones: Record<string, { cierre: (number | null)[] }>;
  };
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
  const cierres = velas.acciones["internacional:AAPL"]!.cierre;
  const anterior = velas.fechas
    .map((f, k) => [f, cierres[k]] as const)
    .filter(([f, c]) => f < hoy && c != null)
    .at(-1)![1]!;
  let n = 0;
  await page.route("**/api/cotizaciones", async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as {
      actualizadoEn: string;
      precios: Record<string, [number, number]>;
    };
    n += 1;
    const variacion = 0.01 * n;
    cuerpo.actualizadoEn = new Date().toISOString();
    cuerpo.precios["internacional:AAPL"] = [anterior * (1 + variacion), variacion];
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  await page.addInitScript((p) => localStorage.setItem("andes:portafolios", JSON.stringify(p)), {
    lista: [
      {
        id: 1,
        nombre: "Mi portafolio",
        inversiones: [
          { clave: "chile:FALABELLA", monto: 500000 },
          { clave: "internacional:AAPL", monto: null, unidad: "acciones", cantidad: 10 },
        ],
      },
    ],
    activo: 1,
  });
  await page.goto("/portafolio");
  const tarjeta = page
    .getByRole("region", { name: "Tus acciones, día a día" })
    .getByRole("article", { name: "Apple" });
  await expect(tarjeta).toBeVisible({ timeout: 90_000 });
  const fila = page.getByRole("list", { name: "Acciones de Mi portafolio" }).getByRole("listitem");
  const valeAntes = await fila.filter({ hasText: "Apple" }).textContent();
  const tarjetaAntes = await tarjeta.textContent();
  // Se pregunta cada 5 s: cambia con la primera respuesta y vuelve a cambiar con las siguientes.
  const cambia = async (tarjetaPrevia: string | null, valePrevio: string | null) =>
    expect(async () => {
      expect(await tarjeta.textContent()).not.toBe(tarjetaPrevia);
      expect(await fila.filter({ hasText: "Apple" }).textContent()).not.toBe(valePrevio);
    }).toPass({ timeout: 15_000 });
  await cambia(tarjetaAntes, valeAntes);
  const consultas = n;
  await cambia(await tarjeta.textContent(), await fila.filter({ hasText: "Apple" }).textContent());
  expect(n).toBeGreaterThan(consultas);
});

test("un gráfico diario por acción, con velas o barras y periodo", async ({ page }) => {
  await page.addInitScript(
    (p) => localStorage.setItem("andes:portafolios", JSON.stringify(p)),
    DOS_ACCIONES,
  );
  await page.goto("/portafolio");
  const seccion = page.getByRole("region", { name: "Tus acciones, día a día" });
  const tarjetas = seccion.getByRole("article");
  await expect(tarjetas).toHaveCount(2, { timeout: 90_000 });
  await expect(tarjetas.first()).toContainText("Falabella");
  await expect(tarjetas.nth(1)).toContainText("US$");

  const tipo = seccion.getByRole("group", { name: "Tipo de gráfico" });
  await tipo.getByRole("button", { name: "Barras" }).click();
  await expect(tipo.getByRole("button", { name: "Barras" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(seccion.getByRole("application").first()).toHaveAccessibleName(/^Barras diarias/);

  const periodo = seccion.getByRole("group", { name: "Periodo" });
  await periodo.getByRole("button", { name: "1M" }).click();
  await expect(tarjetas.first()).toContainText("en 1M");

  // Con el teclado se recorre día a día; la leyenda dice la fecha y el cierre.
  const grafico = seccion.getByRole("application").first();
  const leyenda = tarjetas.first().locator("[aria-live]");
  const antes = await leyenda.textContent();
  await grafico.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(leyenda).not.toHaveText(antes!);
  await expect(leyenda).toContainText("$");

  // Sin desplazamiento lateral de la página.
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(ancho).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("cada acción y las dos mezclas se abren a pantalla completa", async ({ page }) => {
  await page.addInitScript(
    (p) => localStorage.setItem("andes:portafolios", JSON.stringify(p)),
    DOS_ACCIONES,
  );
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto("/portafolio");
  const seccion = page.getByRole("region", { name: "Tus acciones, día a día" });
  await expect(seccion.getByRole("article")).toHaveCount(2, { timeout: 90_000 });

  await seccion.getByRole("button", { name: "Ver Falabella en pantalla completa" }).click();
  const grande = page.getByRole("dialog", { name: "Tus acciones en grande" });
  await expect(grande).toBeVisible();
  await expect(grande.getByRole("application")).toHaveAccessibleName(/Falabella, en grande/);
  await expect(grande.getByText("Máximo", { exact: true })).toBeVisible();
  // Se pasa a la otra acción del portafolio sin cerrar.
  await grande
    .getByRole("group", { name: "Acción" })
    .getByRole("button", { name: "Apple" })
    .click();
  await expect(grande.getByRole("application")).toHaveAccessibleName(/Apple, en grande/);
  await grande.getByRole("group", { name: "Periodo" }).getByRole("button", { name: "1A" }).click();
  await expect(grande).toContainText("en 1 año");
  await grande.getByRole("application").focus();
  await page.keyboard.press("ArrowLeft");
  await grande.getByRole("button", { name: "Cerrar" }).click();
  await expect(grande).toBeHidden();

  await page.getByRole("button", { name: "Ampliar las dos mezclas" }).click();
  const mezclas = page.getByRole("dialog", { name: "Las dos mezclas, día a día" });
  await expect(mezclas.getByRole("figure")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(mezclas).toBeHidden();
  expect(errores).toEqual([]);
});

test("número de acciones, precio de compra con coma y ganancia desde la compra", async ({
  page,
}) => {
  // Solo la primera vez: al recargar tiene que quedar lo que se escribió.
  await page.addInitScript((p) => {
    if (!localStorage.getItem("andes:portafolios")) {
      localStorage.setItem("andes:portafolios", JSON.stringify(p));
    }
  }, DOS_ACCIONES);
  await page.goto("/portafolio");
  const lista = page.getByRole("list", { name: "Acciones de Mi portafolio" });
  const apple = lista.getByRole("listitem").filter({ hasText: "AAPL" });

  // En acciones, con decimales y coma.
  await apple
    .getByRole("group", { name: "Cómo anotas cuánto tienes en Apple" })
    .getByRole("button", { name: "Acciones" })
    .click();
  const cantidad = apple.getByLabel("Cuántas acciones tienes de Apple");
  await cantidad.pressSequentially("10,5");
  await expect(cantidad).toHaveValue("10,5");
  await expect(apple.getByText(/^Vale \$/)).toBeVisible();

  // Precio de compra en dólares con coma decimal: aparece la ganancia o pérdida desde la compra.
  const precio = apple.getByLabel("Precio al que compraste Apple, en dólares por acción");
  await precio.pressSequentially("150,25");
  await precio.blur();
  await expect(precio).toHaveValue("150,25");
  await expect(apple).toContainText("desde tu compra");
  await expect(page.getByText(/desde tu compra \(en 1 de 2/)).toBeVisible();

  // Con precio de compra, el monto en pesos es lo invertido.
  const falabella = lista.getByRole("listitem").filter({ hasText: "FALABELLA" });
  await falabella
    .getByLabel("Precio al que compraste Falabella, en pesos por acción")
    .pressSequentially("1.000");
  await expect(falabella.getByLabel("Cuánto invertiste en Falabella, en pesos")).toHaveValue(
    "1.000.000",
  );

  await page.reload();
  await expect(apple.getByLabel("Cuántas acciones tienes de Apple")).toHaveValue("10,5");
  await expect(
    apple.getByLabel("Precio al que compraste Apple, en dólares por acción"),
  ).toHaveValue("150,25");
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(ancho).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("un fondo mutuo se busca, se agrega y entra al cálculo como una acción más", async ({
  page,
}) => {
  await page.addInitScript((p) => {
    if (!localStorage.getItem("andes:portafolios")) {
      localStorage.setItem("andes:portafolios", JSON.stringify(p));
    }
  }, DOS_ACCIONES);
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(`${r.url()} ${r.postData() ?? ""}`));
  await page.goto("/portafolio");

  const buscador = page.getByLabel("Buscar una acción, un ETF o un fondo mutuo para agregarlo");
  await buscador.fill("it now ipsa");
  await page
    .getByRole("button", { name: "ETF It Now MSCI IPSA: agregar a tu portafolio" })
    .click({ timeout: 60_000 });
  await buscador.fill("");

  const lista = page.getByRole("list", { name: "Acciones de Mi portafolio" });
  const fila = lista.getByRole("listitem").filter({ hasText: "Fondo mutuo" });
  await expect(fila).toContainText("ETF It Now MSCI IPSA");
  await fila
    .getByRole("group", { name: "Cómo anotas cuánto tienes en ETF It Now MSCI IPSA" })
    .getByRole("button", { name: "Cuotas" })
    .click();
  await fila.getByLabel("Cuántas cuotas tienes de ETF It Now MSCI IPSA").pressSequentially("100,5");
  await expect(fila.getByText(/^Vale \$/)).toBeVisible();

  // Entra al antes y después con las dos acciones.
  const comparacion = page.getByRole("region", { name: "Tu portafolio y optimizado" });
  await expect(
    comparacion.getByRole("list", { name: "Cuánto de cada acción" }).getByRole("listitem"),
  ).toHaveCount(3, { timeout: 60_000 });

  // Su gráfico diario dice qué tiene adentro y enlaza a la ficha en Andes.
  const tarjeta = page
    .getByRole("region", { name: "Tus acciones, día a día" })
    .getByRole("article", { name: "ETF It Now MSCI IPSA" });
  await expect(tarjeta).toContainText("Lo que tiene adentro", { timeout: 90_000 });
  await expect(tarjeta.getByRole("link", { name: /Andes Screener/ })).toHaveAttribute(
    "href",
    /\/fondos\/9019$/,
  );

  // Los fondos llegan todos juntos: el servidor no sabe cuál eligió.
  expect(pedidos.some((p) => p.includes("/api/fondos"))).toBe(true);
  expect(pedidos.filter((p) => /9019|it%20now|it now/i.test(p))).toEqual([]);

  // Desde Andes: ?agregar=fondo:RUN.
  await page.goto("/portafolio?agregar=fondo:8289");
  await expect(page).toHaveURL(/\/portafolio$/, { timeout: 60_000 });
  await expect(lista.getByRole("listitem").filter({ hasText: "Acciones Chile" })).toBeVisible();
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(ancho).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("un ETF se busca por su nombre o por ser ETF, y se agrega con lo que sigue", async ({
  page,
}) => {
  await page.goto("/portafolio");
  const buscador = page.getByLabel("Buscar una acción, un ETF o un fondo mutuo para agregarlo");
  await buscador.fill("nvidia 2x");
  const resultados = page.getByRole("list", { name: "Resultados" });
  await expect(resultados).toContainText("NVDL · ETF apalancado");
  await page.getByRole("button", { name: "NVDL: agregar a tu portafolio" }).click();
  await buscador.fill("");
  // Con el atajo "ETFs" aparecen los ETFs, empezando por los de índices.
  await page.getByRole("search").getByRole("button", { name: "ETFs", exact: true }).click();
  await expect(resultados).toContainText("ETF índice");

  const lista = page.getByRole("list", { name: "Acciones de Mi portafolio" });
  await expect(lista).toContainText(/Nvidia 2x Long/);
  await expect(lista).toContainText(/alejarse del doble/);
  await page.goto("/portafolio?agregar=internacional:SPY");
  await expect(lista).toContainText("S&P 500");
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
