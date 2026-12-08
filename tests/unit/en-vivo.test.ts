import { describe, expect, it } from "vitest";
import {
  cierreAnterior,
  instantanea,
  MAXIMO_FOTOS,
  seMueve,
  serieEnVivo,
  sumarFoto,
  velasConHoy,
  type Cotizaciones,
  type Instantanea,
} from "@/lib/calculos/en-vivo";
import { calcularRecorrido } from "@/lib/calculos/recorrido";
import { pausaSegundos } from "@/components/inversiones/useEnVivo";
import type { PaqueteVelas, SerieVelas } from "@/lib/calculos/velas";

const cotizaciones = (
  precios: Cotizaciones["precios"],
  dolar: Cotizaciones["dolar"] = { valor: 1000, variacion: 0 },
  actualizadoEn = "2026-12-07T15:00:00.000Z",
): Cotizaciones => ({ actualizadoEn, retrasoMinutos: 20, dolar, precios });

describe("panel en vivo", () => {
  const claves = ["chile:A", "internacional:B"];

  it("deshace la variación del día para tener el cierre anterior, también del dólar", () => {
    const c = cotizaciones(
      { "chile:A": [110, 0.1], "internacional:B": [50, 0] },
      { valor: 1050, variacion: 0.05 },
    );
    const cierre = cierreAnterior(c, claves)!;
    expect(cierre.t).toBeNull();
    expect(cierre.precios["chile:A"]).toBeCloseTo(100);
    expect(cierre.dolar).toBeCloseTo(1000);
  });

  it("sin el precio de alguna acción o sin dólar no arma nada (no se inventa)", () => {
    expect(instantanea(cotizaciones({ "chile:A": [110, 0.1] }), claves)).toBeNull();
    expect(
      instantanea(
        cotizaciones(
          { "chile:A": [110, 0.1], "internacional:B": [50, 0] },
          { valor: null, variacion: null },
        ),
        claves,
      ),
    ).toBeNull();
    expect(instantanea(cotizaciones({ "chile:A": [110, 0.1] }), ["chile:A"])).not.toBeNull();
  });

  it("los dos parten del mismo monto al cierre y se mueven con sus pesos", () => {
    const c = cotizaciones(
      { "chile:A": [110, 0.1], "internacional:B": [1, 0] },
      { valor: 100, variacion: 0 },
    );
    const referencia = instantanea(c, claves)!;
    const serie = serieEnVivo({
      claves,
      actual: [0.5, 0.5],
      optimizado: [0, 1],
      total: 2200,
      referencia,
      cierre: cierreAnterior(c, claves)!,
      fotos: [referencia],
    });
    // Hoy: 1.100 en A (10 acciones a 110) y 1.100 en B (11 a 100 pesos). Al cierre, A valía 1.000.
    expect(serie[0]!.actual).toBeCloseTo(2100);
    expect(serie[0]!.optimizado).toBeCloseTo(2100);
    expect(serie[1]!.actual).toBeCloseTo(2200);
    // El optimizado tenía todo en B, que no se movió.
    expect(serie[1]!.optimizado).toBeCloseTo(2100);
  });

  it("solo suma fotos con un precio más nuevo, y olvida las de otro día", () => {
    const foto = (t: string): Instantanea => ({ t, precios: { "chile:A": 1 }, dolar: null });
    const ayer = foto("2026-12-04T19:00:00.000Z");
    const hoy1 = foto("2026-12-07T13:00:00.000Z");
    const hoy2 = foto("2026-12-07T13:03:00.000Z");
    expect(sumarFoto([ayer], hoy1)).toEqual([hoy1]);
    expect(sumarFoto([hoy1], hoy1)).toEqual([hoy1]);
    expect(sumarFoto([hoy1], hoy2)).toEqual([hoy1, hoy2]);
    const muchas = Array.from({ length: MAXIMO_FOTOS }, (_, k) =>
      foto(new Date(Date.parse("2026-12-07T12:00:00Z") + k * 1000).toISOString()),
    );
    expect(sumarFoto(muchas, hoy2)).toHaveLength(MAXIMO_FOTOS);
  });

  it("dice que la bolsa no se mueve si el último precio tiene más de 45 minutos", () => {
    const ahora = Date.parse("2026-12-07T15:00:00Z");
    expect(seMueve("2026-12-07T14:40:00Z", ahora)).toBe(true);
    expect(seMueve("2026-12-07T14:00:00Z", ahora)).toBe(false);
    expect(seMueve(null, ahora)).toBe(false);
  });

  it("pregunta cada segundo con la bolsa en movimiento y cada 30 s sin movimiento", () => {
    const ahora = Date.parse("2026-12-07T15:00:00Z");
    expect(pausaSegundos(null, ahora)).toBe(1);
    expect(pausaSegundos(cotizaciones({}, undefined, "2026-12-07T14:50:00Z"), ahora)).toBe(1);
    expect(pausaSegundos(cotizaciones({}, undefined, "2026-12-07T13:00:00Z"), ahora)).toBe(30);
  });
});

