# Andes Portafolio (nombre de trabajo)

Sitio hermano de Andes Screener para repartir un portafolio con menos riesgo propio. Lee `PLAN.md`
y `DECISIONS.md` antes de cambiar algo.

- Interfaz en español de Chile, con tuteo. Nombres del dominio en español; commits en inglés
  (Conventional Commits).
- Nunca inventes datos: todo viene de la API de Andes Screener (`ANDES_URL`), validado con Zod. Si no
  responde, se dice.
- Nunca recomendar qué comprar ni proyectar retornos (CMF). Solo se reparte entre lo que la persona
  eligió y se mira el pasado.
- Verde y rojo son solo subidas y bajadas; el acento (`primary`) es lo que se puede tocar.
- Next.js 16 con Cache Components: lee `node_modules/next/dist/docs/` antes de usar una API de memoria.
