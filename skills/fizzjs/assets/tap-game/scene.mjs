import {
  Button2D,
  Circle2D,
  Grid2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createI18n } from 'fizzjs/i18n';

const messages = {
  en: { title: 'Fizz Tap', boost: 'Fever ×2', active: '×2 active', reset: 'Reset' },
  'zh-CN': { title: '泡泡点击', boost: '双倍得分', active: '双倍生效中', reset: '重新开始' },
  ja: { title: '泡タップ', boost: '得点2倍', active: '2倍中', reset: 'やり直す' },
  ko: { title: '버블 탭', boost: '점수 2배', active: '2배 적용 중', reset: '다시 시작' },
  es: { title: 'Toca la burbuja', boost: 'Puntos ×2', active: '×2 activo', reset: 'Reiniciar' },
  'pt-BR': { title: 'Toque na bolha', boost: 'Pontos ×2', active: '×2 ativo', reset: 'Reiniciar' },
};

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const { t, setLocale } = createI18n({ locale, messages });
  class TapScene extends Scene2D {
    onUnmount() {
      super.onUnmount();
      clearFeedback();
    }
  }
  const scene = new TapScene({
    background: {
      type: 'linear',
      stops: [
        { offset: 0, color: '#14172b' },
        { offset: 1, color: '#0b0d18' },
      ],
    },
  });

  const juice = createJuice(scene);
  let score = 0;
  let multiplier = 1;
  let combo = 0;
  let expiry;

  // 1. World layer (affected by camera shake/zoom)
  const target = new Circle2D({
    x: app.designWidth / 2,
    y: app.designHeight / 2,
    radius: 84,
    anchor: 'center',
    fill: '#34d399',
    stroke: '#a7f3d0',
    strokeWidth: 6,
  });
  scene.add(target);

  // 2. Fixed HUD layer (immune to camera shake, respects SafeArea + AvoidAreas)
  const hud = new SafeBox2D({
    mode: 'centeredBand',
    padding: [36, 24, 48, 24],
    gap: 16,
    align: 'stretch',
  });

  const topBar = new Stack2D({
    direction: 'row',
    justify: 'space-between',
    align: 'center',
    padding: [14, 20],
    fill: 'rgba(30, 41, 59, 0.85)',
    radius: 18,
  });

  const title = new Text2D({ text: t('title'), fontSize: 30, fontWeight: 'bold' });
  const scoreText = new Text2D({ text: '0', fontSize: 34, fontWeight: 'bold', fill: '#fde047' });
  topBar.add(title, scoreText);

  const playWindowSpacer = new Rect2D({ flex: 1, fill: null });

  const actionGrid = new Grid2D({ columns: 2, gap: 14 });
  const boostBtn = new Button2D({
    text: t('boost'),
    height: app.metrics.buttonHeight,
    fill: '#f97316',
    pressedFill: '#ea580c',
    radius: 22,
    onTap: () => {
      multiplier = 2;
      boostBtn.text = t('active');
      juice.pop(boostBtn, { scaleX: 1.03 });
    },
  });
  const resetBtn = new Button2D({
    text: t('reset'),
    height: app.metrics.buttonHeight,
    fill: '#334155',
    pressedFill: '#1e293b',
    radius: 22,
    onTap: reset,
  });
  function clearFeedback() {
    expiry?.cancel();
    expiry = null;
    combo = 0;
    juice.particles.clearEffects();
    scene.camera.shake(0, 0);
    for (const node of [target, boostBtn, resetBtn]) {
      scene.tweens.killOf(node);
      node.setScale(1);
    }
  }
  function reset() {
    scene.cancelPointers(true);
    clearFeedback();
    score = 0;
    multiplier = 1;
    boostBtn.text = t('boost');
    scoreText.text = '0';
    juice.pop(resetBtn, { scaleX: 1.03 });
  }
  actionGrid.add(boostBtn, resetBtn);

  target.onTap((pt) => {
    expiry?.cancel();
    combo++;
    expiry = scene.after(750, () => { combo = 0; });
    const points = 10 * multiplier + (combo % 3 === 0 ? 10 : 0);
    score += points;
    scoreText.text = String(score);
    juice.pop(target);
    juice.burst(pt);
    juice.floatText(pt, combo > 1 ? `+${points} · ×${combo}` : `+${points}`);
    juice.shake(scene.camera, 6, 120);
  });

  hud.add(topBar, playWindowSpacer, actionGrid);
  scene.hud.add(hud);
  return {
    scene, particles: juice.particles, target, scoreText, boostBtn, resetBtn, reset,
    setLocale(next) {
      setLocale(next);
      title.text = t('title');
      boostBtn.text = t(multiplier === 2 ? 'active' : 'boost');
      resetBtn.text = t('reset');
    },
    hudNodes: [title, scoreText, boostBtn, resetBtn],
    snapshot: () => ({ score, multiplier, combo }),
  };
}
