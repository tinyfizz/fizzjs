# 2D キャラクターアニメーション

> キャラクターの検証には `fizzjs@0.10.0` と `@tinyfizz/fizzjs-rig@0.3.0` を使用します。再生時間は `PosePlayer.clipTimeMs` で取得します。更新時はボーンごとにスプリングを 1 つまでにしてください。対象が重複するとエラーになります。

[レッサーパンダの表情と帽子を切り替える](https://fizzjs.tinyfizz.com/character-slots/?lang=ja) · [シーンのソース](../../skills/fizzjs/assets/character-slots/scene.mjs) · [素材一覧](../../skills/fizzjs/assets/character-slots/character-art.json)

## パーツ別の画像を用意する

製品版のキャラクターや見た目を重視するデモでは、透過 PNG を事前に読み込み、各パーツを `Sprite` で表示します。仮の図形は試作やテストに使い、ベクター表現を意図した作品ではベクター素材を使います。

- 利用許諾を確認し、デザインサイズの原画を共通のキャンバスに保存します。ファイル名には `smile.png` のようにスロット内の種類を含めます。2 倍で書き出した 104 × 68 ピクセルの画像は、設計上の 52 × 34 単位で表示します。
- 回転しても隙間ができないように関節を重ねます。透明な余白を含む書き出し画像を基準に支点を記録し、`pivotX` と `pivotY` を正規化した `anchor` に渡します。頭を傾けて `zIndex` を確認します。
- 差し替える目や口は顔の下地に描き込みません。口の画像はすべて同じサイズと支点で書き出します。マウント前に全種類を読み込み、不足したファイルは名前を表示します。

## 再生中に表情と装飾を切り替える

サンプルの `scene.mjs` から `preloadTextures` と `createCharacter` をインポートします。`const textures = await preloadTextures(app)` で画像をまとめて読み込み、`const actor = createCharacter(textures)` でキャラクターを作ります。`actor.rig` の位置を決め、`scene.add(actor.rig)` で一度だけ追加し、`actor.poses.play('sway')` で体を揺らします。再生中に次のサンプルメソッドを試してください。

- **サイズと支点が同じ場合** — `actor.setExpression('laugh')` で既存の口の `Sprite.texture` を差し替えます。`smile`、`laugh`、`surprise` から選びます。未知の値は `smile` に戻ります。
- **形が異なる場合** — `actor.setAccessory('crown')` でボーンに取り付けた子ノードの `visible` を切り替えます。`cap` と `crown` は同時に表示しません。`none` または未知の値で両方を隠します。

目の制御は `BlinkController` に任せます。ノードと画像を再利用し、再生中の動作と再生位置を保ちます。動作中に全 9 通りを試し、`actor.snapshot()` と表示を照合します。位置ずれ、見切れ、帽子の重複、ノード数の増加がないか確認します。

リポジトリでは `npm run check:character`、SDK を導入したプロジェクトでは `node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --json` を実行します。自作の素材は対象端末でも確認してください。

## 自作キャラクターを検証する

`character-slots` フォルダー全体をコピーします。`character-art.json` で ID、ファイル名、サイズ、アンカー、関節位置を編集し、その中で `node sync-art.mjs` を実行すると、PNG を静的に参照する `art.mjs` が生成されます。`source/` の編集可能なレイヤーは Apache-2.0 ライセンスです。制限のある環境では `preloadTextures(app, urls)` に全パスを渡すか、デコード済み画像を `createCharacter(textures)` に渡します。

`--entry` を省くと対象は付属のレッサーパンダだけです。同じスロット、ボーン、揺れのクリップを使う場合は、信頼できるプロジェクトのルートで次を実行し、結果の `scope`、`id`、`resources` を確認します。骨格が異なる場合は検証スクリプトも調整してください。

```bash
node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
```

リポジトリの `npm run test:character-browser` で一時停止中の 9 通りの姿を基準画像と比較し、画像やレイヤーの障害を再現します。停止中は着せ替えやサイズ変更時に再描画します。暗い背景で白い縁を確認し、関節の重なり、口の支点、帽子の描画順を点検します。目の拡縮はまばたきコントローラーに任せます。

### 検証設定

[character-check.json](../../skills/fizzjs/assets/character-slots/character-check.json)

シーンは再生成した関節座標を使います。`character-check.json` に周期 `periodMs`、各トラックの最小変化幅 `minRange`、まばたきの回数、関節の許容誤差、スロットの初期値と描画順を設定します。スロット ID は素材一覧と合わせます。8 周期にわたり各操作を個別に検証します。同じキーと URL の同時読み込みは共有されます。キャッシュ済みの URL を変える前に `unload(key)` を呼びます。

`--json` ではログが標準エラーに、結果 1 件が標準出力に出ます。タイムアウトは既定で 15 秒です。デスクトップとモバイルではそれぞれ正常な表示を確認してから障害を注入します。`dist/regression/character-slots/` の `failures/` に予期しない差分、`faults/` に注入例が入ります。`expected.png`、`actual.png`、`diff.png`、`report.json` を確認します。`npm run test:consumer-browser` でパッケージを Vite で本番ビルドし、サブパスで検証できます。

### スキーマとエラー診断

[character-art.schema.json](https://fizzjs.tinyfizz.com/schemas/character-art.schema.json) · [character-check.schema.json](https://fizzjs.tinyfizz.com/schemas/character-check.schema.json)

以下のスキーマをエディターに設定できます。CLI はオフラインで検証します。PNG 全体を使う場合は `frame` を省きます。アトラスでは元画像のピクセル単位で `x`、`y`、`w`、`h` を指定し、画像を切り替えるときに更新します。初期ボタンと読み上げラベルを既定の姿に合わせてください。

`periodMs` はクリップの長さを `speed` の絶対値で割った値です。`PosePlayer.clipTimeMs` はループをまたいで進むミリ秒単位の時計です。逆再生では減少し、クリップ再生中以外は `null` です。`CHARACTER_PERIOD_MISMATCH` が出たら `issues[]` の `expectedMs` と `actualMs` を比較し、ボーン、ステップ、`hint` を確認します。

`restRotation` は静止角度をラジアンで示します。移動トラックの `bounds` は静止位置からの変位です。`maxClosedRatio` は開眼時に対する閉眼時の高さの上限です。`minClosedMs` と `maxClosedMs` で閉眼時間を指定します。頻度には自然なまばたきだけを数えます。CLI ではモバイルかデスクトップの一方だけでも検証できます。公式サンプルでは両方を使い、それぞれ静止状態 9 通りと、揺れ、まばたき、帽子の追従を含む 7 フレームを検証します。基準の PNG、色のサンプル、寸法、設定も照合します。

## 画像なしでボーンをテストする

タップでジャンプし、自動でまばたきするキャラクターを作ります。

Vite の空のエントリーファイルに貼り付けます。画像を使わず、3 つの円で描きます。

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

## ボーンの動き

`eyes` は `body` の子ボーンです。ジャンプすると両目も体に追従し、まばたきでは目の縦倍率だけが変わります。

シーンが `Rig2D` を更新するので、`rig.tick()` を重ねて呼ぶと二重に進みます。尾には `SpringFollow`、頭には `LookAt2D`、目には `BlinkController` を使えます。

## 図形からスプライトへ

PNG を読み込み、`part` や `image` を持つボーンに `resolvePart(def, bone)` で `Sprite` を返します。[デモ](../demo/)で高画質版とベクター版を比較できます。

着せ替えやコマアニメには `@tinyfizz/fizzjs-motion` の `Paperdoll2D` や `SpriteAnimator`、軌跡やヒットストップには `@tinyfizz/fizzjs-effects` を使います。

gzip で 35 KiB の上限は `core + 2d + juice + host/web` が対象です。追加パッケージと画像は別途計測してください。

## JSON の検証

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

FizzJS を導入したプロジェクトに Ajv を開発依存として追加し、ファイル名を置き換えます。ボーン参照の検証にはクリップを `clips` に含めます。

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```

ボーンごとにスプリングは1つまでです。JSON クリップは16ミリ秒以上にします。単発再生では最初と最後のキーの外側で端のポーズを保持します。`--json` でエラーを取得できます。

`speed: -1` で単発アニメーションを末尾から逆再生できます。速度がゼロまたは非有限値の場合、再生を中断せず `false` を返します。JSON Pointer は空白を保持し、`/` と `~` をエスケープします。 空文字列 `""` は文書のルートを指します。
