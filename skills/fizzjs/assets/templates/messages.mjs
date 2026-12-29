import { createI18n } from 'fizzjs/i18n';

export const languages = ['en', 'zh-CN', 'ja', 'ko', 'es', 'pt-BR'];

// Columns follow languages. Placeholders and action IDs are locale-independent.
const rows = {
  name: ['English', '简体中文', '日本語', '한국어', 'Español', 'Português (BR)'],
  language: ['Language', '语言', '言語', '언어', 'Idioma', 'Idioma'],
  home: ['Home', '首页', 'ホーム', '홈', 'Inicio', 'Início'],
  code: ['Code', '源码', 'コード', '코드', 'Código', 'Código'],
  game: ['Game', '游戏', 'ゲーム', '게임', 'Juego', 'Jogo'],
  sampling: ['Measuring frame intervals…', '正在采样帧间隔…', 'フレーム間隔を計測中…', '프레임 간격 측정 중…', 'Midiendo intervalos…', 'Medindo intervalos…'],
  report: ['Save JSON', '保存 JSON', 'JSON 保存', 'JSON 저장', 'Guardar JSON', 'Salvar JSON'],
  reset: ['Restart', '重新开始', 'やり直す', '다시 시작', 'Reiniciar', 'Reiniciar'],
  'tap-game': ['Tap', '点击计分', 'タップ', '탭 게임', 'Toques', 'Toques'],
  'match-3': ['Match 3', '三消', 'マッチ3', '매치 3', 'Combina 3', 'Combine 3'],
  merge: ['Merge', '拖拽合成', '合成', '합성', 'Fusión', 'Fusão'],
  idle: ['Idle', '放置经营', '放置ゲーム', '방치형', 'Incremental', 'Incremental'],
  runner: ['Runner', '跑酷', 'ランゲーム', '러너', 'Carrera', 'Corrida'],
  'virtual-pet': ['Virtual pet', '虚拟宠物', 'ペット育成', '가상 반려동물', 'Mascota virtual', 'Bicho virtual'],
  'dress-up': ['Dress up', '换装', '着せ替え', '옷 입히기', 'Moda', 'Moda'],
  cards: ['Memory cards', '翻牌配对', '神経衰弱', '카드 짝 맞추기', 'Memoria', 'Memória'],
  'interest-card': ['Interest card', '兴趣卡', '診断カード', '취향 카드', 'Preferencias', 'Preferências'],
  character: ['Interactive character', '互动角色', '対話キャラクター', '상호작용 캐릭터', 'Personaje interactivo', 'Personagem interativo'],

  'match-3.title': ['Prism Garden', '棱彩花园', 'プリズム庭園', '프리즘 정원', 'Jardín de prismas', 'Jardim de prismas'],
  'match-3.hint': ['Swap neighbors to line up three.', '交换相邻两格，连成三个相同图案。', '隣と入れ替えて3つそろえよう。', '옆 칸과 바꿔 3개를 맞추세요.', 'Intercambia piezas para alinear tres.', 'Troque peças vizinhas e alinhe três.'],
  points: ['{score} pts · {turns} moves left', '{score} 分 · 剩余 {turns} 步', '{score} 点 · あと {turns} 手', '{score}점 · 남은 횟수 {turns}', '{score} pts · Quedan {turns} turnos', '{score} pts · Restam {turns} jogadas'],
  end: ['Round over · {score} pts', '本局结束 · {score} 分', '終了 · {score} 点', '종료 · {score}점', 'Fin · {score} pts', 'Fim · {score} pts'],

  'merge.title': ['Fusion Lab', '合成实验室', '合成ラボ', '합성 연구소', 'Laboratorio de fusión', 'Laboratório de fusão'],
  'merge.hint': ['Drag equal tiles together to make 32.', '拖动相同数字的方块，合成 32。', '同じ数字を重ねて32を作ろう。', '같은 숫자를 합쳐 32를 만드세요.', 'Une fichas iguales hasta llegar a 32.', 'Junte peças iguais até chegar a 32.'],
  fused: ['32 reached!', '成功合成 32！', '32 達成！', '32 달성!', '¡Llegaste a 32!', 'Você chegou a 32!'],
  best: ['Merges {moves} · Best {best}', '合成 {moves} 次 · 最大 {best}', '合成 {moves} 回 · 最大 {best}', '합성 {moves}회 · 최고 {best}', 'Fusiones {moves} · Máx. {best}', 'Fusões {moves} · Máx. {best}'],

  'idle.title': ['Sun Orchard', '阳光果园', '太陽の果樹園', '햇살 과수원', 'Huerto solar', 'Pomar solar'],
  'idle.hint': ['Collect suns. Trees earn more each second.', '点击收集阳光，种树后每秒都有收获。', '太陽を集めて木を植えると毎秒収穫。', '햇살을 모아 나무를 심으면 매초 수확해요.', 'Recoge soles. Los árboles generan más.', 'Colete sóis. Árvores geram mais.'],
  unsaved: ['Unsaved', '未保存', '未保存', '저장 안 됨', 'Sin guardar', 'Não salvo'],
  income: ['Suns {suns} · +{trees}/s', '阳光 {suns} · 每秒 +{trees}', '太陽 {suns} · 毎秒 +{trees}', '햇살 {suns} · 초당 +{trees}', 'Soles {suns} · +{trees}/s', 'Sóis {suns} · +{trees}/s'],
  tree: ['Plant tree · {cost} suns', '种树 · {cost} 阳光', '木を植える · 太陽 {cost}', '나무 심기 · 햇살 {cost}', 'Plantar · {cost} soles', 'Plantar · {cost} sóis'],

  'runner.title': ['Dune Dash', '沙丘疾跑', '砂丘ダッシュ', '모래 언덕 질주', 'Entre dunas', 'Nas dunas'],
  'runner.hint': ['Tap Jump or press Space to clear gates.', '点跳跃或按空格键，越过障碍。', 'ジャンプかスペースキーで越えよう。', '점프 또는 스페이스 키로 넘으세요.', 'Usa Saltar o la barra espaciadora.', 'Use Pular ou a barra de espaço.'],
  start: ['Start', '开始', 'スタート', '시작', 'Empezar', 'Iniciar'],
  Jump: ['Jump', '跳跃', 'ジャンプ', '점프', 'Saltar', 'Pular'],
  gates: ['Gates cleared · {score}', '已越过 {score} 道障碍', '越えた数 · {score}', '통과한 장애물 · {score}', 'Obstáculos · {score}', 'Obstáculos · {score}'],
  over: ['Run over · {score}', '跑酷结束 · {score}', '終了 · {score}', '종료 · {score}', 'Fin de carrera · {score}', 'Fim da corrida · {score}'],

  'virtual-pet.title': ['Pocket Sprout', '口袋芽芽', 'ポケットの芽', '주머니 새싹', 'Brote de bolsillo', 'Broto de bolso'],
  'virtual-pet.hint': ['Feed and play to earn five hearts.', '喂食后陪芽芽玩，集齐五颗爱心。', 'ごはんをあげて遊び、ハートを5つ集めよう。', '먹이를 주고 놀아서 하트 5개를 모으세요.', 'Dale de comer y juega para ganar 5 ♥.', 'Alimente e brinque para ganhar 5 ♥.'],
  feed: ['Feed', '喂食', 'ごはん', '먹이 주기', 'Alimentar', 'Alimentar'],
  play: ['Play', '玩耍', '遊ぶ', '놀기', 'Jugar', 'Brincar'],
  friends: ['Best friends!', '最佳伙伴！', '大親友！', '단짝 친구!', '¡Mejores amigos!', 'Melhores amigos!'],
  food: ['Food {food}/4 · ♥ {hearts}/5', '饱食度 {food}/4 · ♥ {hearts}/5', '満腹度 {food}/4 · ♥ {hearts}/5', '포만감 {food}/4 · ♥ {hearts}/5', 'Comida {food}/4 · ♥ {hearts}/5', 'Comida {food}/4 · ♥ {hearts}/5'],

  'dress-up.title': ['Studio Pop', '潮流工作室', 'ポップスタジオ', '팝 스튜디오', 'Estudio Pop', 'Estúdio Pop'],
  'dress-up.hint': ['Match hat and coat to the brief.', '按提示搭配帽子和外套的颜色。', '指定の色の帽子と上着に着替えよう。', '모자와 옷을 지정된 색으로 맞추세요.', 'Combina sombrero y abrigo según la guía.', 'Combine o chapéu e o casaco como indicado.'],
  hat: ['Hat', '帽子', '帽子', '모자', 'Sombrero', 'Chapéu'],
  coat: ['Coat', '外套', '上着', '외투', 'Abrigo', 'Casaco'],
  peach: ['Peach', '蜜桃色', '桃色', '복숭아색', 'Coral', 'Coral'],
  mint: ['Mint', '薄荷绿', 'ミント', '민트색', 'Menta', 'Menta'],
  honey: ['Honey', '蜂蜜黄', '黄色', '노란색', 'Miel', 'Mel'],
  brief: ['{n}/3 · {hat} hat + {coat} coat', '{n}/3 · {hat}帽子 + {coat}外套', '{n}/3 · 帽子 {hat} + 上着 {coat}', '{n}/3 · {hat} 모자 + {coat} 외투', '{n}/3 · Sombrero {hat} + abrigo {coat}', '{n}/3 · Chapéu {hat} + casaco {coat}'],
  complete: ['Collection complete!', '全部搭配完成！', '全コーデ完成！', '모든 코디 완성!', '¡Colección completa!', 'Coleção completa!'],

  'cards.title': ['Twin Symbols', '翻牌找朋友', 'ペア探し', '짝 찾기', 'Busca parejas', 'Encontre os pares'],
  'cards.hint': ['Flip two cards. Find all three pairs.', '每次翻两张牌，找出三对相同图案。', '2枚ずつめくって3組そろえよう。', '두 장씩 뒤집어 세 쌍을 찾으세요.', 'Voltea dos cartas y busca tres parejas.', 'Vire duas cartas e encontre três pares.'],
  pairs: ['Pairs {pairs}/3 · Turns {moves}', '配对 {pairs}/3 · 翻牌 {moves} 轮', '{pairs}/3 組 · {moves} 手', '{pairs}/3쌍 · 시도 {moves}회', 'Parejas {pairs}/3 · Turnos {moves}', 'Pares {pairs}/3 · Rodadas {moves}'],
  solved: ['All pairs! · Turns {moves}', '全部配对！共 {moves} 轮', '全組完成！ {moves} 手', '모두 성공! {moves}회', '¡Completado! · Turnos {moves}', 'Concluído! · Rodadas {moves}'],

  'interest-card.title': ['Find Your Tempo', '找到你的节奏', 'あなたのリズム', '나만의 리듬', 'Encuentra tu ritmo', 'Encontre seu ritmo'],
  'interest-card.hint': ['Swipe or tap an option.', '左右滑动卡片，或点击选项。', 'スワイプかタップで選ぼう。', '카드를 밀거나 선택지를 누르세요.', 'Desliza o toca una opción.', 'Deslize ou toque em uma opção.'],
  choice: ['Choice {n}/5', '选择 {n}/5', '質問 {n}/5', '선택 {n}/5', 'Pregunta {n}/5', 'Pergunta {n}/5'],
  either: ['{a} or {b}', '{a} 还是 {b}', '{a}と{b}', '{a} vs {b}', '{a} o {b}', '{a} ou {b}'],
  sunrise: ['Sunrise', '日出', '日の出', '일출', 'Amanecer', 'Amanhecer'],
  midnight: ['Midnight', '午夜', '真夜中', '한밤중', 'Medianoche', 'Meia-noite'],
  forest: ['Forest', '森林', '森', '숲', 'Bosque', 'Floresta'],
  city: ['City', '城市', '都会', '도시', 'Ciudad', 'Cidade'],
  book: ['Book', '读书', '読書', '독서', 'Libro', 'Livro'],
  party: ['Party', '派对', 'パーティー', '파티', 'Fiesta', 'Festa'],
  lake: ['Lake', '湖泊', '湖', '호수', 'Lago', 'Lago'],
  ocean: ['Ocean', '大海', '海', '바다', 'Océano', 'Oceano'],
  tea: ['Tea', '茶', 'お茶', '차', 'Té', 'Chá'],
  coffee: ['Coffee', '咖啡', 'コーヒー', '커피', 'Café', 'Café'],
  tempo: ['Your tempo', '你的节奏', '診断結果', '나의 리듬', 'Tu ritmo', 'Seu ritmo'],
  night: ['Electric night', '活力之夜', '刺激的な夜', '활기찬 밤', 'Noche vibrante', 'Noite vibrante'],
  morning: ['Quiet morning', '静谧清晨', '静かな朝', '고요한 아침', 'Mañana tranquila', 'Manhã tranquila'],

  'character.title': ['Echo Club', '回声俱乐部', 'エコークラブ', '메아리 클럽', 'Club del eco', 'Clube do eco'],
  'character.hint': ['Repeat the sequence from left to right.', '从左到右重复动作序列。', '左から順にまねしよう。', '왼쪽부터 순서대로 따라 하세요.', 'Repite de izquierda a derecha.', 'Repita da esquerda para a direita.'],
  Blink: ['Blink', '眨眼', 'まばたき', '깜빡', 'Parpadear', 'Piscar'],
  Wag: ['Wag', '摇尾巴', '尾を振る', '꼬리 흔들기', 'Menear', 'Abanar'],
  round: ['Round {round}/3 · Correct {step}', '第 {round}/3 轮 · 正确 {step} 次', '{round}/3 回戦 · 正解 {step}', '{round}/3 라운드 · 정답 {step}', 'Ronda {round}/3 · Aciertos {step}', 'Rodada {round}/3 · Acertos {step}'],
  won: ['Perfect performance!', '完美演出！', '大成功！', '완벽해요!', '¡Perfecto!', 'Perfeito!'],
  lost: ['Missed a beat!', '跟丢节奏了！', '惜しい！', '아쉬워요!', '¡Perdiste el ritmo!', 'Perdeu o ritmo!'],
  again: ['Restart to play again', '点击重新开始再玩一局', 'やり直して再挑戦', '다시 시작하세요', 'Reinicia para volver a jugar', 'Reinicie para jogar de novo'],
};

export const messages = Object.fromEntries(languages.map((locale, i) => [
  locale, Object.fromEntries(Object.entries(rows).map(([key, values]) => [key, values[i]])),
]));

export function translator(locale) {
  return createI18n({ locale, messages });
}

export function resolveLocale(...preferences) {
  for (const value of preferences) {
    const prefix = String(value || '').toLowerCase().split('-')[0];
    const match = languages.find((code) => code.split('-')[0] === prefix);
    if (match) return match;
  }
  return 'en';
}
