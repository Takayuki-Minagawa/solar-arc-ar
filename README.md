# 太陽軌道 ARビューア ＆ 天空日照グラフツール (Sunpath AR Viewer)

> **v0.1.0** — ビルド不要・依存ゼロの静的 Web アプリ（GitHub Pages 対応）  
> Zero-build, zero-npm-dependency static Web App for AR Solar Path visualization & Sky Daylight analysis.  
> 🌐 **Live Demo**: https://takayuki-minagawa.github.io/solar-arc-ar/

## 概要 / Overview

スマートフォンの背面カメラ・方位/傾きセンサー・オフライン天文計算（NOAA / Jean Meeus アルゴリズム）を組み合わせ、**対象日・夏至・春分秋分・冬至の太陽軌道**をリアルタイム AR 重ね描きし、周辺建物の輪郭（スカイライン）を考慮した**サンパス図（極座標天空投影図）**と**月別・季節別の日照時間グラフ**を作成する Web アプリです。

PC やセンサー非対応端末でも、画面ドラッグで 360° 空を見回せる **シミュレータモード** と **デモ建物シルエット読込** によりすべての分析・エクスポート機能を即座に試せます。

## 主な機能 / Features

- **完全ローカル・オフライン天文計算（`app/solar.js`）**
  - GPS・カメラ映像・スカイラインデータを外部サーバーへ一切送信しません。
  - GPS を使わない場合も、日本の主要 8 都市プリセット（札幌・仙台・東京・名古屋・大阪・広島・福岡・那覇）または手動緯度経度入力で動作します。
- **AR 太陽軌道ビュー ＆ シミュレータ空（`app/app.js`, `app/analysis.js`, `app/sensor.js`）**
  - 4 本の太陽軌道（対象日：実線 / 夏至：破線 / 春分秋分：一点鎖線 / 冬至：点線）を色＋線種＋時刻ラベルで識別表示。
  - iOS Safari（`webkitCompassHeading` + `requestPermission()`）および Android Chrome（`deviceorientationabsolute`）の双方に対応し、単位円ベクトル平滑化で `0°/360°` 境界の暴れを防止。
  - 建物付近の磁気誤差対策として、**手動方位オフセットスライダー（-180°〜+180°）**および**「現在太陽に合わせる」ワンタップ較正**を標準搭載。
  - 中央照準を建物屋根に合わせてタップ／長押しで 72 ビン（5°刻み）スカイラインを記録可能。
- **サンパス図 ＆ 月別日照時間分析**
  - 南上表示／北上表示切替可能な等距離天空投影サンパス図。
  - Chart.js v4.5.1 による 12 ヶ月理論可照時間 vs 実日照時間の棒グラフ比較（ダーク／ライトテーマ連動）。
  - AR 画像 PNG / サンパス図 PNG / 日照データ CSV / 復元用 JSON / 一括 ZIP（JSZip v3.10.1）出力・JSON インポート復元・Web Share API 対応。
- **アクセシビリティ・UX**
  - ダークテーマ（既定）／ライトテーマ（`[data-theme="light"]`）切替。
  - 日本語（既定）／英語切替、日英両対応の簡易マニュアル＆免責モーダル（`#helpModal` + `inert` 管理）。
  - Screen Wake Lock 管理、およびタブ切替・`visibilitychange`・`pagehide` 時のカメラ・センサー自動停止。

## 画面フロー / Screen Flow

1. `index.html`：概要・免責確認 → 利用規約・プライバシーポリシー同意 → センサー・権限診断（HTTPS / 方位 / カメラ / GPS）
2. 分岐：
   - **AR ビューへ進む**（カメラ＋方位センサー利用可能時）
   - **サンパス・シミュレータモードで進む**（PC・カメラ/GPS 不要）
3. `app/index.html`：
   - **AR ビュータブ**：カメラ／シミュレータ空＋太陽軌道＋方位較正＋スカイライン記録
   - **サンパス図・日照分析タブ**：極座標サンパス図＋月別グラフ＋季節別サマリー＋PNG/CSV/JSON/ZIP 保存・JSON 復元

## ローカル開発・テスト / Local Development & Tests

Node.js 22 以上のみ（`npm install` 不要）で構文チェックと単体テストを実行できます。

```bash
npm run check
npm test
```

ローカルでブラウザ確認する場合（例）：

```bash
python3 -m http.server 8080
# ブラウザで http://localhost:8080/ を開く
```

## 免責事項 / Disclaimer

- 本アプリは簡易的な日照確認・参考用途です。
- 特に鉄筋コンクリート造（RC）や鉄骨造（S）の建物内・周辺では磁気コンパスに大きな誤差が生じるため、必ず手動方位較正を併用してください。
- 建築基準法に基づく日影規制検討・採光計算・確認申請等の法的・専門判断には使用せず、専門 CAD・日影計算ソフトウェアを使用してください。
- 撮影時に太陽を肉眼で直接見つめないでください。

## ライセンス / License

- 本体：[MIT License](./LICENSE)
- サードパーティ（Chart.js v4.5.1 / JSZip v3.10.1）：[THIRD-PARTY-NOTICES](./THIRD-PARTY-NOTICES)
