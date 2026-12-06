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
