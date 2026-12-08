/**
 * La montaña de arena del video de la portada (P14): miles de partículas en 3D, dibujadas en un canvas
 * sin librerías. Cada partícula tiene un nivel `s` (capas de cebolla): con un riesgo q se ven las de
 * s ≤ q, y las demás vuelan en arco a un montón visible, "el riesgo que eliminaste". El núcleo azul
 * (s ≤ qNucleo) es lo que mueve a toda la bolsa.
 */

type Proyeccion = (x: number, y: number, z: number) => [number, number, number];

/** Proyección en perspectiva simple: giro (yaw), inclinación (pitch) y distancia de la cámara. */
function camara(cx: number, cy: number, esc: number, yaw: number, pitch: number, dist: number) {
  const cy0 = Math.cos(yaw);
  const sy0 = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const proyectar: Proyeccion = (x, y, z) => {
    const xr = x * cy0 - z * sy0;
    const zr = x * sy0 + z * cy0;
    const yv = y * cp - zr * sp;
    const zv = y * sp + zr * cp;
    const s = dist / (dist + zv);
    return [cx + xr * esc * s, cy - yv * esc * s, s];
  };
  return proyectar;
}

/** Números al azar con semilla: la montaña es siempre la misma. */
export function azar(semilla: number) {
  let a = semilla | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Forma de la montaña: alta al centro, con un borde irregular. */
function perfil(rho: number, th: number) {
  if (rho >= 1) return 0;
  return (
    Math.pow(Math.cos((rho * Math.PI) / 2), 1.5) *
    (1 - 0.3 * rho * rho) *
    (1 + 0.08 * Math.sin(3 * th + 1) * rho + 0.05 * Math.sin(7 * th) * rho)
  );
}

interface Particula {
  x: number;
  y: number;
  z: number;
  s: number;
  a: number;
  b: number;
  sx: number;
  sy: number;
  al: number;
  rango: number;
}

export interface Geometria {
  cx: number;
  cy: number;
  esc: number;
  alto: number;
}

export interface Pila {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EstadoMontana {
  /** Altura visible (0 a 1). */
  q: number;
  /** Altura del núcleo azul (0 a q). */
  qNucleo: number;
  /** Cuánto ha subido la arena al empezar (0 a 1). */
  sube: number;
  /** 0: todo blanco · 1: núcleo azul. */
  colores: number;
  geo: Geometria;
  pila: Pila;
  /** Contorno tenue de la montaña original. */
  fantasma: boolean;
}

export interface Puntos {
  cima: [number, number];
  nucleo: [number, number];
}

export function crearMontana(
  canvas: HTMLCanvasElement,
  caja: HTMLElement,
  opciones: { qMin: number; quieto: boolean; n?: number; nChico?: number },
) {
  const ctx = canvas.getContext("2d");
  let W = 0;
  let H = 0;
  let P: Particula[] = [];
  let ultimo = 0;
  let yaw = 0.3;
  let lugares: [number, number][] = [];
  let clavePila = "";

  function crear() {
    const N = W < 640 ? (opciones.nChico ?? 2200) : (opciones.n ?? 4200);
    const r = azar(9);
    P = [];
    while (P.length < N) {
      const rho = Math.sqrt(r());
      const th = r() * Math.PI * 2;
      const y = r();
      if (y > perfil(rho, th)) continue;
      // El nivel s: la menor altura de montaña (con la misma forma) que todavía contiene el punto.
      let lo = 0;
      let hi = 1;
      for (let k = 0; k < 16; k++) {
        const m = (lo + hi) / 2;
        if (rho <= m && y <= m * perfil(rho / m, th)) hi = m;
        else lo = m;
      }
      P.push({
        x: rho * Math.cos(th),
        z: rho * Math.sin(th),
        y,
        s: hi,
        a: r(),
        b: r(),
        sx: NaN,
        sy: NaN,
        al: 0,
        rango: 0,
      });
    }
    [...P].sort((p, q) => q.s - p.s).forEach((p, i) => (p.rango = i));
    clavePila = "";
  }

  function medir() {
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = caja.clientWidth;
    H = caja.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    crear();
  }
  const observador = new ResizeObserver(medir);
  observador.observe(caja);

  /** Lugares del montón: un cerro bajo que se llena desde abajo. */
  function armarPila(pl: Pila) {
    const clave = [pl.x, pl.y, pl.w, pl.h].map(Math.round).join(",");
    if (clave === clavePila) return;
    clavePila = clave;
    const capacidad = P.filter((p) => p.s > opciones.qMin).length;
    const r = azar(77);
    const pts: [number, number][] = [];
    while (pts.length < capacidad) {
      const u = r() * 2 - 1;
      const v = r();
      if (v > Math.pow(1 - Math.abs(u), 1.3)) continue;
      pts.push([pl.x + (u * pl.w) / 2, pl.y - v * pl.h]);
    }
    lugares = pts.sort((a, b) => b[1] - a[1]);
  }

  return {
    get ancho() {
      return W;
    },
    get alto() {
      return H;
    },
    cuadro(t: number, st: EstadoMontana): Puntos | null {
      if (!ctx || W < 50 || P.length === 0) return null;
      const dt = Math.min(1500, t - (ultimo || t));
      ultimo = t;
      if (!opciones.quieto) yaw += Math.min(64, dt) * 0.00009;
      const g = st.geo;
      const pr = camara(g.cx, g.cy, g.esc, yaw, 0.3, 4.5);
      armarPila(st.pila);
      const kBase = 1 - Math.exp(-dt / 520);
      ctx.clearRect(0, 0, W, H);
      const halo = ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.esc * 1.8);
      halo.addColorStop(0, "rgba(84,132,255,.17)");
      halo.addColorStop(1, "rgba(84,132,255,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      const chico = W < 700;
      for (const p of P) {
        const h = pr(p.x, p.y * g.alto, p.z);
        const fuera = p.s > st.q;
        const entra = st.sube >= p.y * 0.98;
        if (fuera && st.fantasma) {
          ctx.fillStyle = `rgba(190,200,230,${0.07 * h[2]})`;
          ctx.fillRect(h[0] - 0.6, h[1] - 0.6, 1.2, 1.2);
        }
        let tx: number;
        let ty: number;
        let ta: number;
        if (!entra) [tx, ty, ta] = [h[0], -30, 0];
        else if (fuera) {
          const lugar = lugares[p.rango];
          if (lugar) [tx, ty, ta] = [lugar[0], lugar[1], 1];
          else [tx, ty, ta] = [W + 60 + p.a * 200, h[1] - 80 - p.b * 200, 0];
        } else [tx, ty, ta] = [h[0], h[1], 1];
        if (Number.isNaN(p.sx)) {
          p.sx = tx;
          p.sy = entra ? ty : -30;
          p.al = entra ? ta : 0;
        }
        const k = opciones.quieto ? 1 : 1 - Math.pow(1 - kBase, 0.6 + p.a * 0.9);
        const d = Math.hypot(tx - p.sx, ty - p.sy);
        // La arena que sale vuela en arco hacia el montón.
        const arco = d > 30 && fuera ? Math.min(140, d * 0.45) : 0;
        p.sx += (tx - p.sx) * k;
        p.sy += (ty - arco - p.sy) * k;
        p.al += (ta - p.al) * k;
        if (p.al < 0.02) continue;
        const nucleo = !fuera && p.s <= st.qNucleo;
        const f = fuera ? 0.85 : 0.4 + 0.6 * Math.max(0, Math.min(1, (h[2] - 0.82) * 3));
        const a = Math.min(1, p.al * f * 1.15);
        const s = (chico ? 1.8 : 2.2) * (fuera ? 1 : h[2]);
        if (nucleo)
          ctx.fillStyle = `rgba(${Math.round(240 - 130 * st.colores)},${Math.round(243 - 93 * st.colores)},255,${a})`;
        else if (fuera) ctx.fillStyle = `rgba(236,240,248,${a * 0.75})`;
        else ctx.fillStyle = `rgba(240,243,250,${a * 0.9})`;
        ctx.fillRect(p.sx - s / 2, p.sy - s / 2, s, s);
      }
      ctx.globalCompositeOperation = "source-over";
      const cima = pr(0, st.q * g.alto * 0.98, 0);
      const nucleo = pr(0, st.qNucleo * g.alto * 0.45, 0);
      return { cima: [cima[0], cima[1]], nucleo: [nucleo[0], nucleo[1]] };
    },
    reiniciar() {
      for (const p of P) {
        p.sx = NaN;
        p.al = 0;
      }
    },
    destruir() {
      observador.disconnect();
    },
  };
}
