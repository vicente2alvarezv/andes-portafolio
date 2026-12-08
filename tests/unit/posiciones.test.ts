import { describe, expect, it } from "vitest";
import { gananciaDesdeCompra, sumarGanancias, valorHoy } from "@/lib/calculos/posiciones";

const chile = (precio: number | null) => ({ precio, enDolares: false });
const eeuu = (precio: number | null) => ({ precio, enDolares: true });

describe("valor de hoy", () => {
  it("sin precio de compra, el monto es lo que tiene hoy", () => {
    expect(valorHoy({ monto: 1_000_000 }, chile(500), null)).toBe(1_000_000);
    expect(valorHoy({ monto: null }, chile(500), null)).toBeNull();
  });

  it("con precio de compra, el monto es lo invertido y sigue al precio", () => {
    // Compró a 400 y hoy está a 500: +25%.
    expect(valorHoy({ monto: 1_000_000, precioCompra: 400 }, chile(500), null)).toBe(1_250_000);
  });

  it("en acciones, multiplica por el precio de hoy y el dólar si es de EE.UU.", () => {
    const enAcciones = { monto: null, unidad: "acciones" as const, cantidad: 2.5 };
    expect(valorHoy(enAcciones, chile(1000), null)).toBe(2500);
    expect(valorHoy(enAcciones, eeuu(100), 1000)).toBe(250_000);
    // Sin dólar o sin precio no se inventa.
    expect(valorHoy(enAcciones, eeuu(100), null)).toBeNull();
    expect(valorHoy(enAcciones, chile(null), null)).toBeNull();
    expect(valorHoy({ ...enAcciones, cantidad: null }, chile(1000), null)).toBeNull();
  });
});

describe("ganancia desde la compra", () => {
  it("compara con el precio de compra, no con el de hace un año", () => {
    const g = gananciaDesdeCompra(
      { monto: null, unidad: "acciones", cantidad: 10, precioCompra: 900 },
      chile(1000),
      null,
    )!;
    expect(g.costo).toBeCloseTo(9000);
    expect(g.valor).toBe(10_000);
    expect(g.ganancia).toBeCloseTo(1000);
    expect(g.variacion).toBeCloseTo(1 / 9);
  });

  it("en pesos invertidos, la ganancia es sobre lo invertido", () => {
    const g = gananciaDesdeCompra({ monto: 1_000_000, precioCompra: 125 }, eeuu(100), 1000)!;
    expect(g.costo).toBeCloseTo(1_000_000);
    expect(g.ganancia).toBeCloseTo(-200_000);
  });

  it("sin precio de compra no hay ganancia que mostrar", () => {
    expect(gananciaDesdeCompra({ monto: 1000 }, chile(1), null)).toBeNull();
    expect(gananciaDesdeCompra({ monto: 1000, precioCompra: 2 }, chile(null), null)).toBeNull();
  });

  it("suma solo las que tienen precio de compra", () => {
    const total = sumarGanancias([
      { costo: 100, valor: 150, ganancia: 50, variacion: 0.5 },
      null,
      { costo: 300, valor: 250, ganancia: -50, variacion: -1 / 6 },
    ])!;
    expect(total).toMatchObject({ costo: 400, valor: 400, ganancia: 0, cuantas: 2 });
    expect(total.variacion).toBeCloseTo(0);
    expect(sumarGanancias([null])).toBeNull();
  });
});
