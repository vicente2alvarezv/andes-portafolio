# Cumbre — contexto del proyecto

Lee este archivo entero antes de tocar algo. Después lee `PLAN.md` (alcance y pendientes) y
`DECISIONS.md` (por qué el código es como es). Si algo aquí ya no calza con lo que ves, verifícalo y
corrige este archivo.

## Qué es

**Cumbre** es un sitio para repartir la plata entre acciones de Chile y Estados Unidos con menos riesgo.
La persona elige las empresas y el monto; Cumbre calcula qué parte poner en cada una para bajar el
**riesgo propio** (idiosincrático) de las empresas, con datos reales, y muestra qué habría pasado.

- Es el sitio hermano de **Andes Screener** (qué se movió hoy en la bolsa). Nació el 2026-12-06 como la
  pestaña "Mis inversiones" de Andes y se separó porque necesitaba explicar qué hace.
- Es un proyecto de portafolio para entrevistas de trabajo (fintech, banca, IA): tiene que verse y
  funcionar como un producto serio, y el código tiene que poder explicarse.
- Concepto clave: diversificar baja el riesgo propio de cada empresa, **no** el riesgo del mercado
  (sistemático). La persona una vez dijo "sesgo sistemático": el término correcto es riesgo sistemático, y
  ese no se elimina.

## Dónde vive todo

| Qué                              | Dónde                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Código de Cumbre (este proyecto) | `C:\Users\vicho\dev\cumbre` (fuera de OneDrive a propósito: OneDrive rompe `node_modules`)                                                |
| Repositorio                      | `github.com/vicente2alvarezv/andes-portafolio` (público, rama `main`)                                                                     |
| Sitio publicado                  | <https://andes-portafolio.vercel.app>                                                                                                     |
| Vercel                           | proyecto `andes-portafolio`, equipo "Reventa" (`team_PRgjfRY5CgjZFhGbsaRUriLu`)                                                           |
| Andes Screener publicado         | <https://andes-screener.vercel.app>                                                                                                       |
| Código de Andes                  | `C:\Users\vicho\dev\andes-screener` (repo `vicente2alvarezv/andes-screener`). Lo trabaja el proyecto **Screener** de Claude Code, no este |

