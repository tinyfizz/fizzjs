// Browser shell only. The character and its slot logic are host-independent.
import { createApp } from 'fizzjs/core';
import { Scene2D } from 'fizzjs/2d';
import { createWebHost } from 'fizzjs/host/web';
import { createCharacter, preloadTextures, profile } from './scene.mjs';

const languages = ['en', 'zh-CN', 'ja', 'ko', 'es', 'pt-BR'];
const labels = {
  name: ['English', '简体中文', '日本語', '한국어', 'Español', 'Português (BR)'],
  language: ['Language', '语言', '言語', '언어', 'Idioma', 'Idioma'],
  home: ['Home', '首页', 'ホーム', '홈', 'Inicio', 'Início'],
  guide: ['Animation guide', '角色动画指南', 'アニメーションガイド', '애니메이션 가이드', 'Guía de animación', 'Guia de animação'],
  source: ['Source', '源码', 'ソースコード', '소스 코드', 'Código', 'Código'],
  title: ['Red panda studio', '小熊猫装扮室', 'レッサーパンダの着せ替え', '레서판다 꾸미기', 'Viste al panda rojo', 'Vista o panda-vermelho'],
  intro: [
    'Change the expression or try on a hat while the same animation keeps playing.',
    '换个表情，再试试不同的帽子。切换时，动作会继续播放。',
    '動きを止めずに表情や帽子を変えてみましょう。',
    '애니메이션이 이어지는 동안 표정이나 모자를 바꿔 보세요.',
    'Cambia la expresión o prueba un sombrero sin interrumpir la animación.',
    'Troque a expressão ou experimente um chapéu sem interromper a animação.',
  ],
  panda: ['Red panda', '小熊猫', 'レッサーパンダ', '레서판다', 'Panda rojo', 'Panda-vermelho'],
  expression: ['Expression', '表情', '表情', '표정', 'Expresión', 'Expressão'],
  smile: ['Smile', '微笑', 'にっこり', '미소', 'Sonrisa', 'Sorriso'],
  laugh: ['Laugh', '大笑', '大笑い', '활짝 웃기', 'Risa', 'Risada'],
  surprise: ['Surprise', '惊讶', 'びっくり', '놀람', 'Sorpresa', 'Surpresa'],
  accessory: ['Accessory', '配件', 'アクセサリー', '액세서리', 'Accesorio', 'Acessório'],
  none: ['No hat', '不戴帽子', '帽子なし', '모자 없음', 'Sin gorro', 'Sem chapéu'],
  cap: ['Cap', '帽子', 'キャップ', '모자', 'Gorra', 'Boné'],
  crown: ['Crown', '皇冠', '王冠', '왕관', 'Corona', 'Coroa'],
  pause: ['Pause animation', '暂停动画', '一時停止', '일시 정지', 'Pausar animación', 'Pausar animação'],
  play: ['Play animation', '播放动画', '再生', '재생', 'Reproducir animación', 'Reproduzir animação'],
  loading: ['Loading…', '加载中…', '読み込み中…', '불러오는 중…', 'Cargando…', 'Carregando…'],
  error: ['Could not load the character.', '角色加载失败。', '読み込みに失敗しました。', '캐릭터를 불러오지 못했습니다.', 'No se pudo cargar el personaje.', 'Falha ao carregar o personagem.'],
};

/**
 * @template {HTMLElement} T
 * @param {string} selector
 * @param {new () => T} type
 */
function element(selector, type) {
  const node = document.querySelector(selector);
  if (!(node instanceof type)) throw new Error('Missing element ' + selector);
  return node;
}
const picker = element('#language', HTMLSelectElement);
const motion = element('#motion', HTMLButtonElement);
const home = element('#home', HTMLAnchorElement);
const notice = element('#notice', HTMLDivElement);
const canvas = element('canvas', HTMLCanvasElement);
const url = new URL(location.href);
let stored;
try { stored = localStorage.getItem('fizzjs_locale'); } catch {}
function match(value) {
  const base = value?.toLowerCase().split('-')[0];
  return languages.find((code) => code.split('-')[0] === base);
}
const locales = [url.searchParams.get('lang'), stored, ...navigator.languages];
const initial = locales.map(match).find(Boolean) || 'en';
for (const [index, code] of languages.entries()) picker.add(new Option(labels.name[index], code));
picker.value = initial;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
let status = 'loading';

function renderLabels() {
  const code = picker.value;
  const index = languages.indexOf(code);
  const t = (key) => labels[key][index];
  document.documentElement.lang = code;
  document.title = t('title') + ' · FizzJS';
  home.textContent = '← ' + t('home');
  const target = new URL(home.href);
  target.searchParams.set('lang', code);
  home.href = target.href;
  const guide = element('#guide', HTMLAnchorElement);
  guide.textContent = t('guide') + ' →';
  guide.href = new URL(code + '/character-animation.html', target).href;
  element('#source', HTMLAnchorElement).textContent = t('source') + ' ↗';
  picker.setAttribute('aria-label', t('language'));
  for (const el of document.querySelectorAll('[data-label]')) el.textContent = t(el.getAttribute('data-label'));
  const selected = Array.from(document.querySelectorAll('[aria-pressed="true"]'), (el) =>
    t(el.getAttribute('data-expression') || el.getAttribute('data-accessory')));
  canvas.setAttribute('aria-label', [t('panda'), ...selected].join(' · '));
  motion.dataset.paused = String(paused);
  motion.title = t(paused ? 'play' : 'pause');
  motion.setAttribute('aria-label', motion.title);
  notice.textContent = status ? t(status) : '';
}
picker.onchange = () => {
  renderLabels();
  url.searchParams.set('lang', picker.value);
  history.replaceState(history.state, '', url);
  try { localStorage.setItem('fizzjs_locale', picker.value); } catch {}
};
renderLabels();

const app = createApp({ host: createWebHost({ canvas }), designWidth: profile.stage.width, designHeight: profile.stage.height, seed: 1 });
try {
  const textures = await preloadTextures(app);
  const actor = createCharacter(textures);
  const scene = new Scene2D();
  actor.rig.x = profile.stage.x;
  actor.rig.y = profile.stage.y;
  scene.add(actor.rig);
  actor.poses.play('sway', { loop: true, blendMs: 0 });
  app.mount(scene);
  function redraw() {
    if (paused) app.render();
  }
  app.on('resize', redraw);
  motion.onclick = () => {
    paused = !paused;
    if (paused) app.stop();
    else app.start();
    renderLabels();
  };
  function bind(group, choose) {
    const buttons = document.querySelectorAll('[data-' + group + ']');
    for (const button of buttons) {
      const id = button.getAttribute('data-' + group);
      button.setAttribute('aria-pressed', String(actor.snapshot()[group] === id));
      button.addEventListener('click', () => {
        choose(id);
        for (const item of buttons) item.setAttribute('aria-pressed', String(item.getAttribute('data-' + group) === actor.snapshot()[group]));
        renderLabels();
        redraw();
      });
    }
  }
  bind('expression', actor.setExpression);
  bind('accessory', actor.setAccessory);
  app.once('firstRender', () => {
    status = '';
    renderLabels();
    for (const group of document.querySelectorAll('fieldset')) group.disabled = false;
    motion.disabled = false;
    document.body.dataset.ready = 'true';
  });
  if (paused) app.render();
  else app.start();
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) app.destroy();
  });
} catch (error) {
  app.destroy();
  status = 'error';
  renderLabels();
  throw error;
}
