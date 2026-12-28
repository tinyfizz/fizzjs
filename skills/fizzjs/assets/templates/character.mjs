import { stage, button, colors, label } from './stage.mjs';
import { buddy } from './buddy.mjs';

const actions = ['Jump', 'Blink', 'Wag'];

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'character', locale, '#edf8ef');
  const { t, world, status } = game;
  const { poses, rig, blink, springs, gaze } = buddy(app, world);
  const cue = label('', 175, 30);
  cue.width = 610;
  cue.wrap = true;
  world.add(cue);
  let step;
  let round;
  let sequence;
  let phase;
  function paint() {
    buttons.forEach((node, i) => { node.text = t(actions[i]); });
    status.text = phase === 'playing' ? t('round', { round, step }) : t(phase);
    cue.text = phase === 'playing'
      ? sequence.map((action, i) => i < step ? '✓' : t(action)).join('  ')
      : t('again');
  }

  // Optional host integration: pass a parsed list of action names, never generated code.
  function setSequence(list) {
    if (phase !== 'playing' || !Array.isArray(list) || !list.length || list.length > 5 ||
        !Array.from(list).every((item) => actions.includes(item))) return false;
    sequence = list.slice();
    step = 0;
    paint();
    return true;
  }
  function deal() {
    setSequence(Array.from({ length: round + 1 }, () => app.rng.pick(actions)));
  }
  function perform(action) {
    if (phase !== 'playing') return;
    if (action === 'Jump') poses.play('jump');
    if (action === 'Blink') blink.triggerBlink();
    if (action === 'Wag') springs.tail.impulse({ rotation: 8 });
    if (action !== sequence[step]) phase = 'lost';
    else if (++step === sequence.length) {
      if (round === 3) phase = 'won';
      else {
        round++;
        deal();
      }
    }
    paint();
  }
  const buttons = actions.map((action, i) => {
    const node = button('', (i - 1) * 204, 315, 178, () => perform(action), colors[i]);
    node.onPointerDown(() => gaze.setTarget(node.x, node.y));
    node.onPointerUp(() => gaze.clearTarget());
    world.add(node);
    return node;
  });
  game.paint = paint;
  game.onReset = () => {
    phase = 'playing';
    round = 1;
    poses.stop();
    rig.resetPose();
    springs.tail.reset();
    gaze.clearTarget();
    deal();
  };
  game.reset();
  return { ...game, buttons, setSequence, rig, poses, snapshot: () => ({ phase, step, round, sequence: [...sequence] }) };
}
