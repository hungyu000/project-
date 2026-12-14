# 遊戲美術設計規格書 (Art Spec) — 《元氣星核：像素地牢》

## 1. 視覺風格與色票
- **整體風格**：16-bit 俯視角地牢像素風 (Top-Down Pixel Roguelike)，高對比深色輪廓 (`#14121d`)，搭配明亮子彈與技能光暈。
- **主色調**：`#3b82f6`（星核藍）
- **輔助色**：`#1e1b2e`（地牢深紫灰）
- **強調色**：`#fbbf24`（寶箱金）、`#ef4444`（危險紅）、`#22d3ee`（能量青）

## 2. 資源規格清單
| 資源類型 | 解析度 / 尺寸 | 檔案格式 | 存放路徑 | 狀態 |
| :--- | :--- | :--- | :--- | :--- |
| 玩家英雄精靈 (騎士/遊俠/法師) | 64×64 px (16×16 像素 4x 無損放大) | PNG | `art/characters/hero_*.png` | ✅ 已完成 |
| 怪物精靈 (史萊姆/哥布林/骷髏/砲塔/刺客) | 64×64 px (透明背景) | PNG | `art/characters/enemy_*.png` | ✅ 已完成 |
| Boss 精靈 (暗影騎士王) | 96×96 px (24×24 像素 4x 放大) | PNG | `art/characters/boss_dark_knight.png` | ✅ 已完成 |
| NPC 與互動物件 (鐵匠/導師/商人/寶箱/木箱/炸藥桶) | 64×64 px (透明背景) | PNG | `art/characters/` | ✅ 已完成 |
| 場景地板與牆壁圖塊 (客廳/遺跡/熔岩/虛空/傳送門) | 64×64 px (無縫拼貼) | PNG | `art/backgrounds/` | ✅ 已完成 |
| 武器與 HUD 圖示 (8 把武器 + 血量/護甲/能量/金幣) | 64×64 px | PNG | `art/ui/` | ✅ 已完成 |
| 遊戲標題 Logo | 640×160 (向量) | SVG | `art/ui/title_logo.svg` | ✅ 已完成 |
| 戰鬥特效精靈 (爆炸/斬擊/命中/雷擊) | 64×64 px | PNG | `art/effects/` | ✅ 已完成 |
| 美術載入與渲染介面 | ES5 / 瀏覽器全域 `SoulCoreArt` | JS | `art/artEngine.js` | ✅ 已完成 |

## 3. 整合介面說明 (`art/artEngine.js`)
`logic/` 只需引入 `../art/artEngine.js`，即可透過 `window.SoulCoreArt` 呼叫：
- `SoulCoreArt.drawSprite(ctx, key, x, y, w, h, options)`：支援水平翻轉 (`flipX`)、旋轉 (`angle`)、受傷閃白 (`flashWhite`)、腳底陰影 (`shadow`)。
- `SoulCoreArt.themes`：取得客廳 (`lobby`)、地牢遺跡 (`dungeon`)、熔岩堡壘 (`lava`)、虛空王座 (`void`) 的地板圖塊與環境光色票。
