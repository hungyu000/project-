# 遊戲邏輯架構文件 (Game Logic Architecture)

## 1. 核心模組規劃
- **遊戲狀態機 (State Manager)**：管理 `TITLE`（標題）、`PLAYING`（遊玩中）、`PAUSED`（暫停）、`ENDING`（結局）等狀態切換。
- **角色 / 數值系統 (Stats & Entities)**：管理 HP、道具欄、屬性與數值計算。
- **事件與對話系統 (Event / Dialogue)**：讀取 `story/` 劇本資料並觸發對應選項與分支結果。
- **存檔 / 讀檔系統 (Save / Load)**：負責進度序列化與讀取。

## 2. 開發待辦 (TODO)
- [ ] 決定開發語言與框架（例如：HTML/JS、Python Pygame、Godot 等）
- [ ] 定義資料格式（如 `logic/data/` 中的 JSON 結構）
- [ ] 實作主迴圈 (Game Loop) 與輸入控制
- [ ] 串接美術資源 (`art/`) 與音效觸發 (`audio/`)
