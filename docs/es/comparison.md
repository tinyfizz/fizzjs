# Comparativa de motores

Los tamaños son aproximados y dependen de la compilación y de los módulos incluidos.

| Motor | Tamaño | Renderizado | Zero-DOM | Uso recomendado |
| --- | --- | --- | --- | --- |
| **FizzJS** | ≤ 28 KiB min+gzip | Canvas 2D | ✅ | Juegos casuales multiplataforma |
| KAPLAY | ~60–80 KB min+gzip | WebGL | ❌ DOM | Prototipos ECS |
| Kontra.js | ~5–10 KB min+gzip | Canvas 2D | ❌ DOM | Microjuegos web |
| LeaferJS | ~70 KB+ min+gzip | Canvas 2D | ⚠️ `clip` | Editores y lienzos infinitos |
| LittleJS | ~26–29 KB (2D) / ~165 KB+ (full) min+gzip | WebGL2 + C2D + 3D | ❌ DOM | Juegos web con efectos 3D |

El límite de producción de 28 KiB min+gzip (35 KiB en código sin minificar con gzip) cubre `core + 2d + juice + host/web`. Mide por separado los paquetes opcionales y las imágenes.

## Uso recomendado

El paquete opcional `@tinyfizz/fizzjs-rig` anima sprites por capas o figuras de Canvas 2D. Define los huesos y las animaciones en JavaScript o en un manifiesto de FizzJS. La edición visual de esqueletos y líneas de tiempo y el renderizado 3D requieren herramientas externas. [Animación de personajes 2D](./character-animation.md)

Para cambiar atuendos o animar por fotogramas, usa `Paperdoll2D` o `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Añade estelas y pausas de impacto con `@tinyfizz/fizzjs-effects`.

## Tamaño

Ejecuta `node scripts/check-contracts.mjs` para comprobar los límites de gzip del código sin minificar.

<!-- fizzjs:budgets -->

| FizzJS | Límite gzip (KiB) | Fuente (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

[Primeros pasos](./getting-started.md) · [Arquitectura](./architecture.md)
