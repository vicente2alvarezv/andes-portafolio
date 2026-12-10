# Decisiones

Las decisiones de cálculo heredadas de Andes Screener (D38 a D40 de su `DECISIONS.md`) siguen vigentes:
modelo de mercado con retornos semanales, covarianzas de Ledoit-Wolf con tope por acción, tres objetivos
de riesgo, CAPM solo hacia atrás y prueba con el último año que el optimizador no ve.

### P1 · Dos sitios: el screener y el optimizador (2026-12-06)

- El optimizador era una pestaña de Andes Screener y quedaba corto: necesita explicar qué hace antes de
  pedir que alguien elija acciones. Pasa a ser un sitio propio, con portada y metodología.
- Andes Screener sigue siendo la fuente de datos: este sitio pide desde su servidor
  `/api/cotizaciones` y `/api/retornos`, valida con Zod y guarda en caché. No duplica el proveedor de
  Yahoo ni las reparaciones de la serie chilena. La URL vive en `ANDES_URL`.
- Si Andes no responde, la portada y la herramienta lo dicen con un estado honesto.

### P2 · La curva de diversificación se calcula, no se simula (2026-12-06)

- Riesgo esperado de un portafolio en partes iguales de n acciones al azar:
  `varianza = promedio de varianzas / n + (1 − 1/n) × promedio de covarianzas`. Es exacto para
  subconjuntos al azar, así que no hace falta sortear carteras ni fijar semillas.
- El piso (`√ promedio de covarianzas`) es el riesgo que comparten todas: el que diversificar no quita.
- Solo entran acciones con dos años completos de historia, para que todas usen las mismas semanas.

### P3 · El ejemplo de la portada no elige empresas (2026-12-06)

- Usa las tres más grandes de cada bolsa por capitalización, con historia suficiente. Así el ejemplo no
  es una selección nuestra ni una sugerencia de compra.

### P4 · Identidad: Cumbre (2026-12-06)

- Se mostraron cuatro direcciones sobre la portada real (Andes Portafolio, Cordada, Cumbre y Balance)
  y se eligió Cumbre: tinta azul profunda, acento ámbar de amanecer y Plus Jakarta Sans en todo.
- El ámbar es solo para lo que se toca; verde y rojo siguen siendo subidas y bajadas.
- Pendiente antes de difundir: revisar marcas parecidas en INAPI y el dominio en NIC Chile.

### P5 · Antes y después, sin otro clic (2026-12-07)

- Al abrir `/portafolio` con dos o más acciones que se pueden optimizar, lo primero bajo el total es la
  comparación: "Tu portafolio" (pesos según los montos; partes iguales si no hay montos) frente a
  "Optimizado" (objetivo por defecto: menos riesgo propio). Ya no existe el botón "Optimizar
  portafolio": el resultado era lo que la gente venía a ver y quedaba escondido.
