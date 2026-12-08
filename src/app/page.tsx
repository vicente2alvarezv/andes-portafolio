import { ArrowRight, ArrowUpRight, Lock, Scale, ShieldOff } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AntesDespues } from "@/components/portada/AntesDespues";
import { CurvaRiesgo } from "@/components/portada/CurvaRiesgo";
import { EjemploCompleto, VistaPrevia } from "@/components/portada/Ejemplo";
import { PeliculaRiesgo } from "@/components/portada/PeliculaRiesgo";
import { RUTA_GUIA } from "@/config/mercados";
import { ANDES_PUBLICO } from "@/config/site";
import type { Recorrido } from "@/lib/calculos/recorrido";
import { formatearFecha } from "@/lib/format";
import { datosPelicula } from "@/lib/pelicula";
import { intentarPortada, intentarRecorrido } from "@/lib/portada";
import { cn } from "@/lib/utils";

const CONTENEDOR = "mx-auto w-full max-w-6xl px-4 md:px-6";
const BOTON =
  "inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 text-md font-semibold transition-colors";

async function Datos({
  children,
  conRecorrido = false,
}: {
  children: (
    portada: NonNullable<Awaited<ReturnType<typeof intentarPortada>>>,
    recorrido: Recorrido | null,
  ) => ReactNode;
  /** Además, el ejemplo día a día (precios diarios de las seis empresas). */
  conRecorrido?: boolean;
}) {
  await io();
  const [portada, recorrido] = await Promise.all([
    intentarPortada(),
    conRecorrido ? intentarRecorrido() : null,
  ]);
  if (!portada) {
    return (
      <p className="rounded-xl border border-border bg-surface p-5 text-base text-text-muted">
        Los datos de Andes Screener no respondieron. Esta parte se muestra con datos reales o no se
        muestra: recarga la página en un rato.
      </p>
    );
  }
  return children(portada, recorrido);
}

const Esqueleto = ({ alto }: { alto: string }) => (
  <div aria-busy="true" className={cn("animate-pulse rounded-2xl bg-surface-2", alto)} />
);

function Seccion({
  id,
  antetitulo,
  titulo,
  children,
  bajada,
}: {
  id: string;
  antetitulo: string;
  titulo: string;
  bajada: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-20 py-16 md:py-24">
      <div className={CONTENEDOR}>
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">{antetitulo}</p>
        <h2 id={`${id}-titulo`} className="mt-3 max-w-3xl titulo text-4xl text-text md:text-5xl">
          {titulo}
        </h2>
        <div className="mt-5 max-w-2xl text-lg text-text-muted">{bajada}</div>
        <div className="mt-10 md:mt-12">{children}</div>
      </div>
    </section>
  );
}

const TIPOS_DE_RIESGO = [
  {
    titulo: "Riesgo del mercado",
    nombre: "Sistemático",
    texto:
      "Cuando cae toda la bolsa, caen casi todas las acciones. No desaparece por tener más empresas: lo aceptas cuando decides invertir en bolsa.",
    clase: "bg-text/6 text-text-muted",
  },
  {
    titulo: "Riesgo propio de cada empresa",
    nombre: "Idiosincrático",
    texto:
      "Un mal resultado, un problema legal o un cambio que golpea a una sola empresa. Este sí se diluye al repartir bien. Es el que baja nuestro cálculo.",
    clase: "bg-primary/14 text-primary",
  },
];

const PASOS = [
  {
    titulo: "Elige tus empresas",
    texto: "Las que ya tienes o las que estás mirando, de Chile o de Estados Unidos. Tú decides.",
  },
  {
    titulo: "Pon cuánto quieres invertir",
    texto: "El total, en pesos. Puede ser una cifra de prueba: aquí no se compra nada.",
  },
  {
    titulo: "Mira el reparto y guárdalo",
    texto: "Te mostramos cuánto poner en cada una, por qué, y cómo le habría ido el último año.",
  },
];

const PROMESAS = [
  {
    icono: Scale,
    titulo: "No te decimos qué comprar",
    texto: "Solo repartimos entre las empresas que tú eliges. Nunca sugerimos acciones.",
  },
  {
    icono: ShieldOff,
    titulo: "No prometemos ganancias",
    texto: "Todo se calcula con precios pasados y así lo decimos en cada resultado.",
  },
  {
    icono: Lock,
    titulo: "Tus datos no salen de tu teléfono",
    texto: "Tus portafolios se guardan en tu dispositivo. No hay cuenta ni registro.",
  },
];

