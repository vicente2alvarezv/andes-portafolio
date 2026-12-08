import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ANDES_PUBLICO } from "@/config/site";

export const metadata: Metadata = {
  title: "Metodología",
  description: "Cómo se calcula el reparto, de dónde salen los datos y qué no hace este sitio.",
};

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-8">
      <h2 className="titulo text-2xl text-text">{titulo}</h2>
      <div className="mt-3 flex flex-col gap-3 text-md text-text-muted">{children}</div>
    </section>
  );
}

export default function Metodologia() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pt-10 pb-16 md:px-6 md:pt-16">
      <h1 className="titulo text-4xl text-text md:text-5xl">Metodología y fuentes</h1>
      <p className="mt-4 mb-8 text-lg text-text-muted">
        Qué calculamos, con qué datos y dónde están los límites. Todo describe el pasado: nada aquí
        proyecta rentabilidades.
      </p>

      <Bloque titulo="Datos">
        <p>
          Precios y retornos vienen de{" "}
          <a href={ANDES_PUBLICO} className="font-medium text-text underline underline-offset-4">
            Andes Screener
          </a>
          , que los toma de Yahoo Finance (fuente no oficial: los de EE.UU. llegan al momento y los
          de Chile con unos 20 minutos de retraso) y repara los días sin transacciones de la bolsa
          chilena.
        </p>
        <p>
          Se usan retornos semanales de viernes a viernes, con dividendos, durante casi tres años.
          Las acciones de EE.UU. se pasan a pesos con el dólar de cada semana. Una acción con menos
          de un año de historia no entra al cálculo y se avisa.
        </p>
      </Bloque>

      <Bloque titulo="Los dos tipos de riesgo">
        <p>
          Cada acción se compara con la bolsa chilena, la de EE.UU. y el dólar (modelo de mercado).
          Lo que esos tres factores explican es el riesgo del mercado o sistemático. Lo que queda es
          el riesgo propio o idiosincrático de cada empresa.
        </p>
        <p>
          La curva de la portada usa una fórmula exacta: con varianza media V y covarianza media C
          entre pares, un portafolio en partes iguales de n acciones al azar tiene varianza esperada
          V/n + (1 − 1/n)·C. El piso, √C, es lo que comparten todas. La parte propia que se muestra
          es la fracción de la varianza sobre ese piso, para que las dos partes sumen 100%.
        </p>
        <p>
          El video de la portada dibuja esa misma curva de la bolsa chilena como una montaña de
          arena: su altura es el riesgo al año por cada $100 millones, lo azul es el piso y lo
          blanco que vuela al montón es el riesgo propio que se va al sumar empresas. Su último
          capítulo usa las seis empresas del ejemplo, en partes iguales y con el reparto de Cumbre.
        </p>
      </Bloque>

      <Bloque titulo="Cómo se reparte">
        <p>
          El objetivo por defecto busca la mezcla con menos riesgo propio. También puedes elegir la
          de menor variación total o una en que cada acción aporte la misma cuota de riesgo.
        </p>
        <p>
          Las covarianzas se ajustan con el método de Ledoit-Wolf para no apoyarse en coincidencias
          del periodo, y cada acción tiene un tope para que el resultado no se concentre en una o
          dos. No hay un objetivo de máxima rentabilidad: elegir mirando las ganancias pasadas no se
          sostiene después.
        </p>
        <p>
          Cada resultado trae una prueba: la mezcla se elige con los datos hasta hace un año y se
          muestra qué pasó después, sin que el cálculo lo supiera.
        </p>
      </Bloque>

      <Bloque titulo="CAPM, mirando hacia atrás">
        <p>
          Para cada acción se muestra su beta (cuánto suele moverse por cada 1% de su bolsa), lo que
          rindió y lo que le correspondía según la línea del mercado. La diferencia es el alfa de
          Jensen. No se usa para proyectar retornos.
        </p>
      </Bloque>

      <Bloque titulo="Lo que no hacemos">
        <p>
          No recomendamos qué comprar ni vender y no proyectamos rentabilidades: en Chile eso es
          asesoría de inversión. Solo repartimos entre las empresas que tú eliges.
        </p>
        <p>
          Tus portafolios se guardan en tu dispositivo (localStorage). El servidor envía los
          retornos de todas las acciones y el cálculo se hace en tu navegador, así que nadie más
          sabe cuáles elegiste.
        </p>
      </Bloque>
    </article>
  );
}
