# Skills de IA y flujo de trabajo

FizzJS incluye una Skill oficial de IA dentro del paquete npm `fizzjs` (`skills/fizzjs/`), junto con `llms.txt`, `REFERENCE.md`, plantillas iniciales y scripts de verificación sin navegador en Node.js. Los asistentes de programación pueden leer las reglas exactas de tu versión instalada del SDK y validar la jugabilidad automáticamente.

La Skill funciona de forma independiente. Usa [FizzDev](https://fizzjs.tinyfizz.com/skills/fizzjs/references/fizzdev.md) solo si ya está instalado. Actualiza el SDK junto con las extensiones oficiales instaladas.

Para probar las funciones interactivas del motor en el navegador, abre la [Demo](../demo/).

---

## 1. Instalar la Skill para asistentes de programación

Instala la skill **dentro de cada proyecto** desde su paquete `fizzjs` para que el asistente use las reglas exactas de la versión instalada:

```sh
npm install fizzjs
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs
```

| Herramienta / entorno | Configuración recomendada |
| :--- | :--- |
| **Codex, Gemini CLI, Antigravity, Cursor** | Ejecuta `install.mjs` — se instala en `.agents/skills/fizzjs` dentro del proyecto. |
| **Claude Code** | Ejecuta `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --target .claude/skills/fizzjs` |
| **Chats web (ChatGPT, Gemini, Claude)** | Comparte [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) o [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) (o [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt) para tareas entre varios módulos). |

---

## 2. Proyectos con varias versiones y actualizaciones del SDK

Si mantienes juegos antiguos con una versión anterior de `fizzjs` mientras desarrollas proyectos nuevos con una versión más reciente:

1. **Instala siempre por proyecto, nunca de forma global.** Cada repositorio conserva su propia carpeta `.agents/skills/fizzjs/` generada desde su `node_modules/fizzjs`, evitando conflictos entre versiones.
2. **Sincroniza la skill al actualizar `fizzjs`.** El instalador guarda `.fizzjs-version` dentro de la skill. Tras actualizar el paquete, ejecuta `--update`:

```sh
npm install fizzjs@0.10.0
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --update
```

Desde 0.9.1, `--update` comprueba los marcadores de propiedad y versión de FizzJS y el nombre de la habilidad. Mueve las instalaciones sin marcadores (incluida 0.9.0) y ejecuta el instalador sin argumentos. La actualización verifica una copia temporal y muestra la ruta de la copia de seguridad para recuperar cambios locales. Usa rutas sin enlaces simbólicos. Añade `.fizzjs-*` (por ejemplo, `.agents/skills/.fizzjs-*`) a `.gitignore` para no subir directorios de copia de seguridad locales.

3. **Detecta desfases de versión en CI o en tu flujo local:**

```sh
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --check
```

4. **Usa las declaraciones `.d.ts` instaladas como fuente de verdad.** `check-api.mjs` comprueba importaciones y tipos directamente contra el `node_modules/fizzjs` actual del proyecto.

---

## 3. Plantillas iniciales integradas (código fuente)

La skill incluye diez fábricas de escenas breves y deterministas (`50–90` líneas) pensadas para copiar y adaptar. Salvo el juego de toques independiente, copia la escena junto con `stage.mjs` y `messages.mjs` (más `buddy.mjs` y `@tinyfizz/fizzjs-rig` para personajes, o `@tinyfizz/fizzjs-motion` para moda).

| Género | ID | Código fuente |
| :--- | :--- | :--- |
| Toques | `tap-game` | [tap-game/scene.mjs](../../skills/fizzjs/assets/tap-game/scene.mjs) |
| Tres en línea | `match-3` | [templates/match-3.mjs](../../skills/fizzjs/assets/templates/match-3.mjs) |
| Fusión | `merge` | [templates/merge.mjs](../../skills/fizzjs/assets/templates/merge.mjs) |
| Incremental | `idle` | [templates/idle.mjs](../../skills/fizzjs/assets/templates/idle.mjs) |
| Carrera | `runner` | [templates/runner.mjs](../../skills/fizzjs/assets/templates/runner.mjs) |
| Mascota virtual | `virtual-pet` | [templates/virtual-pet.mjs](../../skills/fizzjs/assets/templates/virtual-pet.mjs) |
| Moda | `dress-up` | [templates/dress-up.mjs](../../skills/fizzjs/assets/templates/dress-up.mjs) |
| Memoria | `cards` | [templates/cards.mjs](../../skills/fizzjs/assets/templates/cards.mjs) |
| Tarjeta de gustos | `interest-card` | [templates/interest-card.mjs](../../skills/fizzjs/assets/templates/interest-card.mjs) |
| Personaje interactivo | `character` | [templates/character.mjs](../../skills/fizzjs/assets/templates/character.mjs) |

Las diez plantillas admiten cambio de idioma en vivo (`createGameScene(app, 'es')` y `game.setLocale('es')`) sin reiniciar la partida.

---

## 4. Verificación automática tras cambios con IA

```sh
node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs --json
node .agents/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
node .agents/skills/fizzjs/scripts/check-games.mjs merge --json
```

Al adaptar una plantilla, pasa tu fábrica de escena a `acceptGame` desde `.agents/skills/fizzjs/scripts/acceptance.mjs` para comprobar resultados reales, reinicios y desmontaje/remontaje.

### Corrección de fallos frecuentes

- **Un toque no tiene efecto** — Revisa el centro del objetivo y asegura que los adornos del HUD tengan `interactive: false`.
- **Solapamiento del HUD** — Usa `SafeBox2D` en `scene.hud`, deja un separador `flex: 1` para el juego y prueba en pantallas estrechas.
- **Un reinicio dispara una acción anterior** — Cancela los temporizadores pendientes en `reset()` y llama a `scene.cancelPointers(true)`.
- **La repetición cambia con la misma semilla** — Usa `app.rng` para toda aleatoriedad y aísla los espacios de nombres en `fizzjs/storage`.

---

## Recursos de la Skill

[SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) · [Código de las plantillas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [Pruebas automáticas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [Solución de problemas](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md) · [Rendimiento](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
