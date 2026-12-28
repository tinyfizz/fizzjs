# Plantillas y pruebas de juegos

Elige un juego y abre Código para ver el código. Copia la escena junto con `stage.mjs` + `messages.mjs`, salvo en el juego de toques. La mascota y el personaje necesitan `buddy.mjs` y `@tinyfizz/fizzjs-rig`. Moda usa `@tinyfizz/fizzjs-motion`. El personaje funciona localmente y admite listas de acciones generadas por IA mediante `setSequence`.

Los diez juegos conservan el progreso al cambiar entre inglés, chino simplificado, japonés, coreano, español y portugués de Brasil.

`createGameScene(app, 'es')` · `game.setLocale('es')`

| Probar 10 juegos | ID |
| --- | --- |
| [Toques](../starters/?game=tap-game) | `tap-game` |
| [Tres en línea](../starters/?game=match-3) | `match-3` |
| [Fusión](../starters/?game=merge) | `merge` |
| [Incremental](../starters/?game=idle) | `idle` |
| [Carrera](../starters/?game=runner) | `runner` |
| [Mascota virtual](../starters/?game=virtual-pet) | `virtual-pet` |
| [Moda](../starters/?game=dress-up) | `dress-up` |
| [Memoria](../starters/?game=cards) | `cards` |
| [Tarjeta de gustos](../starters/?game=interest-card) | `interest-card` |
| [Personaje interactivo](../starters/?game=character) | `character` |

`game.reset()` cancela los gestos activos. Volver a montar la escena tras `app.mount(null)` restablece los temporizadores y el ajuste de pantalla. Prueba el cambio a mitad de turno y comprueba el HUD tras cada acción.

## Pruebas automáticas

Tras instalar las dependencias, ejecuta estos comandos en el repositorio para comprobar un juego, los diez y los recursos de IA. Pasa tu propia función de creación de escena a `acceptGame` y verifica los cambios en la puntuación o el tablero.

```sh
npm run check:games -- merge
npm run check:games
npm run check:ai
npm run --silent check:games -- merge --json
```

Un toque en 750 ms mantiene el combo. Cada tercer acierto suma 10 puntos tras aplicar el multiplicador. El arrastre y el ajuste respetan la escala y la rotación anidadas. Al reiniciar se cancelan los toques. Se comprueban 50 reinicios, cinco recreaciones de escena y la eliminación de suscripciones.

## Cómo corregir fallos

- El toque no responde — comprueba el centro del objetivo y si el HUD intercepta eventos.
- El HUD se superpone — usa `SafeBox2D` en `scene.hud` y prueba en una pantalla estrecha.
- Se ejecuta una acción anterior — cancela el temporizador, reinicia al fallar una pareja y espera 700 ms.
- La repetición cambia — usa `app.rng`, aísla la partida guardada y compara la primera diferencia.

[Probar 10 juegos](../starters/) · [Código de las plantillas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [Pruebas automáticas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [Solución de problemas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md)

## Pruebas de rendimiento

Mide los diez juegos, 1000 nodos, 100 celdas, 500 partículas y grupos de 20 y 100 personajes animados. Node registra el primer fotograma, P50, P95, P99 y las operaciones de Canvas. Compara los tiempos en el mismo equipo.

```sh
npm run benchmark -- --output before.json
npm run benchmark -- --compare before.json --output after.json
npm run check:perf
npm run perf:trend -- before.json after.json
npx --no-install playwright-core install chromium
npm run test:browser
npm run test:consumer-browser
```

Antes de cada uno de los 50 reinicios, cambia el estado y comprueba que un solo toque lo restaura. Tras instalar Chromium, ejecuta `npm run test:acceptance-faults` para detectar entradas bloqueadas, partículas ausentes y animaciones congeladas. Un lienzo horizontal de 844 × 310 permite verificar áreas seguras y controles del HUD.

Compara las medianas de cinco pruebas en el mismo equipo. Tanto al recrear la escena como al volver a montarla, el crecimiento máximo del heap tras 48 ciclos y GC forzada es de 2 MiB por prueba. Chromium comprueba seis idiomas, tabletas, orientación horizontal, resultados y cuatro cargas con CPU ralentizada 4×. Mide también en un teléfono real.

[Medir intervalos en el navegador](../starters/?perf=1&game=virtual-pet&lang=es)

Se omiten 60 intervalos y se guardan 300 muestras en JSON. La medición se reinicia al cambiar el tamaño o el idioma, o al ocultar la pestaña. [Método y resultados de referencia](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
