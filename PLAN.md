# Plan: sitio de optimización de portafolios

Sitio hermano de Andes Screener. El screener muestra qué se movió en la bolsa; este sitio ayuda a repartir
la plata entre las acciones que la persona elige. Nombre de trabajo: se elige entre las propuestas de
diseño (ver `src/config/estilos.ts`).

## Qué problema resuelve y para quién

- Personas que tienen o quieren tener acciones de Chile y EE.UU., sin formación financiera.
- El dolor: no saber cuánto poner en cada empresa. Lo habitual es repartir a ojo o en partes iguales, y
  una sola caída fuerte arrastra todo.
- La respuesta: la persona elige las empresas y el monto. El sitio calcula proporciones que bajan el
  **riesgo propio** de cada empresa, con datos reales, y muestra qué habría pasado.

## Idea que explica la portada

El riesgo de una acción tiene dos partes:

1. **Riesgo del mercado (sistemático):** cuando cae toda la bolsa, caen casi todas. Diversificar no lo
   elimina; solo se elige cuánto exponerse.
2. **Riesgo propio (idiosincrático):** lo que le pasa solo a esa empresa. Este sí se reduce repartiendo
   bien.

La portada lo muestra con la curva de diversificación calculada con datos reales: el riesgo baja al sumar
empresas y se aplana en el piso del mercado. Después, un ejemplo real con las empresas más grandes de
cada bolsa: partes iguales frente a lo que propone el optimizador.

## Riesgos que cambian el diseño

- **Asesoría de inversión (CMF, Ley 21.521 y NCG 502):** recomendar qué comprar o proyectar retornos es
  asesoría. El sitio solo reparte entre lo que la persona eligió, mira el pasado y lo dice en cada
  resultado. Sin "compra", "vende", ni retornos esperados.
- **Datos:** vienen de la API pública de Andes Screener (Yahoo Finance detrás, fuente no oficial, con
  retraso). Si Andes no responde, el sitio lo dice; nunca inventa cifras.
- **Privacidad:** los portafolios viven en `localStorage`. El servidor envía los retornos de todas las
  acciones y el navegador calcula: nadie sabe qué eligió cada persona.
- **Cambio de dominio:** quien ya armó un portafolio en Andes Screener lo tiene en otro dominio. Pendiente
  llevarlo al abrir el enlace (ver pendientes).

## Milestones

- **M1 (este paso):** portada con explicación y ejemplo real, herramienta completa (guía, portafolios,
  optimizador, CAPM), metodología. Cuatro direcciones visuales para elegir.
- **M2:** aplicar el diseño elegido, publicar en Vercel y cambiar "Mis inversiones" de Andes Screener
  para que lleve a este sitio.
- **M3:** traspaso de portafolios desde Andes Screener, imagen para compartir, instalable en el celular.

## Pendientes explícitos

- Elegir nombre y dirección visual.
- Crear el repositorio y el proyecto en Vercel (con confirmación).
- En Andes Screener: el menú "Inversiones" pasa a ser un enlace a este sitio.
- Traspasar portafolios guardados en Andes Screener.
- Revisión legal de los textos antes de difundir.
