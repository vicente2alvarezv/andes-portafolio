import { describe, expect, it } from "vitest";
import type { PaqueteFondos } from "@/lib/andes";
import { prepararCartera, type RetornosSemanales } from "@/lib/calculos/analisis-inversiones";
import {
  administradoraCorta,
  fondosParaElegir,
  nombrePropio,
  retornosConFondos,
  velasConFondos,
} from "@/lib/calculos/fondos";
import type { PaqueteVelas } from "@/lib/calculos/velas";
import { leerPortafolios } from "@/lib/inversiones";

const fondo = (
  run: string,
  extra: Partial<PaqueteFondos["fondos"][number]> = {},
): PaqueteFondos["fondos"][number] => ({
  run,
  nombre: "ACCIONES CHILE",
  nombreLargo: "FONDO MUTUO SCOTIA ACCIONES CHILE",
  administradora: "SCOTIA ADMINISTRADORA GENERAL DE FONDOS CHILE S.A.",
  categoria: "Accionario Nacional",
  serie: "A",
  moneda: "CLP",
  retornos: [0.01, null, 0.02],
  valores: [100, null, 101, 103],
  cartera: [
    { clave: "chile:SQM-B", porcentaje: 9.9 },
    { clave: "chile:CHILE", porcentaje: 13.1 },
  ],
  ...extra,
});

const paquete: PaqueteFondos = {
  fuente: { nombre: "AAFM", url: "https://x" },
  hasta: "2026-11-20",
  dias: ["2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"],
  // retornos[k] va de viernes[k] a viernes[k+1].
  viernes: ["2026-10-30", "2026-11-06", "2026-11-13", "2026-11-20"],
  fondos: [fondo("8289"), fondo("9999", { moneda: "USD", retornos: [0.05, 0.05, 0.05] })],
};

describe("fondos para elegir", () => {
  it("nombre legible, administradora corta, último valor cuota y su cambio", () => {
    const [f] = fondosParaElegir(paquete);
    expect(f).toMatchObject({
      clave: "fondo:8289",
      nombreCorto: "Scotia Acciones Chile",
      administradora: "Scotia",
      precio: 103,
      fecha: "2026-11-20",
      moneda: "CLP",
    });
    expect(f!.variacion).toBeCloseTo(103 / 101 - 1);
    // La cartera, de mayor a menor.
    expect(f!.cartera.map((c) => c.clave)).toEqual(["chile:CHILE", "chile:SQM-B"]);
  });

  it("respeta las siglas y acorta las administradoras", () => {
    expect(nombrePropio("ETF IT NOW MSCI IPSA")).toBe("ETF It Now MSCI IPSA");
    expect(administradoraCorta("BTG PACTUAL CHILE S.A. ADMINISTRADORA GENERAL DE FONDOS")).toBe(
      "BTG Pactual",
    );
    expect(
      administradoraCorta("PRINCIPAL ASSET MANAGEMENT ADMINISTRADORA GENERAL DE FONDOS S.A."),
    ).toBe("Principal");
    expect(administradoraCorta("ADMINISTRADORA GENERAL DE FONDOS SURA S.A.")).toBe("SURA");
    expect(administradoraCorta("BANCOESTADO S.A. ADMINISTRADORA GENERAL DE FONDOS")).toBe(
      "BancoEstado",
    );
    expect(administradoraCorta(null)).toBe("");
  });

  it("un portafolio guardado acepta fondos por su RUN y descarta lo demás", () => {
    const crudo = JSON.stringify({
      lista: [
        {
          id: 1,
          nombre: "Mi portafolio",
          inversiones: [
            { clave: "fondo:8118", monto: 1000 },
            { clave: "fondo:abc", monto: 1 },
            { clave: "fondo:", monto: 1 },
          ],
        },
      ],
      activo: 1,
    });
    expect(leerPortafolios(crudo).lista[0]!.inversiones).toEqual([
      { clave: "fondo:8118", monto: 1000 },
    ]);
  });
});

describe("fondos en el cálculo", () => {
  const datos: RetornosSemanales = {
    hasta: "2026-11-20",
    dolar: [0.01, 0.02, 0.03, 0.04, 0.05],
    mercados: { chile: [0, 0, 0, 0, 0], internacional: [0, 0, 0, 0, 0] },
    tasas: { chile: 0.05, internacional: 0.04 },
    acciones: { "chile:A": [0.1, 0.1, 0.1, 0.1, 0.1] },
  };

  it("cada retorno cae en la semana que termina en su viernes", () => {
    const r = retornosConFondos(datos, paquete, ["fondo:8289"]);
    // 5 semanas hasta el 20 nov: la última es la del 20, la anterior la del 13, etc.
    expect(r.acciones["fondo:8289"]).toEqual([null, null, 0.01, null, 0.02]);
    // Solo se suman los fondos del portafolio.
    expect(r.acciones["fondo:9999"]).toBeUndefined();
    expect(r.acciones["chile:A"]).toEqual(datos.acciones["chile:A"]);
  });

  it("un fondo en dólares se pasa a pesos como una acción de EE.UU.", () => {
    const r = retornosConFondos(datos, paquete, ["fondo:9999"]);
    expect(r.enDolares).toEqual(["fondo:9999"]);
    // Con pocos datos, se fuerza la historia mínima repitiendo las semanas.
    const largo: RetornosSemanales = {
      ...r,
      dolar: Array(60).fill(0.01),
      mercados: { chile: Array(60).fill(0), internacional: Array(60).fill(0) },
      acciones: { "fondo:9999": Array(60).fill(0.05) },
    };
    const c = prepararCartera([{ clave: "fondo:9999", monto: null }], largo);
    expect(c.retornos[0]![0]).toBeCloseTo(1.05 * 1.01 - 1);
  });

  it("un fondo no entra a la línea del mercado de ninguna bolsa", async () => {
    const { calcularCapm } = await import("@/lib/calculos/analisis-inversiones");
    const largo: RetornosSemanales = {
      ...datos,
      dolar: Array(60).fill(0.01),
      mercados: { chile: Array(60).fill(0.01), internacional: Array(60).fill(0.01) },
      acciones: { "fondo:8289": Array(60).fill(0.02) },
    };
    expect(calcularCapm(["fondo:8289"], largo)).toEqual([]);
  });

  it("el valor cuota entra al paquete de velas solo con el cierre", () => {
    const velas: PaqueteVelas = {
      hasta: "2026-11-20",
      fechas: ["2026-11-18", "2026-11-19", "2026-11-20"],
      dolar: [1000, 1000, 1000],
      acciones: {},
    };
    const p = velasConFondos(velas, paquete, ["fondo:8289"]);
    const s = p.acciones["fondo:8289"]!;
    // El 17 no está en las fechas del paquete y el 18 no tiene valor: no se inventa.
    expect(s.cierre).toEqual([null, 101, 103]);
    expect(s.apertura).toEqual([null, null, null]);
    expect(s.moneda).toBe("CLP");
  });
});
