import { describe, expect, it } from "vitest";
import {
  barrasCierreACierre,
  empaquetarVelas,
  inicioPeriodo,
  normalizarPesos,
  redondearPrecio,
  restarMeses,
  resumirVelas,
  velasDeAccion,
  velasPortafolio,
  type PaqueteVelas,
  type SerieVelas,
  type VelaFuente,
} from "@/lib/calculos/velas";

const vela = (
  fecha: string,
  cierre: number | null,
  apertura: number | null = cierre,
  extra: Partial<VelaFuente> = {},
): VelaFuente => ({
  fecha,
  apertura,
  maximo: apertura === null ? null : Math.max(apertura, cierre ?? 0),
  minimo: apertura === null ? null : Math.min(apertura, cierre ?? Infinity),
  cierre,
  volumen: 1000,
  aproximada: false,
  ...extra,
});

/** Serie alineada a mano: `null` = ese día su bolsa no abrió. */
const serie = (
  moneda: "CLP" | "USD",
  cierre: (number | null)[],
  apertura: (number | null)[] = cierre,
): SerieVelas => ({
  moneda,
  apertura,
  maximo: cierre.map(() => null),
  minimo: cierre.map(() => null),
  cierre,
  volumen: cierre.map(() => null),
  escalaVolumen: 1,
  aproximadas: [],
});

const FECHAS = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"];

describe("paquete de velas", () => {
  it("alinea las fechas de todas las acciones y deja en null los días que una no transó", () => {
    const p = empaquetarVelas(
      [
        {
          clave: "chile:A",
          moneda: "CLP",
          velas: [vela("2026-11-03", 120.123), vela("2026-11-02", 54321.6)],
        },
        {
          clave: "internacional:B",
          moneda: "USD",
          velas: [vela("2026-11-04", 151.6576), vela("2026-11-02", null)],
        },
      ],
      [vela("2026-11-02", 1029.604), vela("2026-11-04", 1031)],
    );
    expect(p.fechas).toEqual(["2026-11-02", "2026-11-03", "2026-11-04"]);
    expect(p.hasta).toBe("2026-11-04");
    expect(p.acciones["chile:A"]!.cierre).toEqual([54322, 120.12, null]);
    // Una vela sin cierre no es un día con datos.
    expect(p.acciones["internacional:B"]!.cierre).toEqual([null, null, 151.66]);
    expect(p.dolar).toEqual([1029.6, null, 1031]);
  });

  it("respeta las velas sin apertura, máximo ni mínimo: no las rellena", () => {
    const p = empaquetarVelas(
      [
        {
          clave: "chile:A",
          moneda: "CLP",
          velas: [vela("2026-11-02", 100), vela("2026-11-03", 101, null, { aproximada: true })],
        },
      ],
      [],
    );
    const velas = velasDeAccion(p, "chile:A");
    expect(velas[1]).toMatchObject({ apertura: null, maximo: null, minimo: null, cierre: 101 });
    expect(velas[1]!.aproximada).toBe(true);
    expect(velas[0]!.aproximada).toBe(false);
  });

  it("guarda el volumen con cuatro cifras y lo devuelve en acciones", () => {
    const p = empaquetarVelas(
      [
        {
          clave: "internacional:B",
          moneda: "USD",
          velas: [
            vela("2026-11-02", 10, 10, { volumen: 185_759_600 }),
            vela("2026-11-03", 10, 10, { volumen: 2_345 }),
          ],
        },
      ],
      [],
    );
    expect(p.acciones["internacional:B"]!.volumen).toEqual([1858, 0]);
    expect(velasDeAccion(p, "internacional:B").map((v) => v.volumen)).toEqual([185_800_000, 0]);
  });

  it("redondea sin cambiar la cifra de forma visible", () => {
    expect(redondearPrecio(37268.713)).toBe(37269);
    expect(redondearPrecio(151.6576)).toBe(151.66);
    expect(redondearPrecio(0.123456)).toBe(0.1235);
  });

  it("una acción muestra solo los días que transó", () => {
    const p: PaqueteVelas = {
      hasta: FECHAS[3]!,
      fechas: FECHAS,
      dolar: [null, null, null, null],
      acciones: { "chile:A": serie("CLP", [100, null, 102, 103]) },
    };
    expect(velasDeAccion(p, "chile:A").map((v) => v.fecha)).toEqual([
      "2026-11-02",
      "2026-11-04",
      "2026-11-05",
    ]);
    expect(velasDeAccion(p, "chile:A", 2).map((v) => v.cierre)).toEqual([102, 103]);
    expect(velasDeAccion(p, "chile:NOEXISTE")).toEqual([]);
  });
});

