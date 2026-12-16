# 遊戲邏輯分支 (`遊戲邏輯`) — 《萬象神域：4D 元素象棋》（純 C 語言版）

- `ARCHITECTURE.md`：純 C 遊戲邏輯架構與六大元素地圖規則規格書
- `c/game_types.h`：四大分支（`logic/c`、`art/c`、`audio/c`、`story/c`）與 `main.c` 共用的核心資料結構定義
- `c/game_logic.h` / `c/game_logic.c`：完整 9×10 中國象棋規則、14 招動態輪換技能、8 張 Roguelite 天賦卡、3D 雙向傳送門、英雄進化、悔棋與結算系統
- `c/ai_engine.h` / `c/ai_engine.c`：三段難度 Alpha-Beta 剪枝 AI 與主動放招策略
- `c/test_logic_c.c`：12 項自動化規則單元測試（編譯方式見 `ARCHITECTURE.md`）
