# Comparação de motores

Os tamanhos são aproximados e variam conforme a compilação e os módulos incluídos.

| Motor | Tamanho | Renderização | Zero-DOM | Uso recomendado |
| --- | --- | --- | --- | --- |
| Kontra.js | ~5–15 KB | Canvas 2D | ❌ DOM | Microjogos web |
| LeaferJS | ~70 KB+ | Canvas 2D | ⚠️ `clip` | Editores e telas infinitas |
| LittleJS | ~204 KB gzip | WebGL2 + C2D + 3D | ❌ DOM | Jogos web com efeitos 3D |
| KAPLAY | ~150–250 KB+ | WebGL | ❌ DOM | Protótipos ECS |
| **FizzJS** | ≤ 35 KiB gzip | Canvas 2D | ✅ | Jogos casuais multiplataforma |

## Uso recomendado

Use FizzJS para prototipar com IA e compartilhar código entre navegadores e minijogos. Para shaders, considere LittleJS ou Three.js. Para edição visual, experimente Godot.

## Tamanho

Execute `node scripts/check-contracts.mjs` para conferir os limites de gzip do código sem minificação.

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

[Primeiros passos](./getting-started.md) · [Arquitetura](./architecture.md)
