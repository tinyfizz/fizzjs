# Skills de IA e fluxo de trabalho

O FizzJS inclui uma Skill oficial de IA dentro do pacote npm `fizzjs` (`skills/fizzjs/`), junto com `llms.txt`, `REFERENCE.md`, modelos iniciais e scripts de verificação headless em Node.js. Assim, agentes de programação seguem as regras exatas da versão instalada do SDK e validam a jogabilidade automaticamente.

A Skill funciona de forma independente. Use [FizzDev](https://fizzjs.tinyfizz.com/skills/fizzjs/references/fizzdev.md) somente se já estiver instalado. Atualize o SDK junto com as extensões oficiais instaladas.

Para explorar os recursos do motor no navegador, abra a [Demonstração](../demo/).

---

## 1. Instalar a Skill para agentes de programação

Instale a skill **dentro de cada projeto** a partir do pacote `fizzjs` instalado, garantindo que o agente siga a versão exata usada pelo jogo:

```sh
npm install fizzjs
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs
```

| Ferramenta / ambiente | Configuração recomendada |
| :--- | :--- |
| **Codex, Gemini CLI, Antigravity, Cursor** | Execute `install.mjs` — instala em `.agents/skills/fizzjs` no projeto. |
| **Claude Code** | Execute `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --target .claude/skills/fizzjs` |
| **Chats web (ChatGPT, Gemini, Claude)** | Compartilhe [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) ou [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) (ou [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt) para tarefas entre vários módulos). |

---

## 2. Projetos com várias versões e atualizações do SDK

Ao manter jogos antigos em uma versão anterior do `fizzjs` enquanto cria novos jogos em uma versão mais recente:

1. **Instale sempre por projeto, nunca globalmente.** Cada repositório mantém sua própria pasta `.agents/skills/fizzjs/` gerada a partir do seu `node_modules/fizzjs`, sem conflito entre versões.
2. **Sincronize a skill ao atualizar o `fizzjs`.** O instalador grava `.fizzjs-version` dentro da skill. Depois de atualizar o pacote, execute `--update`:

```sh
npm install fizzjs@0.10.0
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --update
```

A partir da versão 0.9.1, `--update` verifica os marcadores de propriedade e versão do FizzJS e o nome da habilidade. Mova instalações sem marcadores (inclusive 0.9.0) e execute o instalador sem argumentos. A atualização verifica uma cópia temporária e mostra o caminho do backup para recuperar alterações locais. Use caminhos sem links simbólicos. Adicione `.fizzjs-*` (por exemplo, `.agents/skills/.fizzjs-*`) ao `.gitignore` para evitar versionar diretórios locais de backup.

3. **Verifique divergências de versão no CI ou localmente:**

```sh
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --check
```

4. **Considere os arquivos `.d.ts` instalados como referência final.** O `check-api.mjs` valida importações e argumentos diretamente contra o `node_modules/fizzjs` atual do projeto.

---

## 3. Modelos iniciais integrados (código-fonte)

A skill inclui dez fábricas de cena compactas e determinísticas (`50–90` linhas) feitas para copiar e adaptar. Exceto pelo jogo de toque independente, copie a cena junto com `stage.mjs` e `messages.mjs` (mais `buddy.mjs` e `@tinyfizz/fizzjs-rig` nos jogos com personagem, ou `@tinyfizz/fizzjs-motion` em troca de roupas).

| Gênero | ID | Código-fonte |
| :--- | :--- | :--- |
| Toques | `tap-game` | [tap-game/scene.mjs](../../skills/fizzjs/assets/tap-game/scene.mjs) |
| Combine 3 | `match-3` | [templates/match-3.mjs](../../skills/fizzjs/assets/templates/match-3.mjs) |
| Fusão | `merge` | [templates/merge.mjs](../../skills/fizzjs/assets/templates/merge.mjs) |
| Incremental | `idle` | [templates/idle.mjs](../../skills/fizzjs/assets/templates/idle.mjs) |
| Corrida | `runner` | [templates/runner.mjs](../../skills/fizzjs/assets/templates/runner.mjs) |
| Bicho virtual | `virtual-pet` | [templates/virtual-pet.mjs](../../skills/fizzjs/assets/templates/virtual-pet.mjs) |
| Troca de roupas | `dress-up` | [templates/dress-up.mjs](../../skills/fizzjs/assets/templates/dress-up.mjs) |
| Memória | `cards` | [templates/cards.mjs](../../skills/fizzjs/assets/templates/cards.mjs) |
| Cartão de interesses | `interest-card` | [templates/interest-card.mjs](../../skills/fizzjs/assets/templates/interest-card.mjs) |
| Personagem interativo | `character` | [templates/character.mjs](../../skills/fizzjs/assets/templates/character.mjs) |

Todos os dez modelos suportam troca de idioma sem reiniciar (`createGameScene(app, 'pt-BR')` e `game.setLocale('pt-BR')`).

---

## 4. Verificação automática após edições com IA

```sh
node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs --json
node .agents/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
node .agents/skills/fizzjs/scripts/check-games.mjs merge --json
```

Ao adaptar um modelo para o seu jogo, passe a fábrica da cena para `acceptGame` de `.agents/skills/fizzjs/scripts/acceptance.mjs` para verificar estado, reinício e remontagem.

### Como corrigir falhas comuns

- **O toque não funciona** — Verifique o centro do alvo e defina `interactive: false` nos elementos decorativos do HUD.
- **HUD sobreposto** — Use `SafeBox2D` em `scene.hud`, deixe um espaçador `flex: 1` para o jogo e teste em telas estreitas.
- **Reinício dispara uma ação antiga** — Limpe temporizadores pendentes em `reset()` e chame `scene.cancelPointers(true)`.
- **Repetição diferente com a mesma semente** — Centralize a aleatoriedade em `app.rng` e isole os namespaces de `fizzjs/storage`.

---

## Recursos da Skill

[SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) · [Código dos modelos](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [Testes automáticos](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [Solução de problemas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md) · [Desempenho](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
