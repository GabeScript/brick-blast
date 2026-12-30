# Brick Blast

Juego web de bolas contra ladrillos, pensado para iPhone. Funciona sin internet una vez instalado.

**Jugar:** https://gabescript.github.io/brick-blast/

En el iPhone: abre el enlace en Safari, toca **Compartir → Añadir a pantalla de inicio** y juega desde ese icono.

## Carpetas

- `juego/`: el juego completo (es lo único que se publica)
- `capturas/`: capturas e ideas; no se suben a GitHub
- `tests/`: pruebas de reglas y guardado (`npm test`) y un bot que mide la dificultad (`node tests/bot.mjs 1 20 infinito`)

Cada `git push` a `main` ejecuta las pruebas y publica la nueva versión.
