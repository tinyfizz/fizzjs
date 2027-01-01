# Comparação de motores

Os tamanhos são aproximados e variam conforme a compilação e os módulos incluídos.

| Motor | Tamanho | Renderização | Zero-DOM | Uso recomendado |
| --- | --- | --- | --- | --- |
| **FizzJS** | ≤ 28 KiB min+gzip | Canvas 2D | ✅ | Jogos casuais multiplataforma |
| KAPLAY | ~60–80 KB min+gzip | WebGL | ❌ DOM | Protótipos ECS |
| Kontra.js | ~5–10 KB min+gzip | Canvas 2D | ❌ DOM | Microjogos web |
| LeaferJS | ~70 KB+ min+gzip | Canvas 2D | ⚠️ `clip` | Editores e telas infinitas |
| LittleJS | ~26–29 KB (2D) / ~165 KB+ (full) min+gzip | WebGL2 + C2D + 3D | ❌ DOM | Jogos web com efeitos 3D |

O limite de produção de 28 KiB min+gzip (35 KiB em código sem minificação com gzip) cobre `core + 2d + juice + host/web`. Meça os pacotes opcionais e as imagens separadamente.

## Uso recomendado

O pacote opcional `@tinyfizz/fizzjs-rig` anima sprites em camadas ou formas do Canvas 2D. Defina os ossos e as animações em JavaScript ou em um manifesto do FizzJS. A edição visual de esqueletos e linhas do tempo e a renderização 3D exigem ferramentas externas. [Animação de personagens 2D](./character-animation.md)

Para trocar roupas ou animar por quadros, use `Paperdoll2D` ou `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Adicione rastros e pausas de impacto com `@tinyfizz/fizzjs-effects`.

## Tamanho

Execute `node scripts/check-contracts.mjs` para conferir os limites de gzip do código sem minificação.

<!-- fizzjs:budgets -->

| FizzJS | Limite gzip (KiB) | Código (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

[Primeiros passos](./getting-started.md) · [Arquitetura](./architecture.md)
