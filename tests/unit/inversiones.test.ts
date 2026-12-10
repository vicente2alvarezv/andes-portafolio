import { describe, expect, it } from "vitest";
import { buscarAcciones } from "@/lib/buscar-acciones";
import {
  agregarPortafolio,
  alternarInversion,
  leerMonto,
  leerNumero,
  leerPortafolios,
  quitarActivo,
  repartirMonto,
} from "@/lib/inversiones";

describe("lista guardada en el navegador", () => {
  it("descarta lo que no sea una inversión, sin botar el resto", () => {
    const inversiones = [
      { clave: "chile:FALABELLA", monto: 1000 },
      { clave: "marte:X" },
      3,
      null,
      { clave: "chile:" },
      { clave: "chile:FALABELLA" },
      { clave: "internacional:NVDA", monto: -5 },
    ];
    const validas = [
      { clave: "chile:FALABELLA", monto: 1000 },
      { clave: "internacional:NVDA", monto: null },
    ];
    const crudo = JSON.stringify({
      lista: [null, { id: 7, nombre: " Retiro ", inversiones }],
      activo: 7,
    });
    expect(leerPortafolios(crudo).lista).toEqual([
      { id: 1, nombre: "Retiro", inversiones: validas },
    ]);
    // La lista única de la primera versión pasa a ser el primer portafolio.
    expect(leerPortafolios(null, JSON.stringify(inversiones)).lista[0]!.inversiones).toEqual(
      validas,
    );
  });

  it("siempre hay un portafolio, aunque lo guardado esté roto", () => {
    for (const crudo of [null, "{roto", "[]", '{"lista":5}', '{"lista":[]}', "7"]) {
      const { lista, activo } = leerPortafolios(crudo);
      expect(lista).toEqual([{ id: 1, nombre: "Mi portafolio", inversiones: [] }]);
      expect(activo).toBe(1);
    }
  });

  it("crea, deja a la vista y borra portafolios", () => {
    const dos = agregarPortafolio(leerPortafolios(null), "Largo plazo");
    expect(dos.lista.map((p) => p.nombre)).toEqual(["Mi portafolio", "Largo plazo"]);
    expect(dos.activo).toBe(2);
    expect(leerPortafolios(JSON.stringify(dos))).toEqual(dos);
    const uno = quitarActivo(dos);
    expect(uno.activo).toBe(1);
    expect(quitarActivo(uno).lista).toHaveLength(1);
  });

  it("agrega y quita la misma acción", () => {
    const una = alternarInversion([], "internacional:AAPL");
    expect(una).toEqual([{ clave: "internacional:AAPL", monto: null }]);
    expect(alternarInversion(una, "internacional:AAPL")).toEqual([]);
  });

  it("lee montos con puntos de miles", () => {
    expect(leerMonto("1.500.000")).toBe(1_500_000);
    expect(leerMonto("$ 20")).toBe(20);
    expect(leerMonto("abc")).toBeNull();
    expect(leerMonto("0")).toBeNull();
    // En pesos no hay decimales: `1,500` y `1,500,000` son miles a la forma de EE.UU.
    expect(leerMonto("1,500")).toBe(1500);
    expect(leerMonto("1,500,000")).toBe(1_500_000);
    expect(leerMonto("1.500.000,6")).toBe(1_500_001);
  });

  it("lee precios y cantidades con coma o punto decimal", () => {
    expect(leerNumero("3.250,75")).toBe(3250.75);
    expect(leerNumero("1,5")).toBe(1.5);
    expect(leerNumero("151.66")).toBe(151.66);
    expect(leerNumero("1,234.5")).toBe(1234.5);
    expect(leerNumero("1.500")).toBe(1500);
    expect(leerNumero("12,")).toBe(12);
    expect(leerNumero("0,0012")).toBe(0.0012);
    expect(leerNumero("US$ 189,42")).toBe(189.42);
    expect(leerNumero(",")).toBeNull();
    expect(leerNumero("0,0")).toBeNull();
  });

  it("guarda acciones y precio de compra, y descarta valores rotos", () => {
    const crudo = JSON.stringify({
      lista: [
        {
          id: 1,
          nombre: "Mi portafolio",
          inversiones: [
            {
              clave: "chile:SQM-B",
              monto: null,
              unidad: "acciones",
              cantidad: 12.5,
              precioCompra: 40000,
            },
            {
              clave: "internacional:AAPL",
              monto: 1000,
              unidad: "otra",
              cantidad: -1,
              precioCompra: "x",
            },
          ],
        },
      ],
      activo: 1,
    });
    expect(leerPortafolios(crudo).lista[0]!.inversiones).toEqual([
      {
        clave: "chile:SQM-B",
        monto: null,
        unidad: "acciones",
        cantidad: 12.5,
        precioCompra: 40000,
      },
      { clave: "internacional:AAPL", monto: 1000 },
    ]);
  });

  it("reparte un monto en pesos enteros que suman el total", () => {
    const claves = ["chile:A", "chile:B", "chile:C", "chile:D"] as const;
    const partes = repartirMonto(claves, [0.333, 0.333, 0.331, 0.003], 100_001);
    expect(partes.map((p) => p.clave)).toEqual(["chile:A", "chile:B", "chile:C"]);
    expect(partes.reduce((s, p) => s + p.monto!, 0)).toBe(100_001);
    expect(repartirMonto([], [], 1000)).toEqual([]);
  });
});

