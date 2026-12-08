import { describe, expect, it } from "vitest";
import type { Portada } from "@/lib/ejemplo";
import { datosPelicula } from "@/lib/pelicula";

const curva = { riesgos: [0.3, 0.2, 0.16], piso: 0.12, indice: 0.14, acciones: 25, semanas: 104 };
const medidas = (variacion: number, propio: number) => ({
  variacion,
  propio,
  peorSemana: -0.05,
  peorCaida: -0.1,
});

describe("datosPelicula", () => {
  it("usa la curva chilena: el azul es el piso sobre el riesgo, en varianza", () => {
    const d = datosPelicula({ hasta: "2026-12-04", curvas: { chile: curva }, ejemplo: null })!;
    expect(d.pasos.map((p) => p.riesgo)).toEqual([0.3, 0.2, 0.16]);
    expect(d.pasos[0]!.bolsa).toBeCloseTo(0.16, 6);
    expect(d.pasos[2]!.bolsa).toBeCloseTo(0.5625, 6);
    expect(d.seis).toBeNull();
    expect(d.acciones).toBe(25);
  });

  it("del ejemplo saca la parte de la bolsa con el riesgo propio", () => {
    const portada: Portada = {
      hasta: "2026-12-04",
      curvas: { chile: curva },
      ejemplo: {
        hasta: "2026-12-04",
        desde: "2024-01-26",
        empresas: [
          { clave: "chile:A", nombre: "A", mercado: "chile", iguales: 0.5, optimizado: 0.6 },
          {
            clave: "internacional:B",
            nombre: "B",
            mercado: "internacional",
            iguales: 0.5,
            optimizado: 0.4,
          },
        ],
        medidas: { iguales: medidas(0.2, 0.1), optimizado: medidas(0.18, 0.08) },
        prueba: null,
        eleccion: null,
      },
    };
    const d = datosPelicula(portada)!;
    expect(d.seis!.nombres).toEqual(["A", "B"]);
    expect(d.seis!.iguales.bolsa).toBeCloseTo(0.75, 6);
    expect(d.seis!.cumbre.riesgo).toBe(0.18);
  });

  it("sin curva de Chile no hay video", () => {
    expect(datosPelicula({ hasta: "2026-12-04", curvas: {}, ejemplo: null })).toBeNull();
  });
});
