"use client";

import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { RUTA_GUIA } from "@/config/mercados";
import { formatearFecha, formatearNumero } from "@/lib/format";
import type { DatosPelicula } from "@/lib/pelicula";
import { cn } from "@/lib/utils";
import { crearMontana, type Geometria, type Pila } from "./montana";

/**
 * El video de la portada (P14): la montaña de arena del riesgo en cinco capítulos. Corre solo, con
 * tiempo de sobra para leer cada uno; se puede pausar y saltar de capítulo con la barra, así no
 * depende de cuán rápido lea cada persona. Todo se dibuja en el navegador con datos reales.
 */

/** Cuánto dura cada capítulo (segundos) y en cuánto de ese tiempo corre su animación. */
const DURACION = [7, 7, 12, 7, 10];
const ANIMACION = [3.2, 2.4, 8, 0.1, 5];

const suave = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

/** Riesgo al año por cada $100 millones: 0,24 → `± $24,0 millones`. */
const plata = (riesgo: number) => `± $${formatearNumero(riesgo * 100, 1, 1)} millones`;
/** Una diferencia de riesgo en pesos por cada $100 millones: 0,0054 → `$540 mil`. */
const diferencia = (riesgo: number) =>
  riesgo >= 0.01
    ? `$${formatearNumero(riesgo * 100, 1, 1)} millones`
    : `$${formatearNumero(Math.round(riesgo * 1e5))} mil`;

interface Escena {
  riesgo: number;
  bolsa: number;
  colores: number;
  sube: number;
  empresas: number;
  mezcla: number;
}

/** Qué muestra la montaña en el capítulo `cap` cuando su animación va en `k` (0 a 1). */
function escena(datos: DatosPelicula, cap: number, k: number): Escena {
  const pasos = datos.pasos;
  const ultimo = pasos.length - 1;
  const e: Escena = {
    riesgo: pasos[0]!.riesgo,
    bolsa: pasos[0]!.bolsa,
    colores: cap >= 2 ? 1 : 0,
    sube: 1,
    empresas: 1,
    mezcla: 0,
  };
  if (cap === 0) e.sube = suave(k * 1.15);
  if (cap === 1) e.colores = suave(k * 1.6);
  if (cap === 2) {
    // Las empresas entran de a una, pero la montaña baja de forma continua entre una y otra.
    const x = ultimo * suave(Math.min(1, k * 1.12));
    const i = Math.min(ultimo - 1, Math.floor(x));
    const f = x - i;
    e.empresas = Math.floor(x) + 1;
    e.riesgo = lerp(pasos[i]!.riesgo, pasos[i + 1]!.riesgo, f);
    e.bolsa = lerp(pasos[i]!.bolsa, pasos[i + 1]!.bolsa, f);
  }
  if (cap === 3) {
    e.empresas = pasos.length;
    e.riesgo = pasos[ultimo]!.riesgo;
    e.bolsa = pasos[ultimo]!.bolsa;
  }
  if (cap === 4 && datos.seis) {
    e.mezcla = suave((k - 0.35) / 0.35);
    e.riesgo = lerp(datos.seis.iguales.riesgo, datos.seis.cumbre.riesgo, e.mezcla);
    e.bolsa = lerp(datos.seis.iguales.bolsa, datos.seis.cumbre.bolsa, e.mezcla);
  }
  return e;
}

interface Capitulo {
  titulo: string;
  texto: ReactNode;
  corto: string;
}

