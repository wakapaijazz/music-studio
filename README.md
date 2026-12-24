# Wakapai Music Studio

耳トレ、ジャズ和音の可視化、変拍子メトロノームを備えた静的な Web アプリです。ローカルではリポジトリのルートで `python -m http.server 8014 --bind 127.0.0.1` を実行し、`http://127.0.0.1:8014/` を開きます。

## ファイル構成

- `index.html`: 画面の構造、各コースの選択肢、ランキングの表示枠。
- `assets/studio.css`: サイト固有のレイアウトと基本の文字・色。`assets/site.css` は下記コマンドで生成する Tailwind CSS。
- `assets/studio-audio.js`: Web Audio と音源の読み込み・再生。
- `assets/studio-navigation.js`: タブ移動と画面共通の参照。
- `assets/studio-theme.js`: 配色の適用とブラウザへの設定保存。
- `assets/studio-metronome.js`: メトロノーム。
- `assets/studio-rhythm-game.js`: ポリリズム練習の試作、入力タイミングの採点。
- `assets/studio-chords.js`: ジャズ和音の表示と鍵盤。
- `assets/studio-ear-data.js`: 耳トレの定義、出題候補、状態、ランキング部門 ID。
- `assets/studio-ear.js`: 耳トレの操作、結果、ランキング。
- `assets/studio-init.js`: ページ読み込み時の初期化。
- `assets/ear-samples.mjs`: 音源の取得とサンプル再生。音源の出典は `assets/README.md` を参照。
- `tests/`: 出題・音楽理論・音源・画面操作などのテスト。

JavaScript は既存の HTML 内イベントとの互換性のため、`index.html` に記載した順序で通常のスクリプトとして読み込み、共通のスコープを使用します。依存関係を確認せずに順序を変更しないでください。外部ファイル化によって責務は分かれていますが、グローバルな状態の分離や ES モジュール化は今後の改善候補です。

## データと表示の変更

ランキングの保存先・形式は既存の Google Apps Script に依存します。`assets/studio-ear-data.js` の `EAR_RANKING_MODES` は保存 ID と画面の要素 ID の対応表であり、保存済みデータとの互換性を保つため、ID の変更には保存先の仕様確認が必要です。今週・今月のランキング要素は `index.html` にそれぞれ用意します。ブラウザからは回答履歴そのものではなく、集計値と正誤列を送信します。

本文色と背景色は `assets/studio.css` の `:root` に定義しています。画面の補助説明は原則 `text-xs`・`text-slate-400` 以上の読みやすさを基準とし、鍵盤など空間が限られる箇所は個別に調整しています。

配色はダーク、ライト、ネイビー、フォレストから選べます。選択は `localStorage` に保存し、利用できない場合も現在のページでは切り替えられます。配色ごとの色は `assets/studio.css` のテーマ定義で管理します。

ポリリズム練習の試作は、開始時の BPM を使用して4拍のカウントイン後に4小節を採点します。2・3・5等分を選べ、Great / Good / Bad と打ち逃しの平均から空振りを減点します。音声出力や入力の遅延により結果が変わるため、特に Bluetooth 接続では判定のずれが生じます。耳トレ②のスケール聴音は、Beginner / Easy / Medium / Hard / Super Hard の候補を累積で出題し、主音から1オクターブ上まで上行します。音の開始間隔はBeginnerとEasyが0.30秒、Mediumは0.25秒、Hardは0.20秒、Super Hardは0.15秒です。耳トレ①と同じ1分間チャレンジと難易度別ランキングを使います。3〜6音の絶対音感練習は耳トレ③にあり、時間制限・ランキングはありません。

Tailwind のクラスを HTML または JavaScript に追加・変更したときは、生成 CSS を更新します。動的に作る要素のクラスも含めるため、両方を走査対象にします。

```sh
npx --yes tailwindcss@3.4.17 -i scripts/tailwind-input.css -o assets/site.css --content 'index.html,assets/studio-*.js' --minify
```

## 確認

`node --test` でテストを実行します。テストは `index.html` に記載された順序でアプリのスクリプトを読み込みます。画面や音声に変更がある場合は、ローカル HTTP サーバー上で PC・スマホ幅の表示と実際の操作・発音も確認してください。ランキング送信のテストにはモックを使用します。