- Es el mismo `PortafolioOptimizado` (objetivos, tope por acción, prueba del último año, "Guardar como
  otro portafolio"), reordenado: las cuatro medidas de `medir` como antes → después, los pesos con una
  transición desde los actuales hasta los optimizados, el gráfico diario de las dos mezclas y la prueba.
- CMF: solo pasado, siempre contra la mezcla actual o partes iguales, "No es una recomendación" en el
  encabezado y sin proyecciones. El gráfico diario usa los pesos de hoy hacia atrás (dentro de la
  muestra) y lo dice; la prueba sin mirar el futuro sigue siendo "¿Habría funcionado?".
- La portada muestra lo mismo en chico: partes iguales → optimizado por empresa, con el ejemplo real que
  ya calculaba (P3). La barra ámbar parte del largo de partes iguales y llega a la propuesta.

### P6 · Gráficos diarios propios, en SVG (2026-12-07)

- Velas o barras OHLC con volumen, una tarjeta por acción y los mismos controles para todas (periodo
  1M, 3M, 6M, 1A y tipo). En pantallas grandes es una grilla; en el celular, tarjetas que se deslizan de
  lado con el pulgar (sin depender del hover: se toca un día para verlo).
- Se evaluó TradingView Lightweight Charts (Apache-2.0, gratis). Se prefirió SVG propio: son varios
  gráficos chicos a la vez (un canvas y un logo de atribución por cada uno), el día "solo cierre" se
  dibuja directo, no suma dependencia ni peso al bundle y el código se puede explicar en una entrevista.
  Cada gráfico son seis trazos (`path`) aunque tenga 250 velas.
- Si Andes manda `apertura`, `maximo` y `minimo` en `null`, ese día se dibuja como una raya en el
  cierre. No se completa con el cierre anterior ni con nada.

### P7 · Las velas de todas las acciones viajan juntas (2026-12-07)

- `/api/velas` de Cumbre pide a Andes las velas de un año (372 días) de las ~131 acciones y del dólar,
  ocho a la vez, guarda cada una una hora (`"use cache: remote"`) y responde un solo paquete con fechas
  comunes. La CDN lo guarda 30 minutos.
- Por qué todas: pedir solo las del portafolio le diría al servidor qué eligió cada persona, y eso rompe
  la regla de privacidad (y su prueba). Es lo mismo que ya se hace con `/api/retornos`.
- Costo: ~1 MB sin comprimir, ~400 KB con gzip (menos con brotli). Para bajarlo: precios redondeados
  (pesos enteros sobre $1.000, centavos bajo eso; error < 0,05%) y volumen con cuatro cifras y una
  escala por acción. Se pide solo cuando el portafolio tiene acciones, después de mostrar la página.
- Si una acción no responde queda fuera (y su tarjeta lo dice); si no responde el dólar, falla todo con
  un mensaje y "Reintentar". Mejora posible: que Andes entregue todas las velas en una sola ruta.

### P8 · El portafolio en barras de cierre a cierre (2026-12-07)

- Valor diario en pesos de comprar al cierre del primer día del periodo y no rebalancear (comprar y
  mantener): es lo que vive quien invierte, y no requiere suponer una frecuencia de rebalanceo.
- Acciones de EE.UU. en pesos con el dólar observado del mismo día. El día en que una bolsa no abrió,
  sus acciones valen su último cierre (y el dólar, el último conocido).
- El máximo y el mínimo de un portafolio no son la suma ponderada de los de cada acción: esa suma es
  solo una cota (cada una toca su máximo a distinta hora, y Santiago y Nueva York no abren juntas). No se
  muestran.
- La apertura ponderada sí se calcula (`velasPortafolio`), pero queda vacía cada vez que a una acción le
  falta la suya: con datos reales eso pasaba en muchos días y el gráfico salía cortado. Por eso se dibuja
  cada barra del cierre anterior al cierre del día: los dos datos son reales todos los días, el color
  dice si subió o bajó, y la leyenda muestra solo el cierre.
- Todo es puro en `src/lib/calculos/velas.ts`, con pruebas de feriados, velas sin OHLC, dólar y pesos.

## P9. Cuánto tiene cada persona: pesos o acciones, y precio de compra opcional (2026-12-07)

La persona vio que "perdía plata" en el gráfico de las mezclas, pero había comprado hoy, después de
la caída. Cumbre no sabía cuándo compró.

- Cada inversión puede anotarse en pesos o en número de acciones (con decimales), y con un precio de
  compra opcional en la moneda de la acción. Todo es opcional y lo guardado antes sigue valiendo.
- Sin precio de compra, el monto en pesos es lo que tiene hoy (como antes). Con precio de compra, es
  lo que invirtió, y hoy vale `monto × precio de hoy / precio de compra`. La fila lo dice
  ("sobre los $X que invertiste").
- Lo que pesa en la mezcla y en el optimizador es el valor de hoy (`valorHoy` en
  `src/lib/calculos/posiciones.ts`), redondeado a mil pesos para no recalcular con cada precio.
- La ganancia desde la compra de las acciones de EE.UU. se mide en dólares y se pasa a pesos con el
  dólar de hoy, porque no sabemos a qué dólar compró. Se dice en la página.
- Los campos aceptan coma o punto decimal y puntos de miles (`leerNumero`). Usan `inputMode="decimal"`,
  porque el teclado `numeric` del iPhone no tiene coma.
- El gráfico de las dos mezclas dice "Si hubieras puesto tus $X el …": es un ejercicio con el pasado,
  no lo que ganó o perdió la persona. Cada tarjeta diaria marca su precio de compra.

## P10. La portada muestra el caso real como dos gráficos: antes y después (2026-12-07)

La persona pidió que la portada se entendiera de un vistazo: en vez de barras "17% → 25%", los dos
gráficos lado a lado y cuánto rindió cada uno.

- La tarjeta de la portada (`AntesDespues`) muestra $1.000.000 en las seis empresas del ejemplo (P3),
  repartido en partes iguales ("Antes") y optimizado ("Después"), día a día durante el último año, con
  el valor final, el cambio, el riesgo propio y la peor caída de cada uno.
- El reparto optimizado es el de la prueba fuera de muestra: se calcula solo con los datos hasta hace
  un año (`probarUltimoAño`, que ahora devuelve esos `pesos`) y no se toca después. Usar el reparto de
  hoy hacia atrás se vería mejor de lo que fue: sería trampa.
- Se compra el primer día después del corte y se mantiene (`calcularRecorrido` en
  `src/lib/calculos/recorrido.ts`, sobre `velasPortafolio`). El servidor pide las velas solo de esas
  seis acciones: es un ejemplo público, no el portafolio de nadie (`obtenerPaqueteVelas(soloEstas)`).
- La frase de resultado es honesta en las dos direcciones: si el optimizado rindió menos, dice cuánto
  menos; el riesgo propio se menciona solo si bajó medio punto o más. Al lado se dice que Cumbre no busca
  ganarle al mercado y que lo pasado no asegura lo que viene (regla 2). Con los datos del 7 dic 2026
  rindieron casi igual (+15,6% y +14,9%).
- La sección del ejemplo pasó a tres pasos (cuánto a cada una, qué pasó después en un gráfico grande
  que se recorre, el riesgo medido). La tabla muestra el reparto de hace un año y el de hoy, para que
  no se confundan.
- Sin velas, la portada vuelve a la vista anterior (barras y prueba semanal).

## P11. "Hoy, en vivo" en Mi portafolio, ampliable a pantalla completa (2026-12-07)

La persona pidió algo como TradingView: que los valores se muevan y que el portafolio de hoy y el
optimizado se vean grandes al apretar.

- No hay precios segundo a segundo gratis: Yahoo llega con unos 20 minutos de retraso en Chile y
  Andes renueva cada 2 o 3 minutos con la bolsa abierta (`refresco` en su `definiciones.ts`). Desde
  el 2026-12-08 el panel pide `fresco=1` a Andes: con la bolsa abierta renueva cada 5 s EE.UU. (Yahoo
  lo da al momento) y cada 15 s Chile; con la bolsa cerrada o si Yahoo falla, lo normal. Un precio
  por segundo necesitaría un proveedor pagado (regla 3). Lo que sí se hace: se pregunta cada 5 s con
  la bolsa en movimiento y cada 30 s sin movimiento (`pausaSegundos` en `useEnVivo.ts`). Historia:
  cada 30 s siempre; el 2026-12-08 la persona pidió cada segundo, y ese mismo día pidió cada 5 s,
  porque Andes no renueva más seguido y cada consulta gasta pedidos de Vercel. `/api/cotizaciones` se guarda 2 s en la CDN y
  `obtenerAccionesAlMinuto` 5 s en el servidor: con mucha gente mirando, Cumbre le pregunta a Andes a
  lo más una vez cada 5 s, y un precio nuevo se ve a los pocos segundos de que Andes lo tiene. Solo
  se guarda y se redibuja si llegó algo nuevo. Cada cifra se enciende en verde o rojo cuando llega
  un precio nuevo. Nunca se dibuja un punto que no llegó. Costo: cada pestaña abierta con la bolsa
  en movimiento son ~720 pedidos por hora a la CDN de Vercel (gratis hasta su límite mensual).
- Los mismos precios de ahora mueven toda la página, no solo el panel (2026-12-08: la persona vio que
  la lista y los gráficos día a día no cambiaban). La consulta vive en `MisInversiones` y llega al
  panel por `EnVivoContexto`. La lista y el resumen usan el precio de ahora. `velasConHoy` (en
  `en-vivo.ts`) arma la vela de hoy de cada acción con el precio de ahora: pisa el cierre y estira
  el máximo o mínimo si el paquete ya trae hoy, o agrega el día solo con el cierre. Un precio entra
  solo si su cierre anterior calza (±0,5%) con el último cierre del paquete antes de hoy; si no, es
  de la jornada anterior y no se anota como de hoy. El optimizado y el panel parten de lo que valía
  al abrir la página, para no contar dos veces lo que se movió ni recalcular con cada precio.
- `/api/cotizaciones` manda todas las acciones, como `/api/velas` (regla 4 y P7). Las fotos del día
  se guardan solo con las acciones del portafolio, en `localStorage` (`cumbre:en-vivo`), para que el
  gráfico de hoy no parta de cero al volver.
- Los dos parten del mismo monto al cierre anterior: lo de la persona son sus acciones (fijadas con
  los precios de la primera respuesta) y el optimizado es ese mismo monto repartido con los pesos
  optimizados (`serieEnVivo` en `src/lib/calculos/en-vivo.ts`).
- "Ampliar" abre un `<dialog>` a pantalla completa (Esc o la X lo cierran) con Hoy, 1M, 3M, 6M y 1A,
  el gráfico grande y la lista de acciones con su precio y variación de hoy.
- El indicador dice "En vivo" solo si el último precio tiene menos de 45 minutos; si no, "Bolsa sin
  movimiento", con la hora del último precio.
- Pendiente: un gráfico de hoy completo desde la apertura necesita precios intradía. Habría que
  pedirle a Andes una ruta con todas las acciones cada 5 minutos (ver PLAN.md).

## P12. Fondos mutuos chilenos en el portafolio (2026-12-08)

La persona pidió poder combinar en Cumbre los fondos mutuos que muestra Andes.

- Datos: `GET /api/fondos/series` de Andes (D50), con todos los fondos juntos, como las acciones, para
  que el servidor no sepa cuáles mira cada persona (regla 4). Cumbre lo valida con Zod, lo guarda un
  día y lo entrega en `/api/fondos`. El navegador lo pide recién cuando la persona busca, tiene un fondo
  o llega con `?agregar=fondo:RUN`.
- Un fondo es una inversión más, con clave `fondo:RUN`. Su "precio" es el valor cuota; se anota en
  pesos o en cuotas, con precio de compra opcional, como una acción.
- Optimizador: sus retornos semanales (netos de costos) se suman a los de las acciones en las mismas
  semanas, y los fondos en dólares se pasan a pesos. Andes da 53 semanas, así que con un fondo el
  cálculo usa el último año y la prueba con datos no vistos (dos años) no se puede hacer: la página ya
  lo dice. Un fondo no entra a la línea del mercado (CAPM), porque no tiene una sola bolsa.
- Gráficos diarios: el valor cuota entra al paquete de velas solo con el cierre, así que se dibuja como
  línea. En "Hoy, en vivo" un fondo no se mueve durante el día (tiene un valor al día).
- Cada tarjeta de fondo muestra sus cinco mayores acciones según la última cartera en la CMF y enlaza a
  su ficha en Andes, donde están los bonos, los depósitos y los otros fondos.
- Nombres: el largo sin "Fondo mutuo" (`Banchile Selección Acciones Chilenas`), porque el corto de la
  AAFM viene abreviado. El buscador acepta varias palabras en cualquier orden.

## P13. Cada gráfico de Mi portafolio se abre a pantalla completa (2026-12-08)

A la persona los gráficos le parecían chicos: pidió poder apretar cada acción y el portafolio para
verlos en toda la página, con detalle, como en TradingView.

- `PantallaCompleta` es un botón que abre un `<dialog>` modal (Esc o la X lo cierran). El contenido se
  arma recién al abrir. Lo usan cada tarjeta de "Tus acciones, día a día" (botón con ícono) y "Las dos
  mezclas" (botón "Ampliar").
- Una acción en grande: precio grande con su cambio en el periodo, periodo y tipo propios, botones para
  pasar a las otras acciones del portafolio sin cerrar, el gráfico a más de media pantalla y abajo
  máximo, mínimo, cambio, peor caída y volumen promedio del periodo.
- `GraficoVelas` tiene un modo `grande`: más líneas de guía, cinco fechas a lo largo del eje (tres en
  el celular), y una cruz que sigue el dedo con el precio a esa altura y la fecha del día marcado.
- Las dos mezclas en grande van una bajo la otra, con la misma escala y la misma fecha marcada.
- Los gráficos chicos crecieron un poco (de `h-44`/`h-40` a `h-52`).

## P14. La portada es un video de la montaña de arena, y todo el sitio pasa a negro (2026-12-08)

Después de siete rondas de prototipos, la persona eligió "Erosión E2": el riesgo como una montaña de
partículas que pierde arena al sumar empresas, contado como un video con capítulos. Pidió aplicarlo en
la portada y que el resto del sitio, gráficos incluidos, se vea igual.

- `PeliculaRiesgo` (cliente) y `montana.ts` (canvas propio, sin librerías). Cinco capítulos: esto es el
  riesgo, tiene dos partes, cada empresa se lleva arena, lo azul se queda, y Cumbre. Corre solo al
  aparecer en pantalla, con tiempo para leer; pausa, barra de capítulos que se toca y flechas. Se eligió
  video en vez de avanzar con el scroll porque en el celular el scroll no se entendía y cada persona lee
  a otra velocidad.
- Datos reales (`lib/pelicula.ts`): la montaña de 1 a 20 empresas es la curva de diversificación de la
  bolsa chilena (P2), promedio de todas las combinaciones; lo azul es la covarianza media (el piso). El
  último capítulo es el ejemplo de la portada (P3) en partes iguales y con Cumbre. Si Cumbre no baja la
  variación total ese día, el capítulo cambia a "menos arena blanca" (riesgo propio): nunca dice algo que
  los datos no muestran.
- Las cifras se dicen en plata: "con $100 millones, tu plata se movía ± $X millones en un año típico".
- Identidad nueva (reemplaza P4): negro `#05060a`, arena blanca, azul hielo `#7ea2ff` para lo que se toca
  y para la mezcla de Cumbre en los gráficos, gris para partes iguales, y Geist en todo. Verde y rojo
  siguen siendo solo subidas y bajadas. Todo sale de los tokens de `globals.css`.
- El caso real antes y después (P10) baja a su propia sección, justo después del video.

## P15. El caso real se elige por cuánto bajó el vaivén, y el video se ordena en dos columnas (2026-12-08)

La persona vio que en el caso real (las 3 más grandes de cada bolsa) el optimizado rendía un poco
menos que partes iguales y bajaba casi nada el riesgo: "así no vamos a lograr que nadie lo use".

- Se miraron las 14.400 combinaciones de 3 + 3 entre las 10 más grandes de cada bolsa, con el año de
  prueba que el cálculo no ve: Cumbre se movió menos en el 80%, tuvo una peor caída más chica en el 71%
  y rindió más en el 58%. Las 3 más grandes eran un caso casi sin nada que optimizar (bancos y
  tecnológicas muy grandes).
- Regla nueva (`lib/ejemplo.ts`): entre las 16 combinaciones de 3 de las 4 más grandes de Chile con 3
  de las 4 más grandes de EE.UU., se muestra la que más bajó la variación en el año de prueba. Se elige
  por lo que Cumbre busca (menos vaivén), nunca por lo que ganó, y la portada dice cómo se eligió y en
  cuántas de las 16 Cumbre también se movió menos. Al 8 dic 2026: Falabella, Santander, SQM, Alphabet,
  Microsoft y Nvidia; variación 18,3% → 15,8% y peor caída −15,5% → −8,9% en el año de prueba.
- El veredicto del caso parte por el vaivén ("el optimizado se movió menos") y después dice cuánto
  terminó, gane o pierda.
- Video: en el computador el texto va a la izquierda (44%) y la montaña a la derecha, más grande; en el
  celular, la montaña se achica lo justo para no tocar nunca el texto. Sin el montón la montaña queda
  centrada en su espacio y se corre suave cuando aparece el montón, para que los dos queden centrados.

## P16. ETFs de EE.UU. en el portafolio (2026-12-10)

La persona buscó los ETFs en que invirtió (el de Nvidia 2x Long) y no estaban: "mucha gente invierte
en ETFs".

- Andes agregó 67 ETFs de EE.UU. al mercado `internacional` (su commit ec9573d): índices, sectores,
  dividendos, bonos, materias primas, cripto, países (ECH es Chile), apalancados e inversos. Vienen
  en las mismas rutas y con las mismas claves que las acciones (`internacional:NVDL`), así que entran
  solos al optimizador, a las velas, al CAPM y al panel en vivo.
- Cada fila trae `tipo: "accion" | "etf"`, `sector` ("ETF apalancado", "ETF índice"…) y
  `descripcion` (una frase neutra de qué sigue). Cumbre los lee como opcionales.
- Buscador: encuentra por nombre, símbolo o tipo (`etiquetas` en `buscarAcciones`: "etf",
  "apalancado", "bonos"), y suma el atajo "ETFs". Cada resultado y fila dice "NVDL · ETF apalancado", y la fila muestra la `descripcion`. En los apalancados esa frase dice que en
  varios días el resultado puede alejarse del múltiplo: es una explicación, no un consejo (CMF).
- Ojo con los repartos: los apalancados reparten mucho en diciembre y Yahoo ajusta la historia
  tarde. Una vela o una semana puede mostrar ese salto hasta que Yahoo la ajuste; la vela de hoy no
  se arma si el cierre anterior no calza (`velasConHoy`).
- METU y MSTU tienen menos de un año en `/api/retornos`: el cálculo los deja fuera y lo dice.
- `/api/fondos/series` espera hasta 60 s: con la caché fría, Andes a veces pasa de 25 s.