function capitulos(datos: DatosPelicula): Capitulo[] {
  const lista: Capitulo[] = [
    {
      titulo: "Esto es el riesgo.",
      corto: "El riesgo",
      texto: (
        <>
          Pon <b>$100 millones en una sola empresa</b> chilena. En un año típico, tu plata podía
          subir o bajar mucho. Esta montaña es ese vaivén: mientras más alta, más susto.
        </>
      ),
    },
    {
      titulo: "Tiene dos partes.",
      corto: "Dos partes",
      texto: (
        <>
          <b>Lo blanco</b> depende de la empresa: un mal resultado, una mala decisión.{" "}
          <b className="text-hielo!">Lo azul</b> mueve a toda la bolsa: la economía, las tasas, el
          dólar.
        </>
      ),
    },
    {
      titulo: "Cada empresa que sumas se lleva arena.",
      corto: "Sumar empresas",
      texto: (
        <>
          Lo malo de una se compensa con lo bueno de otra. Lo blanco vuela al montón de la derecha:{" "}
          <b>riesgo que eliminaste.</b>
        </>
      ),
    },
    {
      titulo: "Lo azul se queda.",
      corto: "Lo que queda",
      texto: (
        <>
          Repartir no elimina lo que mueve a toda la bolsa: lo tienen todas las empresas. La montaña
          baja mucho, <b>pero no llega a cero.</b>
        </>
      ),
    },
  ];
  const seis = datos.seis;
  if (seis) {
    const baja = seis.cumbre.riesgo < seis.iguales.riesgo;
    lista.push({
      titulo: baja ? "Con Cumbre, un poco más abajo." : "Con Cumbre, menos arena blanca.",
      corto: "Con Cumbre",
      texto: baja ? (
        <>
          Con 6 empresas grandes de Chile y EE.UU., Cumbre calcula cuánto poner en cada una para que
          tu plata dependa menos de una sola. Siempre comparado con partes iguales.
        </>
      ) : (
        <>
          Con 6 empresas grandes de Chile y EE.UU., Cumbre calcula cuánto poner en cada una para
          bajar <b>lo blanco</b>, lo que depende de una sola. Siempre comparado con partes iguales.
        </>
      ),
    });
  }
  return lista;
}

/** Lo que dice la cifra grande de cada capítulo, con los valores del momento. */
function cifra(datos: DatosPelicula, cap: number, e: Escena, riesgo: number): string {
  const maximo = datos.pasos[0]!.riesgo;
  // Segunda línea, más chica: siempre presente para que el alto del texto no salte.
  const linea = (t: string, azul = true) =>
    `<span class="mt-1 block text-[0.68em] leading-snug font-medium tracking-normal ${azul ? "text-hielo" : "text-text-muted"}">${t}</span>`;
  if (cap <= 1) return `${plata(riesgo)}${linea("con 1 empresa", false)}`;
  if (cap === 2)
    return `${e.empresas === 1 ? "1 empresa" : `${e.empresas} empresas`}: ${plata(riesgo)}${linea(`Eliminaste ${diferencia(maximo - riesgo)}`)}`;
  if (cap === 3)
    return `${datos.pasos.length} empresas: ${plata(riesgo)}${linea("Lo azul sigue ahí")}`;
  const seis = datos.seis!;
  if (seis.cumbre.riesgo < seis.iguales.riesgo)
    return e.mezcla < 0.5
      ? `Partes iguales: ${plata(riesgo)}${linea("Las mismas 6 empresas, la misma plata", false)}`
      : `Con Cumbre: ${plata(riesgo)}${linea(`${diferencia(seis.iguales.riesgo - seis.cumbre.riesgo)} menos de vaivén por cada $100 millones`)}`;
  const propio = (t: { riesgo: number; bolsa: number }) => t.riesgo * Math.sqrt(1 - t.bolsa);
  return e.mezcla < 0.5
    ? `Partes iguales${linea(`Lo blanco: ${plata(propio(seis.iguales))}`, false)}`
    : `Con Cumbre${linea(`Lo blanco: ${plata(propio(seis.cumbre))}`)}`;
}

/**
 * Dónde va la montaña. En el celular, tan grande como quepa entre el texto (`techo`) y el borde de
 * abajo; en el computador (`lado`), en el 56% derecho de la pantalla, con el texto a la izquierda.
 * Sin el montón queda al centro de su espacio; con el montón (`corrimiento` = 1) los dos juntos
 * quedan centrados. Con alto 1,6 y la cámara inclinada, la montaña ocupa unas 1,72 veces `esc` de
 * alto, y la etiqueta de la cima necesita unos 52 px más.
 */
function composicion(W: number, H: number, techo: number, corrimiento: number, lado: boolean) {
  const margen = lado ? 36 : 18;
  const izquierda = lado ? W * 0.44 : 0;
  const ancho = W - izquierda;
  const disponible = Math.max(60, H - margen - Math.max(techo, lado ? margen : 0) - 52);
  const esc = Math.max(40, Math.min(disponible / 1.72, (ancho - 24) / 3.1));
  const cy = H - margen - esc * 0.34;
  const cx = izquierda + ancho / 2 - corrimiento * esc * 0.5;
  const geo: Geometria = { cx, cy, esc, alto: 1.6 };
  const pila: Pila = { x: cx + esc * 1.55, y: cy + esc * 0.1, w: esc * 0.9, h: esc * 0.5 };
  return { geo, pila };
}

