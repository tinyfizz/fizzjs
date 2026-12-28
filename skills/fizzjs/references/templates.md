# Choose a playable starter

[Play the gallery](https://fizzjs.tinyfizz.com/starters/) or open a specific game with `?game=merge`. The gallery loads one factory at a time from the [catalog](../assets/templates/catalog.mjs). Choose `en`, `zh-CN`, `ja`, `ko`, `es` or `pt-BR` with `?game=merge&lang=ja`. The picker preserves game state. It follows the URL, saved preference and browser languages in that order. Each works offline after installation.

| ID and source | Start by changing | First acceptance target |
| --- | --- | --- |
| [tap-game](../assets/tap-game/scene.mjs) | Points, boost, combos, particle feedback | Tap, boost and tap again for 30 points |
| [match-3](../assets/templates/match-3.mjs) | Shape palette, opening grid, turn budget | Reject a bad swap, then swap cells 1 and 6 for a cascade |
| [merge](../assets/templates/merge.mjs) | Starting tiles, refill weights, target | Return a rejected tile, merge equal pairs to 32 |
| [idle](../assets/templates/idle.mjs) | Storage namespace, price and income | Buy a tree for three suns and check the saved balance after a tick |
| [runner](../assets/templates/runner.mjs) | Speed, gravity, jump impulse | Clear a gate using Space and collide with the next |
| [virtual-pet](../assets/templates/virtual-pet.mjs) | Food decay, reward and jump | Sample jump and landing, earn five hearts |
| [dress-up](../assets/templates/dress-up.mjs) | Slot art, color briefs | Replace hat and coat until three briefs are complete |
| [cards](../assets/templates/cards.mjs) | Deck, pairs, reveal delay | Restart during a mismatch and complete a fresh deck |
| [interest-card](../assets/templates/interest-card.mjs) | Questions and scoring | Mix swipes and taps, check the result after five choices |
| [character](../assets/templates/character.mjs) | Action vocabulary and sequence length | Reject unknown actions, lose once, complete three rounds |

Tap again within 750 ms to keep a streak. Every third hit adds 10 points after the multiplier. Reset cancels held pointers and clears the streak.

## Copy one game

1. Install `fizzjs`. For dress-up add `@tinyfizz/fizzjs-motion`. For either character game (virtual-pet or character) add `@tinyfizz/fizzjs-rig`. Use the versions compatible with your SDK. The complete suite uses both extensions.
2. Under `node_modules/fizzjs/skills/fizzjs/assets/` or the checkout's `skills/fizzjs/assets/`, copy the chosen module, [stage.mjs](../assets/templates/stage.mjs) and [messages.mjs](../assets/templates/messages.mjs) into the same folder. Both character games also need [buddy.mjs](../assets/templates/buddy.mjs). The tap game stands alone with its [own test](../assets/tap-game/verify.mjs).
3. In the existing host entry import `createGameScene` from the copied file. Use a 720 × 1560 design, call `const game = createGameScene(app, 'ja')`, then `app.mount(game.scene)` and `app.start()` once. Call `game.setLocale('es')` to refresh visible text without resetting the round. Keep test handles outside your save data. Use a fresh storage namespace when forking idle. Restart clears that game's balance.
4. Copy the matching play path from [check-games.mjs](../scripts/check-games.mjs) and test **your copy** with [acceptGame](testing.md). Change the expected result alongside any deliberate rule change. Use the [repair guide](troubleshooting.md) for failures.

For AI-driven cues the character defaults to a local seeded sequence. In your application layer, parse the model response as JSON and call `game.setSequence(['Jump', 'Blink', 'Wag'])`. The active round accepts one to five of these exact strings. A false return keeps the current sequence. Discard stale responses after a restart or scene change. Keep credentials, network calls and model selection outside the scene. Never execute a model response as code.
