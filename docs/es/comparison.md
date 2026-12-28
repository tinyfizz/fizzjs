# Comparativa de motores

Los tamaños son aproximados y dependen de la compilación y de los módulos incluidos.

| Motor | Tamaño | Renderizado | Zero-DOM | Uso recomendado |
| --- | --- | --- | --- | --- |
| Kontra.js | ~5–15 KB | Canvas 2D | ❌ DOM | Microjuegos web |
| LeaferJS | ~70 KB+ | Canvas 2D | ⚠️ `clip` | Editores y lienzos infinitos |
| LittleJS | ~204 KB gzip | WebGL2 + C2D + 3D | ❌ DOM | Juegos web con efectos 3D |
| KAPLAY | ~150–250 KB+ | WebGL | ❌ DOM | Prototipos ECS |
| **FizzJS** | ≤ 35 KiB gzip | Canvas 2D | ✅ | Juegos casuales multiplataforma |

## Uso recomendado

Elige FizzJS para crear prototipos con IA y compartir código entre navegadores y minijuegos. Para sombreadores, considera LittleJS o Three.js. Si necesitas un editor visual, prueba Godot.

## Tamaño

Ejecuta `node scripts/check-contracts.mjs` para comprobar los límites de gzip del código sin minificar.

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

[Primeros pasos](./getting-started.md) · [Arquitectura](./architecture.md)
