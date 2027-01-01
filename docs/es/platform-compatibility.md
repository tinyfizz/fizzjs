# Compatibilidad con plataformas

## 1. Publica en varias plataformas

| Plataforma | Adaptador | Estado | Pruebas |
| --- | --- | --- | --- |
| Node.js | `fizzjs/host/headless` | Verificado | Reproduce las entradas en Node.js con una semilla fija. |
| Web H5 | `fizzjs/host/web` | Experimental | DPR 1× / 2× |
| Miniherramientas de Xiaohongshu (`xiaohongshu-minitool`) | `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | Simulado | [WebHost 0.10.0](./api-design.md) · Verifica la cápsula y la rotación en el dispositivo |
| Douyin Station | `@tinyfizz/fizzjs-host-minigame/douyin-station` | Experimental | `dy.watchSafeArea()`, `centeredBand` |
| WeChat / Douyin / TikTok / Kuaishou / Alipay | `@tinyfizz/fizzjs-host-minigame` | Experimental | `wx` / `tt` / `TTMinis.game` / `ks` / `my` |
| HTML / itch.io / CrazyGames / Poki / YouTube / Yandex / Telegram / Discord | `fizzjs/host/web` | Previsto | HTML + JS + CSS |

## 2. Zero-DOM / Canvas 2D

Evita el acceso directo a `window`, `document` y `localStorage` en `core`, `2d` y `juice`. Gestiona imágenes, audio y entradas mediante `HostAdapter`. Calcula las zonas táctiles con geometría, sin reservar lienzos auxiliares.

Evita las siguientes operaciones.

- `ctx.lineDashOffset = …`, `Path2D`, `ctx.roundRect()`, `ctx.clip()`
- `canvas.ownerDocument`, `canvas.parentElement`, `canvas.parentNode`
- `event.canvasX`, `event.canvasY`
- `CanvasRenderingContext2D.prototype.* = …`

Limita la composición a `source-over` y `lighter`.

## 3. Políticas de distribución

Gestiona enlaces externos, códigos QR, anuncios y pantallas de inicio en la capa de plataforma de la aplicación.

## 4. Antes de publicar

1. `node scripts/link-local.mjs` → `npm run check`
2. `npm run test:all` → `npm run verify:pack`
3. `examples/douyin-station-demo` → `douyin-interact-bridge-cli check`
4. Comprueba ambas orientaciones, DPR 1× y 2×, el área segura y los controles táctiles en dispositivos reales.

[Primeros pasos](./getting-started.md)

[Animación de personajes 2D](./character-animation.md) — En el dispositivo de destino, verifica la carga de imágenes, la alineación de articulaciones, los toques al girar la pantalla y el tiempo por fotograma con varios personajes.
