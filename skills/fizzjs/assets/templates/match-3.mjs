import { GridBoard } from 'fizzjs/grid';
import { stage, button, colors, box } from './stage.mjs';

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'match-3', locale, '#e5f5ef');
  const { t, world, status } = game;
  /** @type {GridBoard<number | null>} */
  const board = new GridBoard(5, 5);
  const cells = [];
  const shapes = ['◆', '●', '▲', '✦'];
  let selected;
  let score;
  let turns;

  function paint() {
    board.forEach((value, r, c) => {
      if (value == null) throw new Error('Unfilled cell after cascade');
      const cell = cells[r * 5 + c];
      cell.text = shapes[value];
      cell.fill = colors[value];
      cell.stroke = cell === selected ? '#18334b' : null;
      cell.strokeWidth = 7;
    });
    status.text = t(turns ? 'points' : 'end', { score, turns });
  }

  function hasMove() {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        for (const next of board.neighbors4(r, c)) {
          board.swap(r, c, next.r, next.c);
          const found = board.findMatches().length > 0;
          board.swap(r, c, next.r, next.c);
          if (found) return true;
        }
      }
    }
    return false;
  }

  function deal() {
    // Guaranteed opening swap between (0,1) and (1,1).
    const rows = ['01023', '20312', '13203', '32130', '01321'];
    board.forEach((_, r, c) => board.set(r, c, Number(rows[r][c])));
  }

  function choose(index) {
    if (!turns) return;
    const r = Math.floor(index / 5);
    const c = index % 5;
    const first = cells.indexOf(selected);
    const row = Math.floor(first / 5);
    const col = first % 5;
    if (first >= 0 && Math.abs(row - r) + Math.abs(col - c) === 1) {
      selected = null;
      board.swap(row, col, r, c);
      let matches = board.findMatches();
      if (!matches.length) board.swap(row, col, r, c);
      else {
        turns--;
        for (let chain = 1; matches.length && chain <= 20; chain++) {
          score += 10 * matches.length * chain;
          for (const hit of matches) board.set(hit.r, hit.c, null);
          board.collapseGravity((value) => value === null, () => app.rng.int(0, 3));
          matches = board.findMatches();
        }
        if (matches.length || !hasMove()) deal();
      }
    } else selected = first === index ? null : cells[index];
    paint();
  }

  world.add(box(0, 0, 632, 632, '#ffffff', 44));
  for (let i = 0; i < 25; i++) {
    const cell = button('', (i % 5 - 2) * 120, (Math.floor(i / 5) - 2) * 120, 106, () => choose(i), colors[0]);
    cells.push(cell);
    world.add(cell);
  }
  game.paint = paint;
  game.onReset = () => {
    turns = 12;
    score = 0;
    selected = null;
    deal();
    paint();
  };
  game.reset();
  return { ...game, cells, board, snapshot: () => ({ score, turns, tiles: cells.map((cell) => cell.text) }) };
}
