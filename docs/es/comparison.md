# Comparativa de motores

Los tamaños son aproximados y dependen de la compilación y de los módulos incluidos.

| Motor | Tamaño | Renderizado | Zero-DOM | Uso recomendado |
| --- | --- | --- | --- | --- |
| Kontra.js | ~5–15 KB | Canvas 2D | ❌ DOM | Microjuegos web |
| LeaferJS | ~70 KB+ | Canvas 2D | ⚠️ `clip` | Editores y lienzos infinitos |
| LittleJS | ~204 KB gzip | WebGL2 + C2D + 3D | ❌ DOM | Juegos web con efectos 3D |
| KAPLAY | ~150–250 KB+ | WebGL | ❌ DOM | Prototipos ECS |
| **FizzJS** | ≤ 35 KiB gzip | Canvas 2D | ✅ | Juegos casuales multiplataforma |

El límite de 35 KiB con gzip cubre `core + 2d + juice + host/web`. Mide por separado los paquetes opcionales y las imágenes.

## Uso recomendado

El paquete opcional `@tinyfizz/fizzjs-rig` anima sprites por capas o figuras de Canvas 2D. Define los huesos y las animaciones en JavaScript o en un manifiesto de FizzJS. La edición visual de esqueletos y líneas de tiempo y el renderizado 3D requieren herramientas externas. [Animación de personajes 2D](./character-animation.md)

Para cambiar atuendos o animar por fotogramas, usa `Paperdoll2D` o `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Añade estelas y pausas de impacto con `@tinyfizz/fizzjs-effects`.

## Tamaño

Ejecuta `node scripts/check-contracts.mjs` para comprobar los límites de gzip del código sin minificar.

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

[Primeros pasos](./getting-started.md) · [Arquitectura](./architecture.md)
