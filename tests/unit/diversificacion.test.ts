import { describe, expect, it } from "vitest";
import { curvaDiversificacion, ultimasCompletas } from "@/lib/calculos/diversificacion";

/** Serie determinística con forma de ruido, para no depender del azar. */
const ruido = (semilla: number, largo: number) =>
  Array.from({ length: largo }, (_, k) => Math.sin(semilla * 12.9898 + k * 78.233) * 0.03);

describe("curva de diversificación", () => {
  const mercado = ruido(1, 104);
  // Cada acción = mercado + algo propio: comparten el mercado y nada más.
  const series = Array.from({ length: 12 }, (_, i) =>
    mercado.map((m, k) => m + ruido(i + 2, 104)[k]!),
  );

  it("baja al sumar acciones y nunca cruza el piso", () => {
    const curva = curvaDiversificacion(series, mercado, 10)!;
    expect(curva.riesgos).toHaveLength(10);
    for (let k = 1; k < curva.riesgos.length; k++) {
      expect(curva.riesgos[k]!).toBeLessThan(curva.riesgos[k - 1]!);
      expect(curva.riesgos[k]!).toBeGreaterThan(curva.piso);
    }
  });

  it("con una acción es el riesgo promedio de una sola", () => {
    const curva = curvaDiversificacion(series.slice(0, 2), mercado, 5)!;
    expect(curva.riesgos).toHaveLength(2);
    expect(curva.acciones).toBe(2);
    expect(curva.semanas).toBe(104);
  });

  it("sin historia suficiente o con una sola acción no hay curva", () => {
    expect(curvaDiversificacion(series.slice(0, 1), mercado, 5)).toBeNull();
    expect(
      curvaDiversificacion(
        series.map((s) => s.slice(0, 20)),
        mercado.slice(0, 20),
        5,
      ),
    ).toBeNull();
  });
});

describe("últimas semanas completas", () => {
  it("deja fuera las acciones con alguna semana vacía", () => {
    const r = ultimasCompletas(
      [
        [0.1, 0.2, 0.3],
        [0.1, null, 0.3],
        [null, 0.2, 0.1],
      ],
      [0, 0.1, 0.2],
      2,
    )!;
    expect(r.series).toEqual([
      [0.2, 0.3],
      [0.2, 0.1],
    ]);
    expect(r.indice).toEqual([0.1, 0.2]);
  });

  it("sin índice completo no hay comparación", () => {
    expect(ultimasCompletas([[0.1, 0.2]], [null, 0.1], 2)).toBeNull();
  });
});