Cada push a `main` publica en Vercel en un par de minutos. **Publica sin pedir permiso** (la persona lo
pidió el 2026-12-08, para Cumbre y Andes: "no me vas a preguntar nunca más si necesitas publicar
algo"). Antes de cada push: `git fetch`, revisa que no choques con commits de otras sesiones y que
pasen `pnpm.cmd check`, el build y las pruebas e2e. Después, prueba el sitio publicado y di en el
punteo que quedó publicado. Nunca preguntes "¿lo publico?".

## Herramientas en este PC (no están en el PATH)

- Git: `C:\Users\vicho\AppData\Local\GitHubDesktop\app-3.6.11\resources\app\git\cmd\git.exe`
  (si cambia la versión de GitHub Desktop, busca `app-*`). Las credenciales de GitHub ya están guardadas.
- Node 24 y pnpm: `C:\Users\vicho\dev\tools\node24`. En PowerShell: `$env:PATH="C:\Users\vicho\dev\tools\node24;$env:PATH"`
  y usa `pnpm.cmd`.
- La shell es PowerShell 5.1. Los comandos muy largos fallan (ENAMETOOLONG): escribe archivos grandes con
  la herramienta de escritura y los scripts de edición en un `.mjs`. Lee y escribe archivos en UTF-8 (en
  PowerShell 5.1, `Get-Content -Raw` sin `-Encoding UTF8` rompe las tildes).
- Puertos locales: Cumbre en **3190**, Andes en 3187 (así dos sesiones no chocan).

## Datos: el contrato con Andes Screener

Cumbre no consulta a Yahoo ni a ningún proveedor: todo viene de la API pública de Andes desde el
servidor (`src/lib/andes.ts`, base en `ANDES_URL`, por defecto el sitio publicado), validado con Zod y
guardado con `"use cache: remote"` + `cacheLife`. Rutas disponibles (sin clave):

- `GET /api/cotizaciones?mercado=chile|internacional&periodo=1D` → `filas[]` con `ticker`, `simbolo`,
  `nombre`, `nombreCorto`, `sector`, `precio`, `variacion`, `aproximada`, `motivo`, `capitalizacion`; más
  `indicadores[]` (`usdclp`), `fuente` y `actualizadoEn`. ~29 acciones de Chile (MSCI IPSA) y ~102 de EE.UU.
- `GET /api/retornos` → retornos semanales (viernes a viernes, con dividendos) de ~150 semanas de todas
  las acciones, el dólar, los dos índices y las tasas sin riesgo. Claves `chile:TICKER` /
  `internacional:TICKER`. Es la base del optimizador y del CAPM.
- `GET /api/velas?mercado=chile&accion=SQM-B&dias=365` (hasta 730) → velas diarias `fecha`, `apertura`,
  `maximo`, `minimo`, `cierre`, `volumen`, `aproximada`, ajustadas por dividendos. Si la barra de Yahoo es
  incoherente o el día se armó con datos intradía, `apertura`/`maximo`/`minimo` vienen en `null`: dibuja
  solo el cierre, nunca los inventes. `GET /api/velas?serie=usdclp&dias=365` da el dólar diario en pesos
  (para pasar a pesos las acciones de EE.UU.; su volumen es 0).
- `GET /api/historia?mercado=chile&accion=TICKER` → cierres de 90 días (lo usa la ficha de Andes).
- `GET /api/fondos/series` → todos los fondos mutuos chilenos (~425): `dias` y `valores` (valor cuota
  diario del último año), `viernes` y `retornos` (53 semanas, netos de costos, alineadas con
  `/api/retornos`), `moneda` y `cartera` (acciones que Andes cotiza, en % del fondo). Contrato en el
  D50 de Andes y en el P12 de aquí. Clave en Cumbre: `fondo:RUN`.

Las acciones nuevas (Anthropic `ANT`, SpaceX `SPCX`) tienen menos de un año de historia: el cálculo las
deja fuera y lo dice.

## Sincronización con el proyecto Screener

- Cambios en Andes (nuevas rutas o campos, arreglos de datos) se hacen en el proyecto Screener. Si
  Cumbre necesita algo de Andes, escríbele a la sesión de Screener (SendMessage) con el contrato exacto
  que necesitas (ruta, parámetros, forma de la respuesta y por qué). Si no hay una sesión abierta, dile a
  la persona qué pedir allá.
- Las rutas de arriba son un contrato: Andes no las cambia sin avisar, y Cumbre no depende de campos que
  no estén en el esquema Zod.
- Andes manda gente aquí: su menú "Inversiones" y la tecla M abren `/portafolio`, `/mis-inversiones`
  redirige a `/portafolio` y el botón de cada ficha abre `/portafolio?agregar=chile:TICKER` (la acción
  queda en el portafolio activo). No rompas esas tres entradas.
- Cuando termines algo que el otro proyecto debería saber, déjalo en `DECISIONS.md` y avísale.

## Reglas que no se negocian

1. **Nunca inventes datos.** Ningún precio, retorno ni cifra de ejemplo en producción. Si la fuente no
   responde, la página lo dice ("Los datos de Andes Screener no respondieron…"). Los datos de prueba
   (mocks) solo viven en `tests/`.
2. **No es asesoría de inversión (CMF, Ley 21.521 y NCG 502).** Solo se reparte entre lo que la persona
   eligió, solo se mira el pasado, siempre se compara con partes iguales, y nunca se dice qué comprar o
   vender ni se proyecta una rentabilidad. Nada de "máximo retorno" ni del retorno esperado del CAPM.
3. **Costo cero.** Nada que requiera pagar o crear cuentas sin preguntar. La API de Claude cuesta: si
   alguna idea la necesita, dilo antes.
4. **Privacidad.** Los portafolios viven en `localStorage` (clave `andes:portafolios`). El servidor
   envía los retornos de todas las acciones y el cálculo corre en el navegador: la lista de cada persona
   nunca viaja al servidor (hay una prueba que lo verifica).
5. Verde = sube y rojo = baja, siempre; nunca como único indicador (el signo siempre se ve).
6. Ninguna clave en el código ni en el repo: variables de entorno documentadas en `.env.example`.
7. El correo y los datos personales de la persona no salen a servicios externos. Usa lenguaje neutro
   (ellos/elles o sin pronombre) al referirte a la persona.

## Diseño (congelado: la persona eligió el estilo "Erosión" el 2026-12-08, P14)

- Negro profundo (`--bg` #05060a), arena blanca y azul hielo (`--accent` #7ea2ff) para lo que se toca y
  para la mezcla de Cumbre en los gráficos; gris para partes iguales. Geist en todo, títulos con la
  utilidad `titulo`. Tokens en `src/app/globals.css`. No cambies la identidad sin que la persona lo pida.
- La portada es un video de la montaña de arena (`PeliculaRiesgo`): no lo cambies por algo que avance con
  el scroll (en el celular no se entendía).
- Celular primero: la mayoría entra desde el teléfono. Nada depende del hover, botones de 44 px o más,
  cero desplazamiento lateral entre 320 y 1440 px.
- Para decisiones visuales nuevas, decide tú y aplica (ver "Cómo trabajar con la persona"). Entrega
  siempre con capturas a 390 px y 1440 px.

## Cómo trabajar con la persona

- No es técnica y muchas veces revisa desde el celular. Escríbele en español de Chile, con tuteo, corto
  y sin jerga: qué cambió y dónde se ve. Lo técnico va en el código y los commits.
- Le gusta que se avance con iniciativa ("cookea"), pero pregunta antes de borrar datos, pagar o crear
  cuentas.
- **Aplica los cambios sin preguntar** (lo pidió el 2026-12-07, para Cumbre y Andes): si pide o comenta
  algo, hazlo. Esto reemplaza mostrar alternativas antes de decidir, salvo que de verdad no se pueda
  decidir sin ella.
- **Publica sin preguntar** (lo pidió el 2026-12-08, para Cumbre y Andes): con las pruebas en verde,
  haz push a `main`, revisa el sitio publicado y cuéntalo en el punteo. No preguntes "¿lo publico?".
- **Al terminar, un punteo específico de todo lo que cambiaste**: qué y dónde se ve, y qué no quedó
  hecho o probado.
- **Antes de trabajar, revisa lo que cambiaron otras sesiones**: `git fetch` y `git log` aquí y en
  `C:\Users\vicho\dev\andes-screener`, más el sitio publicado. Un cambio en Andes puede cambiar lo que
  muestra Cumbre (pasó con las velas chilenas, que ahora llegan solo con el cierre).
- Manda capturas con SendUserFile. Di con honestidad qué quedó probado y qué no.

## Código

- `src/app/`: portada (`page.tsx`), herramienta (`portafolio/`), metodología, `api/retornos` y
  `api/velas` (proxies que mandan los datos de todas las acciones juntos, por privacidad: P7).
- `src/lib/andes.ts`: cliente de la API de Andes. `src/lib/ejemplo.ts` y `src/lib/portada.ts`: cálculos
  de la portada. `src/lib/calculos/`: `cartera.ts` (regresión, Ledoit-Wolf, mínima varianza, riesgo
  parejo), `analisis-inversiones.ts` (preparar cartera, optimizar, medir, prueba del último año, CAPM),
  `diversificacion.ts` (curva exacta), `velas.ts` (paquete de velas, periodos y valor diario del
  portafolio en pesos: P8).
- `src/components/inversiones/`: la herramienta (guía, portafolios, antes y después, gráficos diarios
  en SVG propio, CAPM, prueba).
- Nombres del dominio en español; Next.js 16 con Cache Components (lee `node_modules/next/dist/docs/`
  antes de usar una API de memoria); TypeScript estricto; Tailwind 4.

## Verificación antes de cada entrega

```powershell
pnpm.cmd check                      # typecheck, lint, formato y pruebas unitarias
pnpm.cmd build
# en otra ventana: node node_modules/next/dist/bin/next start -p 3190
$env:E2E_BASE_URL="http://localhost:3190"; pnpm.cmd exec playwright test
```

Después de publicar, corre las pruebas e2e contra <https://andes-portafolio.vercel.app> y mira el sitio
real: lo local no garantiza producción. Commits en inglés (Conventional Commits) terminados en
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
