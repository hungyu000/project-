# 遊戲邏輯架構文件 (Game Logic Architecture) — 《元氣星核：像素地牢》

## 1. 技術選型與跨分支整合原則
- **開發技術**：HTML5 Canvas 2D + 原生 JavaScript（無外部框架依賴，可直接雙擊 `logic/index.html` 或透過本機伺服器啟動）。
- **四分支鬆耦合整合**：
  - `art/artEngine.js` → 注入 `window.SoulCoreArt`（像素精靈與樓層色票）；單獨測試 `遊戲邏輯` 分支時自動退回向量像素繪製。
  - `audio/soundEngine.js` → 注入 `window.SoulCoreAudio`（8-bit BGM 與 SFX）；缺失時自動靜音容錯。
  - `story/storyData.js` → 注入 `window.SoulCoreStory`（英雄台詞、NPC 對話、武器說明、Boss 與結局劇本）；缺失時使用內建精簡預設文案。

## 2. 核心模組結構
```text
logic/
├── index.html              # 主遊戲入口與 HUD / 對話框 / 天賦三選一 UI
├── ARCHITECTURE.md         # 本架構文件
├── data/
│   ├── heroes.json         # 三位英雄數值與六種地牢天賦定義
│   ├── weapons.json        # 八把武器數值（含近戰消彈、雷射、追蹤、爆破）
│   └── enemies.json        # 五種怪物與 Boss 暗影騎士王數值
├── src/
│   ├── styles.css          # 像素街機風格介面樣式
│   ├── config.js           # 瀏覽器端數值載入器（同步 data/*.json）
│   ├── dungeon.js          # 騎士客廳與隨機房間網格地牢生成器
│   ├── combat.js           # 自動瞄準、射擊、近戰消彈、技能、粒子與彈幕碰撞
│   └── game.js             # 主迴圈、狀態機、護甲自動回復、Boss AI、小地圖、存檔
└── tests/
    └── test_logic.html     # 自動化邏輯單元測試頁
```

## 3. 遊戲狀態機 (State Machine)
- `TITLE`：標題畫面與英雄選擇（騎士 / 遊俠 / 法師）
- `LOBBY`：騎士客廳自由探索，可與鐵匠/導師/商人對話，步入傳送門開始冒險
- `PLAYING`：隨機地牢探索與即時彈幕戰鬥（1-1 地牢遺跡 → 1-2 熔岩堡壘 → 1-3 虛空王座 Boss）
- `DIALOGUE`：NPC / 祭壇 / Boss 劇情對話視窗（含分支選項）
- `BUFF_SELECT`：通關樓層後「元氣天賦三選一」畫面
- `PAUSED`：暫停選單
- `VICTORY` / `DEFEAT`：結算畫面與最高分存檔 (`localStorage`)

## 4. 操作說明
- **移動**：`W A S D` 或 方向鍵
- **瞄準**：內建自動鎖定最近敵人（移動滑鼠即切換為精準手動瞄準）
- **攻擊 / 射擊**：滑鼠左鍵（按住連發）或 `J` 鍵
- **英雄主動技能**：`Space` 或 `Q` 或 滑鼠右鍵
- **切換雙武器**：`Tab`、`1` / `2` 或 滑鼠滾輪
- **互動（NPC / 寶箱 / 拾取武器 / 傳送門）**：`E` 鍵
- **暫停 / 靜音**：`P` / `Esc` 暫停、`M` 切換靜音
