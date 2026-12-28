# Modelos e testes de jogos

Escolha um jogo e abra Código para ver o código. Copie a cena com `stage.mjs` + `messages.mjs`, exceto no jogo de toques. O bicho virtual e o personagem exigem `buddy.mjs` e `@tinyfizz/fizzjs-rig`. A troca de roupas usa `@tinyfizz/fizzjs-motion`. O personagem funciona localmente e aceita listas de ações geradas por IA via `setSequence`.

Os dez jogos preservam o progresso ao alternar entre inglês, chinês simplificado, japonês, coreano, espanhol e português do Brasil.

`createGameScene(app, 'pt-BR')` · `game.setLocale('pt-BR')`

| Jogar os 10 jogos | ID |
| --- | --- |
| [Toques](../starters/?game=tap-game) | `tap-game` |
| [Combinar três](../starters/?game=match-3) | `match-3` |
| [Fusão](../starters/?game=merge) | `merge` |
| [Incremental](../starters/?game=idle) | `idle` |
| [Corrida](../starters/?game=runner) | `runner` |
| [Bicho virtual](../starters/?game=virtual-pet) | `virtual-pet` |
| [Troca de roupas](../starters/?game=dress-up) | `dress-up` |
| [Memória](../starters/?game=cards) | `cards` |
| [Cartão de interesses](../starters/?game=interest-card) | `interest-card` |
| [Personagem interativo](../starters/?game=character) | `character` |

`game.reset()` cancela gestos ativos. Remontar a cena após `app.mount(null)` restaura temporizadores e ajustes de layout. Teste a troca durante uma rodada e confira o HUD após cada ação.

## Testes automáticos

Após instalar as dependências, execute estes comandos no repositório para testar um jogo, os dez e os recursos de IA. Passe sua função de criação de cena para `acceptGame` e verifique as mudanças na pontuação ou no tabuleiro.

```sh
npm run check:games -- merge
npm run check:games
npm run check:ai
npm run --silent check:games -- merge --json
```

Um toque em até 750 ms mantém o combo. A cada terceiro acerto, são somados 10 pontos após aplicar o multiplicador. Arrastar e encaixar respeitam escala e rotação aninhadas. O reinício cancela os toques. O teste verifica 50 reinícios, cinco recriações de cena e a remoção de assinaturas.

## Como corrigir falhas

- O toque não funciona — confira o centro do alvo e se o HUD intercepta eventos.
- O HUD se sobrepõe — use `SafeBox2D` em `scene.hud` e teste em tela estreita.
- Uma ação antiga é executada — cancele o temporizador, reinicie após errar um par e aguarde 700 ms.
- A reprodução muda — use `app.rng`, isole os dados salvos e compare a primeira diferença.

[Jogar os 10 jogos](../starters/) · [Código dos modelos](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [Testes automáticos](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [Solução de problemas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md)

## Testes de desempenho

Meça os dez jogos, 1.000 nós, 100 células, 500 partículas e grupos de 20 e 100 personagens animados. O Node registra o primeiro quadro, P50, P95, P99 e as operações do Canvas. Compare os tempos no mesmo computador.

```sh
npm run benchmark -- --output before.json
npm run benchmark -- --compare before.json --output after.json
npm run check:perf
npm run perf:trend -- before.json after.json
npx --no-install playwright-core install chromium
npm run test:browser
npm run test:consumer-browser
```

Antes de cada um dos 50 reinícios, altere o estado e confira se um único toque o restaura. Após instalar o Chromium, execute `npm run test:acceptance-faults` para detectar entradas bloqueadas, partículas ausentes e animações congeladas. Uma tela horizontal de 844 × 310 verifica a área segura e os controles do HUD.

Compare as medianas de cinco execuções na mesma máquina. A recriação e a remontagem da mesma cena têm limite de 2 MiB de crescimento do heap por teste após 48 ciclos e GC forçada. O Chromium verifica seis idiomas, tablets, orientação horizontal, resultados e quatro cargas com CPU 4× mais lenta. Meça também em um celular real.

[Medir intervalos no navegador](../starters/?perf=1&game=virtual-pet&lang=pt-BR)

Após 60 intervalos de aquecimento, salve 300 amostras em JSON. Redimensionar a janela, ocultar a aba ou mudar de idioma reinicia a medição. [Método e resultados de referência](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
