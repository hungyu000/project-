# 遊戲邏輯架構文件 (Game Logic Architecture) — 《萬象神域：4D 元素象棋》

## 1. 模組職責 (`遊戲邏輯` 分支 — 純 C 語言版)
本分支實作純 C 語言的 **9×10 中國象棋規則引擎**、三種開局模式、三段難度 Alpha-Beta 智慧 AI、14 招動態輪換元素奧義技能、8 張 Roguelite 天賦卡、3D 雙向空間傳送門、英雄 Lv1–Lv3 進化、悔棋與結算系統，以及 **六大可選元素地圖 (`MAP_MAGMA` / `MAP_ICE` / `MAP_THUNDER` / `MAP_FOREST` / `MAP_OCEAN` / `MAP_COSMOS`)**。

```text
logic/
├── ARCHITECTURE.md         # 本架構文件
├── README.md               # 分支簡介與編譯說明
└── c/
    ├── game_types.h        # 共用核心資料結構（供 logic/c, art/c, audio/c, story/c 與 main.c 引用）
    ├── game_logic.h        # 遊戲邏輯引擎介面宣告
    ├── game_logic.c        # 9×10 象棋規則、神符、技能、傳送門、天賦卡、悔棋與結算實作
    ├── ai_engine.h         # Alpha-Beta 智慧對弈 AI 介面宣告
    ├── ai_engine.c         # 三段難度 Alpha-Beta 搜尋與 AI 技能決策實作
    └── test_logic_c.c      # 純 C 語言 12 項自動化單元測試
```

## 2. 六大元素地圖配置 (`MapId`)
- **`MAP_MAGMA`（熾焰熔岩煉獄）**：火山口黑曜石熔岩戰場，專屬大招「天降隕石」。
- **`MAP_ICE`（極境寒冰聖域）**：極光冰川晶柱聖殿，專屬大招「極冰封凍」。
- **`MAP_THUNDER`（紫雷天宮星穹）**：雷鳴雲巔浮空石陣，專屬大招「雷霆換位」。
- **`MAP_FOREST`（翡翠靈森秘境）**：月夜螢火神木聖域，專屬大招「萬木復甦」。
- **`MAP_OCEAN`（滄溟深海龍宮）**：珊瑚海底龍宮與發光水母川流，專屬大招「怒海狂濤」。
- **`MAP_COSMOS`（星辰虛空神殿）**：星象巨輪環繞的銀河神殿，專屬大招「黑洞坍縮」。

## 3. 編譯與執行單元測試
```bash
gcc -O2 -Wall -finput-charset=UTF-8 -fexec-charset=UTF-8 logic/c/game_logic.c logic/c/ai_engine.c logic/c/test_logic_c.c -o dist/test_logic_c.exe
```
