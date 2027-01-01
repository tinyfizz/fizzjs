# Animação de personagens 2D

> Para validar personagens, use `fizzjs@0.10.0` e `@tinyfizz/fizzjs-rig@0.3.0`. Os testes leem o tempo de reprodução com `PosePlayer.clipTimeMs`. Ao atualizar, mantenha no máximo uma mola por osso. Alvos duplicados geram um erro.

[Troque a expressão e o chapéu do panda-vermelho](https://fizzjs.tinyfizz.com/character-slots/?lang=pt-BR) · [Código da cena](../../skills/fizzjs/assets/character-slots/scene.mjs) · [Lista de recursos](../../skills/fizzjs/assets/character-slots/character-art.json)

## Preparar a arte em camadas

Para personagens finais e demonstrações visuais, carregue os PNGs transparentes com antecedência e exiba cada camada com um `Sprite`. Reserve as formas provisórias para protótipos e testes. Use arte vetorial quando esse for o estilo escolhido.

- Confira as permissões de uso. Guarde a arte original em uma tela comum no tamanho de referência. Nomeie os arquivos pela variante da peça, como `smile.png`. Uma textura de 104 × 68 pixels exportada em 2× ocupa 52 × 34 unidades de design.
- Sobreponha as peças nas articulações para evitar frestas na rotação. Calcule o pivô de cada camada exportada incluindo as margens transparentes. Passe `pivotX` e `pivotY` para o `anchor` normalizado e confira o `zIndex` com a cabeça inclinada.
- Deixe os traços intercambiáveis fora da base do rosto. Exporte todas as bocas com a mesma tela e o mesmo pivô. Carregue todas as variantes antes da montagem e informe os nomes dos arquivos ausentes.

## Trocar expressões e acessórios durante a animação

Importe `preloadTextures` e `createCharacter` do arquivo `scene.mjs` do exemplo. Carregue as camadas uma vez com `const textures = await preloadTextures(app)` e crie o personagem com `const actor = createCharacter(textures)`. Posicione `actor.rig`, chame `scene.add(actor.rig)` uma vez e inicie o balanço com `actor.poses.play('sway')`. Experimente estes dois métodos do exemplo com o panda em movimento.

- **Mesmo tamanho e pivô** — `actor.setExpression('laugh')` troca a propriedade `Sprite.texture` da boca existente. As opções são `smile`, `laugh` e `surprise`. Uma chave desconhecida restaura `smile`.
- **Formatos diferentes** — `actor.setAccessory('crown')` alterna a propriedade `visible` dos nós já ligados ao esqueleto. Apenas `cap` ou `crown` pode aparecer por vez. `none` e chaves desconhecidas ocultam ambos.

Deixe o `BlinkController` controlar os olhos. Reutilize os nós e as texturas para manter a ação e o ponto de reprodução. Teste as nove combinações em movimento e compare `actor.snapshot()` com a imagem. Verifique se há deslocamentos, cortes, chapéus sobrepostos ou aumento no número de nós.

Execute `npm run check:character` no repositório ou `node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --json` em um projeto com o SDK instalado. Confira também sua arte no dispositivo de destino.

## Validar seu personagem

Copie a pasta `character-slots` inteira. Edite o ID, os arquivos, as dimensões, as âncoras e as articulações em `character-art.json`. Nessa pasta, execute `node sync-art.mjs` para gerar `art.mjs` com referências estáticas aos PNGs. As camadas editáveis em `source/` usam a licença Apache-2.0. Em ambientes restritos, forneça todos os caminhos a `preloadTextures(app, urls)` ou passe as imagens decodificadas a `createCharacter(textures)`.

Sem `--entry`, a verificação cobre apenas o panda incluído. Se o projeto for confiável e usar os mesmos encaixes, ossos e animação de balanço, execute o comando abaixo na raiz. Confira `scope`, `id` e `resources` no relatório. Adapte a verificação se o esqueleto mudar.

```bash
node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
```

No repositório, `npm run test:character-browser` compara as nove combinações pausadas com a referência visual e injeta falhas nas imagens e camadas. A pausa interrompe o ciclo. Mudanças de aparência ou tamanho redesenham a tela. Procure bordas brancas sobre fundo escuro e confira a sobreposição das articulações, os pivôs da boca e a ordem do chapéu. Deixe a escala dos olhos a cargo do controlador de piscadas.

### Configuração dos testes

[character-check.json](../../skills/fizzjs/assets/character-slots/character-check.json)

A cena usa as coordenadas regeneradas. Em `character-check.json`, defina o período `periodMs`, a amplitude mínima de cada faixa `minRange`, a faixa de contagem de piscadas, a tolerância das articulações, os valores iniciais e a ordem de desenho. Use os mesmos IDs de encaixe da lista de recursos. Cada ação é verificada separadamente por oito ciclos. Solicitações simultâneas com a mesma chave e URL compartilham uma carga. Chame `unload(key)` antes de trocar uma URL em cache.

Com `--json`, os logs vão para stderr e stdout contém um único relatório. O limite padrão é de 15 segundos. Em computadores e celulares, valide a imagem normal no mesmo tamanho antes de injetar cada falha. Em `dist/regression/character-slots/`, confira `expected.png`, `actual.png`, `diff.png` e `report.json` em `failures/` para diferenças inesperadas e em `faults/` para falhas injetadas. Execute `npm run test:consumer-browser` para validar a compilação de produção com Vite em um subcaminho.

### Esquemas e diagnóstico

[character-art.schema.json](https://fizzjs.tinyfizz.com/schemas/character-art.schema.json) · [character-check.schema.json](https://fizzjs.tinyfizz.com/schemas/character-check.schema.json)

Use os esquemas abaixo no editor. A CLI valida os arquivos sem conexão. Para um PNG inteiro, omita `frame`. Em um atlas, indique `x`, `y`, `w` e `h` em pixels da imagem de origem e atualize o recorte ao trocar a textura. Confira se os botões selecionados e os rótulos de acessibilidade refletem a aparência inicial.

Divida a duração do clipe pelo valor absoluto de `speed` para obter `periodMs`. `PosePlayer.clipTimeMs` acumula milissegundos entre ciclos, diminui na reprodução reversa e retorna `null` fora do clipe. Se ocorrer `CHARACTER_PERIOD_MISMATCH`, compare `expectedMs` e `actualMs` em `issues[]` e consulte o osso, a etapa e a sugestão `hint`.

`restRotation` usa radianos. Declare as faixas de translação com `bounds` relativos ao repouso. `maxClosedRatio` limita a altura do olho fechado em relação ao aberto. Use `minClosedMs` e `maxClosedMs` para a duração. A frequência conta apenas piscadas naturais. A CLI aceita uma janela móvel ou de computador. O exemplo oficial exige ambas. Cada uma inclui nove combinações estáticas e sete quadros de balanço, piscada e movimento do chapéu. A verificação compara PNGs, amostras de cor, dimensões e configuração.

## Testar o esqueleto sem imagens

Toque no personagem para fazê-lo pular e veja como ele pisca sozinho.

Cole o exemplo em um arquivo de entrada vazio do Vite. Três círculos formam o personagem sem usar imagens.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

```js
import { createApp } from 'fizzjs/core';
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { createWebHost } from 'fizzjs/host/web';
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none';
document.body.appendChild(canvas);
const app = createApp({ host: createWebHost({ canvas }), seed: 42 });
const scene = new Scene2D({ background: '#14172b' });

const { rig, poses } = createRigFromManifest({
  x: 360,
  y: 780,
  skeleton: [
    { name: 'body', children: [{ name: 'eyes', y: -18, zIndex: 1 }] },
  ],
  features: ['jump', 'blink'],
}, null, { rng: app.rng.fork('character') });

const body = new Circle2D({ radius: 96, anchor: 'center', fill: '#34d399' });
rig.attach('body', body);
for (const x of [-32, 32]) {
  rig.attach('eyes', new Circle2D({
    x, radius: 11, anchor: 'center', fill: '#14172b', interactive: false,
  }));
}
body.onTap(() => poses.play('jump', { blendMs: 60 }));
scene.add(rig);
app.mount(scene);
app.start();
```

## Como os ossos se movem

O osso `eyes` herda o salto de `body`. Ao piscar, só muda a escala vertical dos olhos.

A cena atualiza `Rig2D` automaticamente. Chamar `rig.tick()` de novo faz a animação avançar duas vezes. Use `SpringFollow` na cauda, `LookAt2D` na cabeça e `BlinkController` nos olhos.

## De formas a sprites

Carregue os PNGs e retorne um `Sprite` em `resolvePart(def, bone)` para cada osso com `part` ou `image`. Compare as versões HD e vetorial na [demonstração](../demo/).

Para trocar roupas ou animar por quadros, use `Paperdoll2D` ou `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Adicione rastros e pausas de impacto com `@tinyfizz/fizzjs-effects`.

O limite de 35 KiB em gzip cobre `core + 2d + juice + host/web`. Meça os pacotes opcionais e as imagens separadamente.

## Validar arquivos JSON

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

Instale o Ajv como dependência de desenvolvimento no projeto com FizzJS e substitua os nomes dos arquivos. Inclua os clipes em `clips` para verificar as referências aos ossos.

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```

Use uma mola por osso. Cada clipe JSON deve durar pelo menos 16 ms. Sem repetição, a pose da extremidade mais próxima é mantida fora do intervalo dos quadros-chave. Use `--json` para erros estruturados.

Use `speed: -1` para reproduzir uma animação sem repetição do fim para o início. Com zero ou valores não finitos, a função retorna `false` sem interromper a reprodução. JSON Pointer preserva espaços e escapa `/` e `~`. A string vazia `""` indica a raiz do documento.