const ETIQUETA =
  "pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-full border border-white/15 bg-[rgb(13_16_23/0.72)] px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-text opacity-0 backdrop-blur-md transition-opacity duration-300";

export function PeliculaRiesgo({ datos }: { datos: DatosPelicula }) {
  const caps = capitulos(datos);
  const N = caps.length;
  const [cap, setCap] = useState(0);
  const [corre, setCorre] = useState(false);
  const [terminado, setTerminado] = useState(false);
  const [visto, setVisto] = useState(false);
  const [empresas, setEmpresas] = useState(0);
  const estado = useRef({ cap: 0, el: 0, corre: false, terminado: false, visto: false });
  const pantalla = useRef<HTMLDivElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const cifras = useRef<(HTMLParagraphElement | null)[]>([]);
  const barras = useRef<(HTMLElement | null)[]>([]);
  const etiquetas = useRef<(HTMLSpanElement | null)[]>([]);
  const textos = useRef<HTMLDivElement>(null);
  const capas = useRef<(HTMLDivElement | null)[]>([]);

  /** Copia el estado del video a la pantalla (solo en cambios, no en cada cuadro). */
  const sincronizar = () => {
    const s = estado.current;
    setCap(s.cap);
    setCorre(s.corre);
    setTerminado(s.terminado);
    setVisto(s.visto);
  };
  const ir = (i: number, seguir = true) => {
    const s = estado.current;
    s.cap = Math.max(0, Math.min(N - 1, i));
    s.el = 0;
    s.terminado = false;
    s.visto = true;
    if (seguir) s.corre = true;
    sincronizar();
  };
  const alternar = () => {
    const s = estado.current;
    if (s.terminado) ir(0);
    else {
      s.corre = !s.corre;
      s.visto = true;
      sincronizar();
    }
  };
  const anterior = () => ir(estado.current.el > 1.5 ? estado.current.cap : estado.current.cap - 1);
  const siguiente = () => {
    if (estado.current.cap < N - 1) ir(estado.current.cap + 1);
  };
  const teclas = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") siguiente();
    else if (e.key === "ArrowLeft") anterior();
    else return;
    e.preventDefault();
  };

  useEffect(() => {
    const cv = lienzo.current;
    const fig = caja.current;
    const pant = pantalla.current;
    if (!cv || !fig || !pant) return;
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const maximo = datos.pasos[0]!.riesgo;
    const menor = Math.min(
      datos.pasos.at(-1)!.riesgo,
      datos.seis?.cumbre.riesgo ?? 1,
      datos.seis?.iguales.riesgo ?? 1,
    );
    const M = crearMontana(cv, fig, { qMin: Math.min(1, menor / maximo), quieto });
    const s = estado.current;
    let mostrada = maximo;
    let ultimo = 0;
    let empresasAntes = 0;
    let raf = 0;
    let cuadros = 0;
    let techo = 0;
    let meta = 0;
    let lado = false;
    let corrimiento = s.cap >= 2 ? 1 : 0;

    // Parte solo la primera vez que el video aparece en pantalla, y se pausa si se va.
    const vista = new IntersectionObserver(
      ([x]) => {
        if (!x) return;
        if (x.isIntersecting && !s.visto) {
          s.visto = true;
          s.corre = !quieto;
          sincronizar();
        } else if (!x.isIntersecting && s.corre) {
          s.corre = false;
          sincronizar();
        }
      },
      { threshold: 0.5 },
    );
    vista.observe(pant);
    const oculta = () => {
      if (document.hidden && s.corre) {
        s.corre = false;
        sincronizar();
      }
    };
    document.addEventListener("visibilitychange", oculta);

    const cuadro = (t: number) => {
      const dt = ultimo ? Math.min(0.1, (t - ultimo) / 1000) : 0;
      ultimo = t;
      if (s.corre && !s.terminado) {
        s.el += dt;
        if (s.el >= DURACION[s.cap]!) {
          if (s.cap < N - 1) {
            s.cap += 1;
            s.el = 0;
          } else {
            s.el = DURACION[s.cap]!;
            s.terminado = true;
            s.corre = false;
          }
          sincronizar();
        }
      }
      const k = quieto ? 1 : Math.min(1, s.el / ANIMACION[s.cap]!);
      const e = escena(datos, s.cap, k);
      const W = M.ancho;
      const H = M.alto;
      // El borde de abajo del texto más alto: la montaña nunca sube más que eso.
      // En el celular cada capítulo deja su propio espacio: la montaña crece o se achica suave.
      if (cuadros++ % 10 === 0 && textos.current) {
        lado = innerWidth >= 768;
        const activo = capas.current[s.cap];
        meta = textos.current.offsetTop + (activo?.offsetHeight ?? textos.current.offsetHeight);
        if (!techo) techo = meta;
      }
      techo += (meta - techo) * (quieto ? 1 : 1 - Math.exp(-dt * 4));
      // Sin montón la montaña va al centro; cuando aparece, los dos juntos quedan centrados.
      corrimiento += ((s.cap >= 2 ? 1 : 0) - corrimiento) * (quieto ? 1 : 1 - Math.exp(-dt * 3));
      const { geo, pila } = composicion(W, H, lado ? 0 : techo, corrimiento, lado);
      const q = Math.min(1, e.riesgo / maximo);
      const r = M.cuadro(t, {
        q,
        qNucleo: Math.sqrt(e.bolsa) * q,
        sube: quieto ? 1 : e.sube,
        colores: quieto ? Math.min(1, s.cap) : e.colores,
        geo,
        pila,
        fantasma: s.cap >= 2,
      });
      mostrada += (e.riesgo - mostrada) * (quieto ? 1 : 0.18);

      const texto = cifra(datos, s.cap, e, mostrada);
      const destino = cifras.current[s.cap];
      if (destino && destino.innerHTML !== texto) destino.innerHTML = texto;
      const nuevas = s.cap === 2 || s.cap === 3 ? e.empresas : 0;
      if (nuevas !== empresasAntes) {
        empresasAntes = nuevas;
        setEmpresas(nuevas);
      }
      barras.current.forEach((b, i) => {
        if (b)
          b.style.width = `${i < s.cap ? 100 : i > s.cap ? 0 : Math.min(1, s.el / DURACION[i]!) * 100}%`;
      });

      const [cima, nucleo, monton] = etiquetas.current;
      if (r && cima && nucleo && monton) {
        const chico = W < 700;
        const poner = (el: HTMLElement, x: number, y: number, visible: boolean) => {
          const medio = el.offsetWidth / 2 + 8;
          el.style.left = `${Math.max(medio, Math.min(W - medio, x))}px`;
          el.style.top = `${Math.max(26, y)}px`;
          el.style.opacity = visible ? "1" : "0";
        };
        cima.textContent = plata(mostrada);
        poner(cima, r.cima[0], r.cima[1] - 12, true);
        // En el celular la etiqueta del núcleo solo acompaña al capítulo que lo explica.
        poner(nucleo, r.nucleo[0], r.nucleo[1] + 10, e.colores > 0.5 && (lado || s.cap === 1));
        const eliminado = s.cap >= 2 && e.riesgo < maximo - 0.001;
        const quitado = diferencia(Math.max(0, maximo - mostrada));
        monton.textContent = chico
          ? `Eliminado · ${quitado.replace(" millones", " mill.")}`
          : `Riesgo eliminado · ${quitado}`;
        poner(monton, pila.x, pila.y - pila.h - 10, eliminado);
        // Si la etiqueta de la cima choca con la del montón, la de la cima sube.
        if (eliminado) {
          const choca =
            Math.abs(parseFloat(cima.style.left) - parseFloat(monton.style.left)) <
              (cima.offsetWidth + monton.offsetWidth) / 2 + 6 &&
            Math.abs(parseFloat(cima.style.top) - parseFloat(monton.style.top)) < 36;
          if (choca) cima.style.top = `${parseFloat(monton.style.top) - 38}px`;
        }
      }
      raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);
    return () => {
      cancelAnimationFrame(raf);
      vista.disconnect();
      document.removeEventListener("visibilitychange", oculta);
      M.destruir();
    };
  }, [datos, N]);

  const pausado = visto && !corre && !terminado;
  const icono = terminado ? (
    <RotateCcw aria-hidden="true" className="size-4.5" />
  ) : corre ? (
    <Pause aria-hidden="true" className="size-4.5" />
  ) : (
    <Play aria-hidden="true" className="size-4.5" />
  );
  const etiquetaBoton = terminado ? "De nuevo" : corre ? "Pausa" : visto ? "Seguir" : "Ver";

  return (
    <div
      role="region"
      aria-label="Video: qué es el riesgo y cómo se baja"
      onKeyDown={teclas}
      className="mx-auto mt-5 w-full max-w-[90rem] px-2.5 md:mt-6 md:px-8"
    >
      <div
        ref={pantalla}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("[data-fin]")) alternar();
        }}
        className="relative h-[max(28rem,calc(100svh-18rem))] cursor-pointer overflow-hidden rounded-[22px] border border-white/7 bg-[radial-gradient(120%_90%_at_50%_100%,#0c1120_0%,var(--bg)_70%)] select-none md:h-[clamp(30rem,calc(100svh-19rem),60rem)] md:rounded-[32px]"
      >
        <div
          ref={caja}
          className={cn(
            "absolute inset-0 transition-[filter] duration-300",
            pausado && "brightness-60",
          )}
        >
          <canvas
            ref={lienzo}
            role="img"
            aria-label="Montaña de arena: su altura es cuánto se mueve tu plata en un año típico. Al sumar empresas, la arena blanca vuela a un montón y queda un núcleo azul."
            className="absolute inset-0 size-full"
          />
          <span ref={(el) => void (etiquetas.current[0] = el)} className={ETIQUETA} />
          <span
            ref={(el) => void (etiquetas.current[1] = el)}
            className={cn(ETIQUETA, "border-[rgb(126_162_255/0.5)] text-[#b9ccff]")}
          >
            Lo de toda la bolsa
          </span>
          <span ref={(el) => void (etiquetas.current[2] = el)} className={ETIQUETA} />
        </div>

        {/* Celular: el texto arriba y la montaña abajo. Computador: el texto a la izquierda,
            centrado en alto, y la montaña a la derecha. Los capítulos se apilan en la misma celda,
            así la caja mide lo que el más largo y la montaña nunca lo alcanza. */}
        <div
          ref={textos}
          aria-live="polite"
          className={cn(
            "absolute inset-x-0 top-5 z-10 transition-[filter] duration-300 md:inset-y-0 md:right-auto md:flex md:w-[44%] md:items-center md:pr-2 md:pl-[clamp(2rem,4vw,4.5rem)]",
            pausado && "brightness-60",
          )}
        >
          <div className="grid w-full">
            {caps.map((c, i) => (
              <div
                key={c.titulo}
                ref={(el) => void (capas.current[i] = el)}
                aria-hidden={i !== cap}
                className={cn(
                  "pointer-events-none px-5 text-center transition-[opacity,translate,filter] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] [grid-area:1/1] md:px-0 md:text-left",
                  i === cap ? "opacity-100" : "translate-y-4 opacity-0 blur-[6px]",
                )}
              >
                <h2 className="mx-auto max-w-[12em] titulo text-[2.125rem] leading-[1.02] text-text md:mx-0 md:text-[clamp(2.25rem,3.9vw,4rem)]">
                  {c.titulo}
                </h2>
                <p className="mx-auto mt-3 max-w-[30em] text-base leading-relaxed text-pretty text-text-muted md:mx-0 md:mt-5 md:text-[clamp(1rem,1.3vw,1.25rem)] [&_b]:font-semibold [&_b]:text-text">
                  {c.texto}
                </p>
                <p
                  ref={(el) => void (cifras.current[i] = el)}
                  className="mt-3 text-xl font-semibold tracking-[-0.02em] text-balance text-text tabular-nums md:mt-5 md:text-[clamp(1.25rem,2vw,2rem)] md:leading-tight"
                />
                {(i === 2 || i === 3) && (
                  <div
                    aria-hidden="true"
                    className="mx-auto mt-3 flex max-w-xs flex-wrap justify-center gap-1 md:mx-0 md:mt-4 md:justify-start"
                  >
                    {datos.pasos.map((_, j) => (
                      <span
                        key={j}
                        className={cn(
                          "size-2.5 rounded-[3px] transition-colors duration-300",
                          j < (i === cap ? empresas : 0) ? "bg-text" : "bg-white/12",
                        )}
                      />
                    ))}
                  </div>
                )}
                {i === 4 && datos.seis && (
                  <ul className="mx-auto mt-3 flex max-w-xl flex-wrap justify-center gap-1.5 md:mx-0 md:mt-4 md:justify-start">
                    {datos.seis.nombres.map((n) => (
                      <li
                        key={n}
                        className="rounded-full border border-white/12 bg-surface-2 px-2.5 py-1 text-xs font-semibold text-[#d6dbe6] md:text-sm"
                      >
                        {n}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>

        <span
          aria-hidden="true"
          className={cn(
            "absolute top-1/2 left-1/2 z-20 grid size-20 -translate-1/2 place-items-center rounded-full bg-text text-bg shadow-2xl shadow-black/60 transition-[opacity,scale] duration-300",
            pausado || !visto ? "scale-100 opacity-100" : "pointer-events-none scale-90 opacity-0",
          )}
        >
          <Play className="size-8 translate-x-0.5" fill="currentColor" />
        </span>

        <div
          data-fin
          inert={!terminado}
          className={cn(
            "absolute inset-0 z-30 grid content-center justify-items-center gap-4 bg-bg/70 p-5 text-center backdrop-blur-sm transition-opacity duration-500",
            terminado ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <p className="titulo text-3xl text-text md:text-4xl">Ahora, tu portafolio.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href={RUTA_GUIA}
              tabIndex={terminado ? 0 : -1}
              className="inline-flex h-13 items-center gap-2 rounded-full bg-primary px-7 text-md font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Empieza con tus empresas
              <ArrowRight aria-hidden="true" className="size-4.5" />
            </Link>
            <button
              type="button"
              tabIndex={terminado ? 0 : -1}
              onClick={() => ir(0)}
              className="inline-flex h-13 items-center gap-2 rounded-full border border-border-strong bg-surface px-6 text-md font-semibold text-text hover:bg-surface-2"
            >
              <RotateCcw aria-hidden="true" className="size-4.5" />
              Ver de nuevo
            </button>
          </div>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 md:mt-3.5 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-3.5">
        <button
          type="button"
          onClick={alternar}
          aria-label={terminado ? "Ver de nuevo" : corre ? "Pausar" : "Reproducir"}
          className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-text px-3 text-md font-semibold text-bg md:min-w-28 md:px-4"
        >
          {icono}
          <span className="max-md:sr-only">{etiquetaBoton}</span>
        </button>
        <div
          role="group"
          aria-label="Capítulos del video"
          className="grid gap-1.5"
          style={{ gridTemplateColumns: caps.map((_, i) => `${DURACION[i]}fr`).join(" ") }}
        >
          {caps.map((c, i) => (
            <button
              key={c.titulo}
              type="button"
              onClick={() => ir(i)}
              aria-label={`Capítulo ${i + 1}: ${c.titulo}`}
              aria-current={i === cap ? "step" : undefined}
              className={cn(
                "group min-w-0 py-3 text-left text-xs font-medium md:pt-2.5 md:pb-1",
                i === cap ? "text-text" : "text-text-subtle",
              )}
            >
              <span className="block h-1.5 overflow-hidden rounded-full bg-white/10 group-hover:bg-white/18 md:mb-1.5">
                <span
                  ref={(el) => void (barras.current[i] = el)}
                  className="block h-full w-0 bg-text"
                />
              </span>
              <span className="block truncate max-md:sr-only">{c.corto}</span>
            </button>
          ))}
        </div>
        <div className="hidden gap-2 md:flex">
          <button
            type="button"
            onClick={anterior}
            aria-label="Capítulo anterior"
            className="grid size-11 place-items-center rounded-full border border-border-strong bg-surface text-text hover:bg-surface-2"
          >
            <ArrowLeft aria-hidden="true" className="size-4.5" />
          </button>
          <button
            type="button"
            onClick={siguiente}
            aria-label="Capítulo siguiente"
            className="grid size-11 place-items-center rounded-full border border-border-strong bg-surface text-text hover:bg-surface-2"
          >
            <ArrowRight aria-hidden="true" className="size-4.5" />
          </button>
        </div>
      </div>

      <p className="mt-3 px-1 text-xs leading-relaxed text-text-subtle">
        Cifras por cada $100 millones: cuánto subía o bajaba la plata en un año típico (desviación
        estándar anual). La montaña de 1 a {datos.pasos.length} empresas es el promedio de todas las
        combinaciones en partes iguales entre {datos.acciones} acciones chilenas, con sus últimas{" "}
        {datos.semanas} semanas hasta el {formatearFecha(datos.hasta)}; lo azul es lo que todas
        comparten.
        {datos.seis &&
          ` Las 6 empresas son el caso real de más abajo: 3 de las 4 más grandes de Chile y 3 de las 4 más grandes de EE.UU. (no es una recomendación), con datos desde el ${formatearFecha(datos.seis.desde)}.`}{" "}
        Fuente: Andes Screener (Yahoo Finance). Lo que pasó antes no asegura lo que viene.
      </p>
    </div>
  );
}