describe("buscador con varias palabras", () => {
  it("encuentra todas las palabras en cualquier orden", () => {
    const lista = [
      {
        ticker: "9019",
        nombre: "Fondo Mutuo ETF It Now MSCI IPSA",
        nombreCorto: "ETF It Now MSCI IPSA",
      },
      {
        ticker: "8289",
        nombre: "Fondo Mutuo Scotia Acciones Chile",
        nombreCorto: "Acciones Chile",
      },
    ];
    expect(buscarAcciones(lista, "it now ipsa").map((f) => f.ticker)).toEqual(["9019"]);
    expect(buscarAcciones(lista, "chile acciones").map((f) => f.ticker)).toEqual(["8289"]);
    expect(buscarAcciones(lista, "ipsa banco")).toEqual([]);
  });

  it("encuentra ETFs por su tipo y por lo que siguen", () => {
    const lista = [
      { ticker: "NVDA", nombre: "NVIDIA Corporation", nombreCorto: "Nvidia" },
      {
        ticker: "NVDL",
        nombre: "GraniteShares 2x Long NVDA Daily ETF",
        nombreCorto: "Nvidia 2x Long",
        etiquetas: "etf ETF apalancado 2x",
      },
      {
        ticker: "SPY",
        nombre: "SPDR S&P 500 ETF Trust",
        nombreCorto: "S&P 500 (SPY)",
        etiquetas: "etf ETF índice",
      },
    ];
    expect(buscarAcciones(lista, "nvidia 2x").map((f) => f.ticker)).toEqual(["NVDL"]);
    expect(buscarAcciones(lista, "nvdl").map((f) => f.ticker)).toEqual(["NVDL"]);
    expect(buscarAcciones(lista, "apalancado").map((f) => f.ticker)).toEqual(["NVDL"]);
    expect(
      buscarAcciones(lista, "etf")
        .map((f) => f.ticker)
        .sort(),
    ).toEqual(["NVDL", "SPY"]);
    expect(buscarAcciones(lista, "indice").map((f) => f.ticker)).toEqual(["SPY"]);
  });
});

describe("buscador", () => {
  // Muestra de los nombres reales de Andes Screener (la lista completa vive allá).
  const todas = [
    { ticker: "NVDA", simboloYahoo: "NVDA", nombre: "NVIDIA Corporation", nombreCorto: "Nvidia" },
    { ticker: "ANT", simboloYahoo: "ANT", nombre: "Anthropic, PBC", nombreCorto: "Anthropic" },
    {
      ticker: "GOOGL",
      simboloYahoo: "GOOGL",
      nombre: "Alphabet Inc.",
      nombreCorto: "Alphabet (Google)",
    },
    { ticker: "AAPL", simboloYahoo: "AAPL", nombre: "Apple Inc.", nombreCorto: "Apple" },
    {
      ticker: "ITAUCL",
      simboloYahoo: "ITAUCL.SN",
      nombre: "Banco Itaú Chile",
      nombreCorto: "Itaú",
    },
    {
      ticker: "CHILE",
      simboloYahoo: "CHILE.SN",
      nombre: "Banco de Chile",
      nombreCorto: "Banco de Chile",
    },
    {
      ticker: "BSANTANDER",
      simboloYahoo: "BSANTANDER.SN",
      nombre: "Banco Santander-Chile",
      nombreCorto: "Santander",
    },
  ];
  const primero = (texto: string) => buscarAcciones(todas, texto)[0]?.ticker;

  it("encuentra por nombre, símbolo o parte del nombre, sin tildes", () => {
    expect(primero("nvidia")).toBe("NVDA");
    expect(primero("Anthropic")).toBe("ANT");
    expect(primero("google")).toBe("GOOGL");
    expect(primero("aapl")).toBe("AAPL");
    expect(primero("itau")).toBe("ITAUCL");
    expect(buscarAcciones(todas, "banco").length).toBeGreaterThan(1);
  });

  it("no muestra nada si no hay texto o no calza", () => {
    expect(buscarAcciones(todas, "  ")).toEqual([]);
    expect(buscarAcciones(todas, "zzzz")).toEqual([]);
  });
});
