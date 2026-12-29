# Comparação de motores

Os tamanhos são aproximados e variam conforme a compilação e os módulos incluídos.

| Motor | Tamanho | Renderização | Zero-DOM | Uso recomendado |
| --- | --- | --- | --- | --- |
| Kontra.js | ~5–15 KB | Canvas 2D | ❌ DOM | Microjogos web |
| LeaferJS | ~70 KB+ | Canvas 2D | ⚠️ `clip` | Editores e telas infinitas |
| LittleJS | ~204 KB gzip | WebGL2 + C2D + 3D | ❌ DOM | Jogos web com efeitos 3D |
| KAPLAY | ~150–250 KB+ | WebGL | ❌ DOM | Protótipos ECS |
| **FizzJS** | ≤ 35 KiB gzip | Canvas 2D | ✅ | Jogos casuais multiplataforma |

O limite de 35 KiB em gzip cobre `core + 2d + juice + host/web`. Meça os pacotes opcionais e as imagens separadamente.

## Uso recomendado

O pacote opcional `@tinyfizz/fizzjs-rig` anima sprites em camadas ou formas do Canvas 2D. Defina os ossos e as animações em JavaScript ou em um manifesto do FizzJS. A edição visual de esqueletos e linhas do tempo e a renderização 3D exigem ferramentas externas. [Animação de personagens 2D](./character-animation.md)

Para trocar roupas ou animar por quadros, use `Paperdoll2D` ou `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Adicione rastros e pausas de impacto com `@tinyfizz/fizzjs-effects`.

## Tamanho

Execute `node scripts/check-contracts.mjs` para conferir os limites de gzip do código sem minificação.

<!-- fizzjs:budgets -->

| FizzJS | Limite gzip (KiB) | Código (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.37 | 8.96 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.81 | 25.93 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 139.74 | 32.45 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

[Primeiros passos](./getting-started.md) · [Arquitetura](./architecture.md)