export default function Inicio() {
  return (
    <>
      {/* Portada: el video de la montaña de arena (P14), con los datos reales de la semana. */}
      <section className="relative isolate overflow-hidden pt-5 md:pt-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_45%_at_50%_0%,var(--brillo-1),transparent_70%)]"
        />
        <div className={cn(CONTENEDOR, "flex flex-col items-center text-center")}>
          <p className="rounded-full border border-border-strong bg-surface/60 px-3 py-1 text-xs font-medium text-text-muted md:px-3.5 md:py-1.5 md:text-sm">
            Gratis · Sin cuenta · Acciones de Chile y EE.UU.
          </p>
          <h1 className="mt-3 max-w-4xl titulo text-[1.75rem] leading-[1.08] text-text md:mt-4 md:text-5xl md:leading-[1.04] lg:max-w-none lg:text-[clamp(2.5rem,3.1vw,3.25rem)]">
            Reparte tu plata para que una caída no se lleve todo.
          </h1>
        </div>
        <Suspense
          fallback={
            <div className="mx-auto mt-5 max-w-[90rem] px-2.5 md:mt-6 md:px-8">
              <Esqueleto alto="h-[max(28rem,calc(100svh-18rem))] md:h-[clamp(30rem,calc(100svh-19rem),60rem)]" />
            </div>
          }
        >
          <Datos>
            {(p) => {
              const datos = datosPelicula(p);
              return datos && <PeliculaRiesgo datos={datos} />;
            }}
          </Datos>
        </Suspense>
        <div
          className={cn(
            CONTENEDOR,
            "flex flex-col items-stretch gap-3 pt-6 pb-12 sm:flex-row sm:justify-center md:pb-16",
          )}
        >
          <Link
            href={RUTA_GUIA}
            className={cn(BOTON, "bg-primary text-primary-foreground hover:bg-primary/90")}
          >
            Arma tu portafolio
            <ArrowRight aria-hidden="true" className="size-4.5" />
          </Link>
          <Link
            href="#caso"
            className={cn(BOTON, "border border-border-strong text-text hover:bg-surface-2")}
          >
            Ver un caso real
          </Link>
        </div>
      </section>

      <section
        id="caso"
        aria-labelledby="caso-titulo"
        className="scroll-mt-20 border-t border-border py-16 md:py-24"
      >
        <div
          className={cn(CONTENEDOR, "grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16")}
        >
          <div>
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">
              Un caso real
            </p>
            <h2 id="caso-titulo" className="mt-3 titulo text-4xl text-text md:text-5xl">
              Mismas empresas, misma plata. Solo cambia el reparto.
            </h2>
            <p className="mt-5 max-w-xl text-lg text-text-muted">
              Hace un año, Cumbre eligió un reparto para seis empresas grandes con lo que se sabía
              entonces, y no lo tocó más. Así le fue, día a día, frente a partes iguales.
            </p>
            <Suspense>
              <Datos>
                {(p) => {
                  const e = p.ejemplo?.eleccion;
                  return (
                    e && (
                      <p className="mt-4 max-w-xl text-sm text-text-subtle">
                        Cómo elegimos este caso: hay {e.total} formas de juntar 3 de las{" "}
                        {e.candidatas} empresas más grandes de Chile con 3 de las {e.candidatas} más
                        grandes de EE.UU. Esta es la que más bajó el vaivén ese año, que es lo que
                        Cumbre busca. En {e.menos} de las {e.total}, Cumbre también se movió menos.
                        No es una recomendación.
                      </p>
                    )
                  );
                }}
              </Datos>
            </Suspense>
          </div>
          <Suspense fallback={<Esqueleto alto="h-[30rem]" />}>
            <Datos conRecorrido>
              {(p, recorrido) =>
                p.ejemplo &&
                (recorrido ? (
                  <AntesDespues ejemplo={p.ejemplo} recorrido={recorrido} />
                ) : (
                  <VistaPrevia ejemplo={p.ejemplo} />
                ))
              }
            </Datos>
          </Suspense>
        </div>
      </section>

      <Seccion
        id="como-funciona"
        antetitulo="Cómo funciona"
        titulo="Hay un riesgo que se puede bajar y otro que no"
        bajada={
          <p>
            El riesgo de una acción tiene dos partes. Repartir bien no elimina el riesgo del
            mercado, pero sí el que depende de cada empresa.
          </p>
        }
      >
        <div className="grid gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
          <div className="flex flex-col gap-4">
            {TIPOS_DE_RIESGO.map((t) => (
              <article key={t.titulo} className="rounded-xl border border-border bg-surface p-5">
                <span className={cn("rounded-full px-2.5 py-1 text-sm font-semibold", t.clase)}>
                  {t.nombre}
                </span>
                <h3 className="mt-4 titulo text-2xl text-text">{t.titulo}</h3>
                <p className="mt-2 text-md text-text-muted">{t.texto}</p>
              </article>
            ))}
            <p className="px-1 text-md text-text-muted">
              Mueve la barra: con una sola empresa, casi todo el riesgo es propio. Al sumar empresas
              baja rápido y después se aplana. Ese piso es el mercado.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4 md:p-6">
            <Suspense fallback={<Esqueleto alto="h-[30rem]" />}>
              <Datos>{(p) => <CurvaRiesgo curvas={p.curvas} />}</Datos>
            </Suspense>
          </div>
        </div>
      </Seccion>

      <Seccion
        id="ejemplo"
        antetitulo="Un ejemplo real"
        titulo="Seis empresas grandes, repartidas de dos formas"
        bajada={
          <p>
            El mismo caso de arriba, paso a paso: tres de las más grandes de Chile y tres de las más
            grandes de Estados Unidos. No es una recomendación: es para que veas qué hace el
            cálculo.
          </p>
        }
      >
        <Suspense fallback={<Esqueleto alto="h-[40rem]" />}>
          <Datos conRecorrido>
            {(p, recorrido) =>
              p.ejemplo ? (
                <>
                  <EjemploCompleto ejemplo={p.ejemplo} recorrido={recorrido} />
                  <p className="mt-4 text-sm text-text-subtle">
                    Retornos semanales con dividendos, en pesos, hasta el{" "}
                    {formatearFecha(p.ejemplo.hasta)}. Fuente: Andes Screener (Yahoo Finance).
                  </p>
                </>
              ) : (
                <p className="text-base text-text-muted">
                  Esta semana no hay historia suficiente para armar el ejemplo.
                </p>
              )
            }
          </Datos>
        </Suspense>
      </Seccion>

      <Seccion
        id="pasos"
        antetitulo="En tres pasos"
        titulo="Tu portafolio en un minuto"
        bajada={<p>No necesitas saber de bolsa. La guía te lleva paso a paso.</p>}
      >
        <ol className="grid gap-4 md:grid-cols-3">
          {PASOS.map((p, i) => (
            <li
              key={p.titulo}
              className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-6"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-primary titulo text-lg text-primary-foreground">
                {i + 1}
              </span>
              <h3 className="titulo text-2xl text-text">{p.titulo}</h3>
              <p className="text-md text-text-muted">{p.texto}</p>
            </li>
          ))}
        </ol>
        <ul className="mt-12 grid gap-8 border-t border-border pt-10 md:grid-cols-3">
          {PROMESAS.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className="flex gap-4">
              <Icono aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
              <div>
                <h3 className="text-md font-semibold text-text">{titulo}</h3>
                <p className="mt-1 text-base text-text-muted">{texto}</p>
              </div>
            </li>
          ))}
        </ul>
      </Seccion>

      <section className="pb-20 md:pb-28">
        <div className={CONTENEDOR}>
          <div className="relative isolate flex flex-col items-start gap-6 overflow-hidden rounded-3xl border border-border-strong bg-surface p-8 md:flex-row md:items-center md:justify-between md:p-12">
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-[radial-gradient(70%_120%_at_100%_0%,var(--brillo-1),transparent_70%)]"
            />
            <div>
              <h2 className="titulo text-3xl text-text md:text-4xl">Arma tu portafolio ahora</h2>
              <p className="mt-2 text-md text-text-muted">
                ¿Quieres ver primero qué se movió hoy?{" "}
                <a
                  href={ANDES_PUBLICO}
                  className="inline-flex items-center gap-0.5 font-medium text-text underline underline-offset-4"
                >
                  Abre Andes Screener
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </a>
              </p>
            </div>
            <Link
              href={RUTA_GUIA}
              className={cn(
                BOTON,
                "shrink-0 bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              Empezar gratis
              <ArrowRight aria-hidden="true" className="size-4.5" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
