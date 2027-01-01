# Compatibilidade com plataformas

## 1. Publique em várias plataformas

| Plataforma | Adaptador | Estado | Testes |
| --- | --- | --- | --- |
| Node.js | `fizzjs/host/headless` | Verificado | Reproduza as entradas no Node.js com uma semente fixa. |
| Web H5 | `fizzjs/host/web` | Experimental | DPR 1× / 2× |
| Miniferramentas do Xiaohongshu (`xiaohongshu-minitool`) | `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | Simulação | [WebHost 0.10.0](./api-design.md) · Teste a rotação e o espaço da cápsula no dispositivo |
| Douyin Station | `@tinyfizz/fizzjs-host-minigame/douyin-station` | Experimental | `dy.watchSafeArea()`, `centeredBand` |
| WeChat / Douyin / TikTok / Kuaishou / Alipay | `@tinyfizz/fizzjs-host-minigame` | Experimental | `wx` / `tt` / `TTMinis.game` / `ks` / `my` |
| HTML / itch.io / CrazyGames / Poki / YouTube / Yandex / Telegram / Discord | `fizzjs/host/web` | Planejado | HTML + JS + CSS |

## 2. Zero-DOM / Canvas 2D

Evite acesso direto a `window`, `document` e `localStorage` em `core`, `2d` e `juice`. Use `HostAdapter` para imagens, áudio e entradas. Calcule as áreas de toque com geometria, sem alocar telas auxiliares.

Evite as seguintes operações.

- `ctx.lineDashOffset = …`, `Path2D`, `ctx.roundRect()`, `ctx.clip()`
- `canvas.ownerDocument`, `canvas.parentElement`, `canvas.parentNode`
- `event.canvasX`, `event.canvasY`
- `CanvasRenderingContext2D.prototype.* = …`

Limite a composição a `source-over` e `lighter`.

## 3. Políticas de distribuição

Gerencie links externos, códigos QR, anúncios e telas iniciais na camada de plataforma do aplicativo.

## 4. Antes de publicar

1. `node scripts/link-local.mjs` → `npm run check`
2. `npm run test:all` → `npm run verify:pack`
3. `examples/douyin-station-demo` → `douyin-interact-bridge-cli check`
4. Confira as duas orientações, DPR 1× e 2×, a área segura e os controles de toque em aparelhos reais.

[Primeiros passos](./getting-started.md)

[Animação de personagens 2D](./character-animation.md) — No dispositivo de destino, confira o carregamento das imagens, o alinhamento das articulações, os toques após girar a tela e o tempo por quadro com vários personagens.
