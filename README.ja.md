# nyanpix

[English](README.md)

[![こねる、首をかく、やんのかステップ、ケケケケ、飛びかかる 5 匹のドット絵猫](docs/media/hero.png)](https://k-k1.github.io/nyanpix/?lang=ja)

**[▶ ブラウザで遊ぶ](https://k-k1.github.io/nyanpix/?lang=ja)** · **[🎲 ランダムな猫に会う](https://k-k1.github.io/nyanpix/?lang=ja&cat=ffffffffffffffffffff)**

ドット絵の猫を、しぐさ × 柄 × 毛の長さの組み合わせで動かすライブラリです。画像ファイルは使わず、毎フレーム計算で描写します。
コアは依存なしの TypeScript で、React・canvas・ターミナル・PNG のどれでも使えます。

<table>
<tr><td align="center"><img src="docs/media/sit.png" width="144" alt="おすわり"><br>おすわり<br><code>sit</code></td><td align="center"><img src="docs/media/walk.png" width="144" alt="歩く"><br>歩く<br><code>walk</code></td><td align="center"><img src="docs/media/stand.png" width="144" alt="立つ"><br>立つ<br><code>stand</code></td><td align="center"><img src="docs/media/run.png" width="144" alt="走る"><br>走る<br><code>run</code></td><td align="center"><img src="docs/media/yawn.png" width="144" alt="あくび"><br>あくび<br><code>yawn</code></td></tr>
<tr><td align="center"><img src="docs/media/groom.png" width="144" alt="顔を洗う"><br>顔を洗う<br><code>groom</code></td><td align="center"><img src="docs/media/stretch.png" width="144" alt="伸びる"><br>伸びる<br><code>stretch</code></td><td align="center"><img src="docs/media/hiss.png" width="144" alt="シャー"><br>シャー<br><code>hiss</code></td><td align="center"><img src="docs/media/threaten.png" width="144" alt="威嚇"><br>威嚇<br><code>threaten</code></td><td align="center"><img src="docs/media/yanno-step.png" width="144" alt="やんのかステップ"><br>やんのかステップ<br><code>yanno-step</code></td></tr>
<tr><td align="center"><img src="docs/media/nuzzle.png" width="144" alt="甘える"><br>甘える<br><code>nuzzle</code></td><td align="center"><img src="docs/media/purr.png" width="144" alt="ゴロゴロ"><br>ゴロゴロ<br><code>purr</code></td><td align="center"><img src="docs/media/knead.png" width="144" alt="ふみふみ"><br>ふみふみ<br><code>knead</code></td><td align="center"><img src="docs/media/sleep.png" width="144" alt="ねむる"><br>ねむる<br><code>sleep</code></td><td align="center"><img src="docs/media/scratch.png" width="144" alt="首をかく"><br>首をかく<br><code>scratch</code></td></tr>
<tr><td align="center"><img src="docs/media/sneak.png" width="144" alt="忍び足"><br>忍び足<br><code>sneak</code></td><td align="center"><img src="docs/media/chatter.png" width="144" alt="ケケケケ"><br>ケケケケ<br><code>chatter</code></td><td align="center"><img src="docs/media/hunt.png" width="144" alt="お尻フリフリ"><br>お尻フリフリ<br><code>hunt</code></td><td align="center"><img src="docs/media/pounce.png" width="144" alt="飛びかかり"><br>飛びかかり<br><code>pounce</code></td></tr>
</table>

## 使い方

### npm（React・Node・バンドラ）

```sh
npm install nyanpix
```

```tsx
import { NyanPix } from 'nyanpix/react';

<NyanPix coat="calico" fur="long" motion="yawn" />
<NyanPix auto />                                             // 気まま: 自分で次の行動を選ぶ
<NyanPix roam={600} />                                       // 600px の中を歩きまわる
<NyanPix code="10d009000100204825" />                        // コードから再現
<NyanPix coat="black" motion="hiss" loop={false} onMotionEnd={() => {}} />
```

```ts
import { drawCat, encodeCat, decodeCat, randomCat } from 'nyanpix'; // drawCat は 1 フレームの RGBA
import { encodePng, renderMotion } from 'nyanpix/node';             // 透過 PNG / アニメーション PNG
```

型定義つきの素の ESM なので、Vite などのバンドラで設定もプラグインも不要です。React は 18 以上なら動きます。

### インストールせずに使う（HTML に 1 行）

HTML に次の `<script>` を加えるだけでいつでも猫を差し込めます。

```html
<script src="https://cdn.jsdelivr.net/npm/nyanpix@0.3.1"></script>
<nyan-pix coat="buchi" motion="yanno-step" seed="42"></nyan-pix>
```

jsDelivr は、npm で公開されているパッケージをそのまま読み込める無料の配信サービス（CDN）です。バージョンは固定することをお勧めします。新しいバージョンにより意図しない見た目や動作の変更を防げます。

`window.NyanPix` から `drawCat` や `encodeCat` なども直接呼ぶことができます。自分の canvas に描くときは `NyanPix.mountCat(canvas, { coat: 'kiji' })` を使ってください。
npm でインストールして `<nyan-pix>` を使うときは、`import 'nyanpix/element'` で指定します。

### アニメーション PNG を作る

このリポジトリをダウンロードして `node examples/export.ts <柄> <しぐさ>` を実行すると、`out/` にアニメーション PNG が作れます。

## 気まま

`auto` を付けると、猫が自分でしぐさを選んで動き続けます（毛づくろい → あくび → ゴロゴロ → ねむる、など）。直近 4 回のしぐさは選びません。

動く順番は、表示するたびに変わります。いつも同じ順番にしたいときは、`autoSeed={7}`（HTML では `auto-seed="7"`）のように番号を指定してください。`seed` は模様だけを決めます。

しぐさが切り替わると、`onMotionChange(id)` イベントで受信できます。`<nyan-pix auto>` では `motionchange` イベントです。React や canvas を使わないときは、`AutoCat` と `CatPlayer` を直接使います。

させたくないしぐさは `exclude` に並べます。`exclude={['hiss', 'threaten']}`、HTML では `<nyan-pix auto exclude="hiss threaten">` です。全部を除外することはできません。

## 歩きまわる

`roam` で横幅を決めると、猫がその中を歩いたり、走ったり、忍び足で進んだり、飛びかかったりします。途中でほかのしぐさもして、端まで来たら振り返ります。

```tsx
<NyanPix roam={600} scale={2} />                       // 画面上で 600px の幅
<NyanPix roam="fill" scale={2} exclude={['sleep']} />  // 置いた場所の幅いっぱい。眠らない
```

```html
<nyan-pix roam="fill" scale="2" exclude="sleep hiss"></nyan-pix>
```

`roam` を付けると、自動で気ままになります。歩くしぐさは、直近 4 回に入っていてもまた選ばれることがあります。
`auto={false}`（HTML では `auto="false"`）を付けると 1 つのしぐさだけを続けるので、`motion="walk"` なら行ったり来たりします。
`roam` と `exclude` はコードに入らないので、`code` と並べて指定してください。canvas を使わないときは、姿勢・位置・向きを返す `Roamer` を使います。

## 動きを減らす設定とエラー

OS で「視差効果を減らす」などの動きを減らす設定にしている人には、猫は静止画で表示されます。設定が変わると、その場で動き出したり止まったりします。

ブラウザが描画用の canvas を用意できなかったときは、`onError(error)` が 1 回呼ばれます（`<nyan-pix>` では `error` イベント）。代わりの表示に切り替えるときに使ってください。

## 体つき

| | 値 |
|---|---|
| `tail` | `long` `short` `bob`（まるい） `kinked`（かぎしっぽ） |
| `ears` | `upright` `folded`（折れ耳。さくら耳は見えません） |
| `age` | `adult` `kitten` |

## 目と耳

```tsx
<NyanPix coat="black" eyes="#7fb845" />
<NyanPix coat="white" eyes={{ left: '#4aa3e0', right: '#efc736' }} />  // オッドアイ
<NyanPix coat="kiji" sakuraEar="right" />                              // さくら耳
```

HTML では `<nyan-pix eyes="#4aa3e0 #efc736" sakura-ear="right">` と書きます（目は左・右の順）。左右は猫から見た向きで、`flip` で反転しても入れ替わりません。
猫らしい自然な目の色は `EYE_COLORS`（`blue` `aqua` `green` `yellow` `amber` `copper`）に用意しています。

## コード

`encodeCat` を使うと、猫の設定（柄・毛・しぐさ・気まま・体つき・seed・さくら耳・向き・速さ・ドット数）を 20 桁の 16 進数にできます。目や輪郭の色を変えると最大 38 桁になります。
`decodeCat` で元の設定に戻せます。最後の 2 桁は打ち間違いを見つけるためのものです。自作の柄やしぐさはコードにできません。

### ランダム指定

パーツの桁をすべて `f` にすると、そこだけ毎回ランダムになります。`ffffffffffffffffffff`（f が 20 個）なら全部ランダムになります。

```
2 0d 0 09 0001 00 00 20 48 xx
| |  | |  |    |  |  |  |  └ チェックサム（ff を指定するとチェックせずにスルーします）
| |  | |  |    |  |  |  └ 横のドット数（ff は標準の 72）
| |  | |  |    |  |  └ 速さ（ff は標準の 1）
| |  | |  |    |  └ フラグ（ff は目の色・さくら耳・向きがランダム）
| |  | |  |    └ 体つき（ff でしっぽ・耳・年齢がランダム）
| |  | |  └ 模様の seed（ffff でランダム）
| |  | └ しぐさ（7f でランダム、ff でランダム + 気まま）
| |  └ 毛の長さ（f でランダム）
| └ 柄（ff でランダム）
└ 版（f は今の版と同じ）
```

例: `20dfffffffffffffffff` は「三毛で、あとは全部おまかせ」という意味です。
コードを使わず、値でも指定できます: `<NyanPix coat="calico" seed="random" fur="random" />`、`encodeCat({ coat: 'calico', seed: 'random' })`。
画面に出ている間は同じ猫のままです。気に入った子を残したいときは、`rollCat(parseCat(code))` で猫を決めてから `encodeCat` に渡すと、その子のコードが手に入ります。`<nyan-pix>` では `element.currentCode` で読み取れます。

## 大きさ

`width` で横 24〜72 ドットを選べます（縦は横の 7/9）。縮小するのではなく、その大きさで描き直します。`scale` は、1 ドットを画面の何 px で表示するかの指定です（標準は 4）。
ドットの数はそのままで表示だけ小さくしたいときは、`scale` を下げます。`scale={1}` で 72×56px です。高精細な画面では、`scale={1 / devicePixelRatio}` まで下げてもくっきり表示されます。

| 横 | 見え方 |
|---|---|
| 72（標準） | すべて表示されます |
| 48 | 柄もしぐさもよく分かります。「シャー」などの文字は出ません |
| 36・32 | 目は 1 ドットになります。しぐさは分かります |
| 24（下限） | 猫であることと毛色は分かります。細かいしぐさや縞はつぶれます。ハートなどの効果は出ません |

## 柄と毛の長さ

<table>
<tr><td align="center"><img src="docs/media/coats/white.png" width="108" alt="白"><br>白<br><code>white</code></td><td align="center"><img src="docs/media/coats/black.png" width="108" alt="黒"><br>黒<br><code>black</code></td><td align="center"><img src="docs/media/coats/blue.png" width="108" alt="ブルー"><br>ブルー<br><code>blue</code></td><td align="center"><img src="docs/media/coats/blue-tabby.png" width="108" alt="ブルータビー"><br>ブルータビー<br><code>blue-tabby</code></td><td align="center"><img src="docs/media/coats/blue-white.png" width="108" alt="ブルー白"><br>ブルー白<br><code>blue-white</code></td><td align="center"><img src="docs/media/coats/cream.png" width="108" alt="クリーム"><br>クリーム<br><code>cream</code></td><td align="center"><img src="docs/media/coats/cream-white.png" width="108" alt="クリーム白"><br>クリーム白<br><code>cream-white</code></td></tr>
<tr><td align="center"><img src="docs/media/coats/red-tabby.png" width="108" alt="茶トラ"><br>茶トラ<br><code>red-tabby</code></td><td align="center"><img src="docs/media/coats/red-white.png" width="108" alt="茶白"><br>茶白<br><code>red-white</code></td><td align="center"><img src="docs/media/coats/kiji.png" width="108" alt="キジトラ"><br>キジトラ<br><code>kiji</code></td><td align="center"><img src="docs/media/coats/kiji-white.png" width="108" alt="キジ白"><br>キジ白<br><code>kiji-white</code></td><td align="center"><img src="docs/media/coats/saba.png" width="108" alt="サバトラ"><br>サバトラ<br><code>saba</code></td><td align="center"><img src="docs/media/coats/saba-white.png" width="108" alt="サバ白"><br>サバ白<br><code>saba-white</code></td><td align="center"><img src="docs/media/coats/classic-tabby.png" width="108" alt="クラシックタビー"><br>クラシックタビー<br><code>classic-tabby</code></td></tr>
<tr><td align="center"><img src="docs/media/coats/spotted.png" width="108" alt="スポット"><br>スポット<br><code>spotted</code></td><td align="center"><img src="docs/media/coats/tuxedo.png" width="108" alt="ハチワレ"><br>ハチワレ<br><code>tuxedo</code></td><td align="center"><img src="docs/media/coats/buchi.png" width="108" alt="白黒ブチ"><br>白黒ブチ<br><code>buchi</code></td><td align="center"><img src="docs/media/coats/calico.png" width="108" alt="三毛"><br>三毛<br><code>calico</code></td><td align="center"><img src="docs/media/coats/dilute-calico.png" width="108" alt="パステル三毛"><br>パステル三毛<br><code>dilute-calico</code></td><td align="center"><img src="docs/media/coats/tortie.png" width="108" alt="サビ"><br>サビ<br><code>tortie</code></td><td align="center"><img src="docs/media/coats/point.png" width="108" alt="ポイント"><br>ポイント<br><code>point</code></td></tr>
</table>

毛の長さ（`fur`）は `short` `medium` `long` の 3 種類です。

しぐさの id は、このページの最初の表にあります。`seed`（0〜65534）を変えると、同じ柄でもぶちや白の入り方が変わります。`randomCat()` は柄・毛・seed をまとめてランダムに選びます。

## 開発

```sh
npm run dev                            # 図鑑デモ
npm test && npm run typecheck
npm run cat -- calico yanno-step       # ターミナルで再生（トゥルーカラー・72 桁以上）
npm run media                          # このページの画像
npm run sheet                          # 全しぐさ・全柄の一覧画像を out/ へ
node examples/export.ts kiji walk      # アニメーション PNG とスプライトシート
node examples/bench.ts                 # 1 フレームの CPU 時間
```

設計と、しぐさ・柄の増やし方は [docs/design.ja.md](docs/design.ja.md) にまとめています。

## ライセンス

[MIT](LICENSE)