describe("vela de hoy con los precios de ahora", () => {
  const serie = (
    cierre: (number | null)[],
    extremos: (number | null)[] = cierre.map(() => null),
  ): SerieVelas => ({
    moneda: "CLP",
    apertura: cierre,
    maximo: extremos,
    minimo: extremos,
    cierre,
    volumen: cierre.map(() => null),
    escalaVolumen: 1,
    aproximadas: [],
  });
  const paquete: PaqueteVelas = {
    hasta: "2026-12-07",
    fechas: ["2026-12-04", "2026-12-07"],
    dolar: [900, 910],
    acciones: {
      "chile:A": serie([100, 110]),
      "chile:B": serie([50, 40]),
      "fondo:1": serie([10, 11]),
    },
  };
  // 15:00 UTC = mediodía en Chile del 8.
  const hoy = (precios: Cotizaciones["precios"]) =>
    cotizaciones(precios, { valor: 920, variacion: 0.01 }, "2026-12-08T15:00:00.000Z");

  it("agrega el día de hoy solo con el cierre, y el dólar de ahora", () => {
    const p = velasConHoy(paquete, hoy({ "chile:A": [121, 0.1], "chile:B": [40, 0] }));
    expect(p.fechas).toEqual(["2026-12-04", "2026-12-07", "2026-12-08"]);
    expect(p.hasta).toBe("2026-12-08");
    expect(p.dolar).toEqual([900, 910, 920]);
    expect(p.acciones["chile:A"]!.cierre).toEqual([100, 110, 121]);
    expect(p.acciones["chile:A"]!.apertura).toEqual([100, 110, null]);
    // El fondo no tiene precio en vivo: hoy queda sin dato y vale su último cierre.
    expect(p.acciones["fondo:1"]!.cierre).toEqual([10, 11, null]);
  });

  it("no anota como de hoy un precio de la jornada anterior", () => {
    // B a 45 con +12,5% viene de un cierre de 40: calza con el paquete. A a 130 con 0% viene de
    // un cierre de 130, pero el último del paquete es 110: ese precio no es de hoy y no entra.
    const p = velasConHoy(paquete, hoy({ "chile:A": [130, 0], "chile:B": [45, 0.125] }));
    expect(p.acciones["chile:A"]!.cierre.at(-1)).toBeNull();
    expect(p.acciones["chile:B"]!.cierre.at(-1)).toBe(45);
  });

  it("si el paquete ya trae hoy, pisa el cierre y estira el máximo o el mínimo", () => {
    const conHoy: PaqueteVelas = {
      ...paquete,
      hasta: "2026-12-08",
      fechas: [...paquete.fechas, "2026-12-08"],
      dolar: [...paquete.dolar, null],
      acciones: { "chile:A": serie([100, 110, 112], [null, null, 113]) },
    };
    const p = velasConHoy(conHoy, hoy({ "chile:A": [115.5, 0.05] }));
    expect(p.fechas).toHaveLength(3);
    expect(p.acciones["chile:A"]!.cierre.at(-1)).toBe(115.5);
    expect(p.acciones["chile:A"]!.maximo.at(-1)).toBe(115.5);
    expect(p.acciones["chile:A"]!.minimo.at(-1)).toBe(113);
  });

  it("sin precios nuevos o con precios de un día pasado devuelve el mismo paquete", () => {
    expect(velasConHoy(paquete, null)).toBe(paquete);
    expect(velasConHoy(paquete, hoy({}))).toBe(paquete);
    const viejo = cotizaciones({ "chile:A": [110, 0.1] }, undefined, "2026-12-03T15:00:00.000Z");
    expect(velasConHoy(paquete, viejo)).toBe(paquete);
  });
});

const serieVelas = (cierre: (number | null)[]): SerieVelas => ({
  moneda: "CLP",
  apertura: cierre,
  maximo: cierre.map(() => null),
  minimo: cierre.map(() => null),
  cierre,
  volumen: cierre.map(() => null),
  escalaVolumen: 1,
  aproximadas: [],
});

describe("recorrido del ejemplo", () => {
  const paquete: PaqueteVelas = {
    hasta: "2026-12-04",
    fechas: ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"],
    dolar: [900, 900, 900, 900],
    acciones: {
      "chile:A": serieVelas([100, 100, 110, 120]),
      "chile:B": serieVelas([50, 50, 50, 40]),
    },
  };

  it("compra el primer día después del corte y sigue las dos mezclas día a día", () => {
    const r = calcularRecorrido(
      paquete,
      ["chile:A", "chile:B"],
      { iguales: [0.5, 0.5], optimizado: [1, 0] },
      "2026-12-01",
      1000,
    )!;
    expect(r.desde).toBe("2026-12-02");
    expect(r.fechas).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(r.optimizado).toEqual([1000, 1100, 1200]);
    // 5 acciones de A y 10 de B: 600 + 400.
    expect(r.iguales.at(-1)).toBe(1000);
    expect(r.cambio.optimizado).toBeCloseTo(0.2);
    expect(r.peorCaida.iguales).toBeLessThan(0);
  });

  it("si falta una acción no compara a medias", () => {
    expect(
      calcularRecorrido(
        paquete,
        ["chile:A", "chile:Z"],
        { iguales: [0.5, 0.5], optimizado: [1, 0] },
        "2026-12-01",
      ),
    ).toBeNull();
  });
});
