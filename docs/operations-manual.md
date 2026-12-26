# 運用マニュアル

『環喰 WAGURAI』を配る人、動かし続ける人向けの手引きです。

## ブラウザ版を動かす

```bash
bash scripts/setup.sh   # 依存を導入し、dist/ を作ります
npm start               # http://127.0.0.1:8123/ で配ります(自分の PC からだけ開けます)
```

止めるときは Ctrl+C を押します。`dist/` は静的なファイルだけなので、そのまま Web サーバーに置けます。

## ブラウザ版を公開する

添付の公開用リポジトリは、展開した WAGURAI の中身を新しいリポジトリの直下に配置します。過去の履歴や開発用の内部文書は不要です。

- 同梱済みの版をそのまま配る場合は Settings → Pages → Deploy from a branch → main → /docs を選びます。この方法では自動ビルドは不要です。更新時は npm run site の後、dist-site の中身を docs に上書きします。docs 内のマニュアルや画像は残します。
- ソースから毎回作る場合は Settings → Pages → GitHub Actions を選び、ブラウザ版の公開を手動実行します。公開リポジトリで動作します。依存関係の導入、テスト、ビルド後に dist-site を配信します。
- 本編は配信ルートの index.html から起動します。ローカルでの確認は npm ci → npm run site → dist-site/index.html の順です。pack はローカル起動用です。
- オリジンを変更するとブラウザの記録は別管理になります。同じオリジンでは従来の保存キーを使用します。

## Windows 版を作る

Linux で作ります。`unzip` が必要です。1つの exe にまとめるには、`makensis`(NSIS)も必要です。

1. Electron の[公式の配布物](https://github.com/electron/electron/releases/tag/v45.8.2)から、`electron-v45.8.2-win32-x64.zip` を取得します。
2. 次のコマンドを実行します。ハッシュが公式の値と違うときは、止まります。

```bash
npm run build
node tools/pack.mjs 出力先 electron-v45.8.2-win32-x64.zip
```

| できるもの | 使い方 |
|---|---|
| `出力先/WAGURAI.exe` | これだけを配れます。最初の起動で展開するため、少し待ちます |
| `出力先/WAGURAI/` | 展開済みのフォルダです。フォルダごと配ります |

### 確認用の版

すべての戦いと龍を、条件なしで選べる版です。ラスボスの2つの姿からも始められます。記録は、ふつうの版と分かれます(始めたときに、ふつうの版の記録を写します)。配布には使いません。

```bash
npm run build -- --debug
node tools/pack.mjs 出力先 electron-v45.8.2-win32-x64.zip --debug
```

ブラウザで開くときは、`dist-debug/` を配ります。

署名がないため、初めて開くときに Windows の警告が出ます。警告をなくすには、コード署名の証明書が必要です。

## 設定

環境変数や設定ファイルは、必要ありません。秘密情報も使いません。

## データ

| もの | 場所 |
|---|---|
| 記録と設定 | 遊んだ環境の localStorage(鍵は `wagurai.save.v1`。無限龍戦のセーブは `wagurai.save.v1.duel.auto` と `wagurai.save.v1.duel.hand`)。外には送りません |

前の版の記録は、起動したときに新しい形へ直します。記録を消すと、元には戻せません。

## 更新

1. `CHANGELOG.md` の `[Unreleased]` を、新しい版の見出しに移します。
2. `package.json` の `version` を上げます。exe の版の情報にも使います。公開するまでは `0.` で始め、ふだんの変更では最後の数字を1つだけ上げます(例: `0.1.3` → `0.1.4`)。`1.0.0` は、一般に公開する版に使います。
3. `bash scripts/setup.sh` と `bash scripts/test.sh` を通します。
4. Windows 版を作り直して、配ります。

three.js などの更新は、Dependabot が提案します。Electron は対象外のため、`tools/pack.mjs` の `SHA` を、公式の `SHASUMS256.txt` の値に手で書き換えます。

## 問題が起きたとき

| 症状 | 確かめること |
|---|---|
| ブラウザで真っ黒になる | WebGL2 が使えるか、`dist/` を作ったかを確かめます。`dist/index.html` は、直接開いても動きません。直接開いて遊ぶときは、`npm run site` で作る `dist-site/index.html` を使います |
| 音が出ない | 最初のクリックかキー操作のあとに鳴り始めます。`dist/audio/` があるかも確かめます |
| Windows 版が起動しない | 環境変数 `WAGURAI_SMOKE` に出力先を入れて起動すると、約15秒後に画像と状態を書き出して終わります |