describe("periodos", () => {
  it("resta meses sin pasarse del fin de mes", () => {
    expect(restarMeses("2026-03-31", 1)).toBe("2026-02-28");
    expect(restarMeses("2026-01-15", 1)).toBe("2025-12-15");
    expect(restarMeses("2026-12-07", 12)).toBe("2025-12-07");
  });

  it("el periodo parte el día siguiente a la misma fecha del mes anterior", () => {
    const fechas = ["2026-10-30", "2026-11-06", "2026-11-09", "2026-12-07"];
    expect(inicioPeriodo(fechas, "1M")).toBe(2);
    expect(inicioPeriodo(fechas, "1A")).toBe(0);
    expect(inicioPeriodo([], "3M")).toBe(0);
  });
});

describe("portafolio en velas", () => {
  // Chile (A, en pesos) y EE.UU. (B, en dólares). El 3 no abre Nueva York y el 4 no abre Santiago.
  const paquete: PaqueteVelas = {
    hasta: FECHAS[3]!,
    fechas: FECHAS,
    dolar: [1000, null, 1010, 1000],
    acciones: {
      "chile:A": serie("CLP", [100, 110, null, 120], [95, 105, null, null]),
      "internacional:B": serie("USD", [10, null, 11, 12], [9.5, null, 10.5, 11]),
    },
  };
  const mitades = [
    { clave: "chile:A", peso: 0.5 },
    { clave: "internacional:B", peso: 0.5 },
  ];

  it("lleva el último cierre los feriados de cada bolsa y pasa a pesos con el dólar del día", () => {
    const r = velasPortafolio(paquete, mitades, 0, 1000)!;
    // Compra al cierre del primer día: 5 acciones de A y 0,05 de B.
    expect(r.velas.map((v) => v.cierre)).toEqual([
      1000,
      5 * 110 + 0.05 * 10 * 1000, // Nueva York cerrado: B vale su último cierre y el dólar anterior.
      5 * 110 + 0.05 * 11 * 1010, // Santiago cerrado: A vale su último cierre.
      5 * 120 + 0.05 * 12 * 1000,
    ]);
    expect(r.velas.map((v) => v.fecha)).toEqual(FECHAS);
  });

  it("la apertura sale de las aperturas y queda vacía si a una acción le falta", () => {
    const r = velasPortafolio(paquete, mitades, 0, 1000)!;
    const aperturas = r.velas.map((v) => v.apertura);
    expect(aperturas[0]).toBeCloseTo(5 * 95 + 0.05 * 9.5 * 1000);
    expect(aperturas[1]).toBeCloseTo(5 * 105 + 0.05 * 10 * 1000);
    expect(aperturas[2]).toBeCloseTo(5 * 110 + 0.05 * 10.5 * 1010);
    // A no tiene apertura el día 5: no se inventa.
    expect(aperturas[3]).toBeNull();
    // Máximo y mínimo de un portafolio no se pueden saber con velas diarias.
    expect(r.velas.every((v) => v.maximo === null && v.minimo === null)).toBe(true);
  });

  it("una acción en dólares sube en pesos si sube el dólar", () => {
    const p: PaqueteVelas = {
      hasta: FECHAS[1]!,
      fechas: FECHAS.slice(0, 2),
      dolar: [900, 990],
      acciones: { "internacional:B": serie("USD", [50, 50]) },
    };
    const r = velasPortafolio(p, [{ clave: "internacional:B", peso: 1 }], 0, 1)!;
    expect(r.velas[1]!.cierre).toBeCloseTo(1.1);
  });

  it("no parte hasta conocer el dólar si hay acciones de EE.UU.", () => {
    const p: PaqueteVelas = { ...paquete, dolar: [null, null, 1010, 1000] };
    const r = velasPortafolio(p, mitades, 0, 1000)!;
    expect(r.velas[0]!.fecha).toBe("2026-11-04");
    expect(r.velas[0]!.cierre).toBeCloseTo(1000);
  });

  it("los pesos se normalizan para sumar 1", () => {
    expect(normalizarPesos([2, 1, 1])).toEqual([0.5, 0.25, 0.25]);
    expect(normalizarPesos([1, -1, Number.NaN])).toEqual([1, 0, 0]);
    expect(normalizarPesos([0, 0])).toEqual([0.5, 0.5]);
    const r = velasPortafolio(
      paquete,
      [
        { clave: "chile:A", peso: 3 },
        { clave: "internacional:B", peso: 1 },
      ],
      0,
      1000,
    )!;
    expect(r.pesos.reduce((s, p) => s + p, 0)).toBeCloseTo(1);
    expect(r.pesos).toEqual([0.75, 0.25]);
    // Siempre parte del valor inicial, sea cual sea la escala de los pesos.
    expect(r.velas[0]!.cierre).toBeCloseTo(1000);
    expect(r.velas[3]!.cierre).toBeCloseTo(7.5 * 120 + 0.025 * 12 * 1000);
  });

  it("parte en `desde` con el último precio conocido de cada acción", () => {
    const r = velasPortafolio(paquete, mitades, 2, 1000)!;
    expect(r.velas.map((v) => v.fecha)).toEqual(["2026-11-04", "2026-11-05"]);
    expect(r.velas[0]!.cierre).toBeCloseTo(1000);
    // A pasó de 110 a 120 y B de 11×1010 a 12×1000 pesos.
    expect(r.velas[1]!.cierre).toBeCloseTo(500 * (120 / 110) + 500 * ((12 * 1000) / (11 * 1010)));
  });

  it("deja fuera lo que no tiene velas y lo dice", () => {
    const r = velasPortafolio(paquete, [...mitades, { clave: "chile:NUEVA", peso: 1 }], 0, 1)!;
    expect(r.claves).toEqual(["chile:A", "internacional:B"]);
    expect(r.fuera).toEqual(["chile:NUEVA"]);
    expect(velasPortafolio(paquete, [{ clave: "chile:NUEVA", peso: 1 }])).toBeNull();
  });

  it("las barras del portafolio van de cierre a cierre", () => {
    const r = velasPortafolio(paquete, mitades, 0, 1000)!;
    const barras = barrasCierreACierre(r.velas);
    expect(barras[0]!.apertura).toBeNull();
    expect(barras.slice(1).map((b) => b.apertura)).toEqual(
      r.velas.slice(0, -1).map((v) => v.cierre),
    );
    expect(barras.map((b) => b.cierre)).toEqual(r.velas.map((v) => v.cierre));
    expect(barras.every((b) => b.maximo === null && b.minimo === null)).toBe(true);
  });

  it("resume el cambio y la peor caída del periodo", () => {
    const r = resumirVelas([
      { ...vela("2026-11-02", 100), cierre: 100 },
      { ...vela("2026-11-03", 120), cierre: 120 },
      { ...vela("2026-11-04", 90), cierre: 90 },
      { ...vela("2026-11-05", 110), cierre: 110 },
    ])!;
    expect(r.cambio).toBeCloseTo(0.1);
    expect(r.peorCaida).toBeCloseTo(-0.25);
    expect(resumirVelas([])).toBeNull();
  });
});
