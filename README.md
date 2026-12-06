# Cumbre

**Reparte tu plata para que una caída no se lleve todo.** Eliges acciones de Chile y Estados Unidos y
cuánto invertir; Cumbre calcula qué parte poner en cada una para bajar el riesgo propio de las empresas,
con datos reales y sin recomendar qué comprar.

Sitio: <https://andes-portafolio.vercel.app> · Sitio hermano: [Andes Screener](https://andes-screener.vercel.app)

## Qué hace

- **Explica el riesgo con datos reales.** La portada muestra la curva de diversificación de la bolsa
  chilena y de EE.UU.: el riesgo de un portafolio en partes iguales baja al sumar empresas y se aplana
  en el piso del mercado (riesgo sistemático), que no se puede diversificar.
- **Un ejemplo real**: las tres empresas más grandes de cada bolsa, repartidas en partes iguales y con
  el optimizador, más una prueba con el último año que el cálculo no vio.
- **La herramienta**: guía en tres pasos, varios portafolios, tres objetivos de riesgo (riesgo propio,
  mínima varianza y riesgo parejo) y el CAPM mirando hacia atrás (beta, línea del mercado y alfa de
  Jensen).

## Cómo funciona

| Pieza       | Detalle                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------- |
| Datos       | API de Andes Screener (`/api/cotizaciones`, `/api/retornos`), validada con Zod y en caché   |
| Modelo      | Retornos semanales con dividendos en pesos; modelo de mercado con las dos bolsas y el dólar |
| Optimizador | Covarianzas de Ledoit-Wolf, gradiente proyectado con tope por acción                        |
| Curva       | Fórmula exacta `V/n + (1 − 1/n)·C` sobre todas las combinaciones posibles                   |
| Privacidad  | Los portafolios viven en `localStorage`; el cálculo corre en el navegador                   |

Las decisiones están en [`DECISIONS.md`](DECISIONS.md) y el alcance en [`PLAN.md`](PLAN.md).

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript estricto · Tailwind CSS 4 · Zod · Vitest ·
Playwright · Vercel.

## Correrlo localmente

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm check        # typecheck, lint, formato y pruebas unitarias
pnpm build && PORT=3190 pnpm test:e2e
```

`ANDES_URL` (opcional, ver `.env.example`) cambia la fuente de datos.

---

Información referencial con fines educativos. No constituye recomendación ni asesoría de inversión.
