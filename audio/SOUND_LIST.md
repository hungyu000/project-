# 遊戲音效與音樂清單 (Sound List) — 《元氣星核：像素地牢》

本專案採用 8-bit / Chiptune 復古街機風格（22050 Hz / 16-bit PCM WAV），搭配 `audio/soundEngine.js` 實現 BGM 無縫循環與 SFX 多重疊音播放。

## 1. 背景音樂 (BGM)
| 編號 | 名稱 | 適用場景 | 檔案路徑 | 循環 (Loop) | 狀態 |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `bgm_title` | 星核序曲 | 標題畫面 | `audio/bgm/bgm_title.wav` | ✅ 是 | ✅ 已完成 |
| `bgm_lobby` | 騎士客廳小調 | 英雄大廳 / NPC 對話 | `audio/bgm/bgm_lobby.wav` | ✅ 是 | ✅ 已完成 |
| `bgm_dungeon` | 像素地牢進行曲 | 1-1 地牢遺跡 / 1-2 熔岩堡壘 | `audio/bgm/bgm_dungeon.wav` | ✅ 是 | ✅ 已完成 |
| `bgm_boss` | 暗影王座決戰 | 1-3 Boss 暗影騎士王戰 | `audio/bgm/bgm_boss.wav` | ✅ 是 | ✅ 已完成 |
| `bgm_victory` | 凱旋星光 | 通關勝利結算 | `audio/bgm/bgm_victory.wav` | ✅ 是 | ✅ 已完成 |

## 2. 互動與戰鬥音效 (SFX)
| 編號 | 名稱 | 觸發時機 | 檔案路徑 | 狀態 |
| :--- | :--- | :--- | :--- | :---: |
| `sfx_shoot_pistol` | 手槍 / 衝鋒槍射擊 | 輕武器開火 | `audio/sfx/sfx_shoot_pistol.wav` | ✅ 已完成 |
| `sfx_shoot_shotgun` | 霰彈槍 / 火箭砲轟鳴 | 重型爆發武器開火 | `audio/sfx/sfx_shoot_shotgun.wav` | ✅ 已完成 |
| `sfx_shoot_laser` | 雷射 / 法杖施放 | 能量光束與魔法彈 | `audio/sfx/sfx_shoot_laser.wav` | ✅ 已完成 |
| `sfx_sword_slash` | 近戰斬擊 | 長劍 / 星核刃揮砍與消彈 | `audio/sfx/sfx_sword_slash.wav` | ✅ 已完成 |
| `sfx_hit` | 命中反饋 | 子彈擊中怪物或木箱 | `audio/sfx/sfx_hit.wav` | ✅ 已完成 |
| `sfx_enemy_die` | 敵人擊破 | 怪物陣亡 / 炸藥桶爆破 | `audio/sfx/sfx_enemy_die.wav` | ✅ 已完成 |
| `sfx_player_hurt` | 角色受擊 | 玩家扣除血量或護甲 | `audio/sfx/sfx_player_hurt.wav` | ✅ 已完成 |
| `sfx_shield_break` | 護甲破裂 | 護甲歸零警告 | `audio/sfx/sfx_shield_break.wav` | ✅ 已完成 |
| `sfx_pickup_coin` | 拾取金幣 | 收集金幣 / 商店交易 | `audio/sfx/sfx_pickup_coin.wav` | ✅ 已完成 |
| `sfx_pickup_orb` | 拾取能量球 | 補充藍量或血瓶 | `audio/sfx/sfx_pickup_orb.wav` | ✅ 已完成 |
| `sfx_chest_open` | 開啟寶箱 | 寶箱房開啟獎勵 | `audio/sfx/sfx_chest_open.wav` | ✅ 已完成 |
| `sfx_skill` | 主動技能施放 | 雙持 / 翻滾 / 雷暴觸發 | `audio/sfx/sfx_skill.wav` | ✅ 已完成 |
| `sfx_portal` | 傳送門躍遷 | 進入地牢或前往下一層 | `audio/sfx/sfx_portal.wav` | ✅ 已完成 |
| `sfx_click` | 按鈕點擊 | UI 選項與對話切換 | `audio/sfx/sfx_click.wav` | ✅ 已完成 |
| `sfx_boss_roar` | Boss 咆哮 | 暗影騎士王登場與二階段狂暴 | `audio/sfx/sfx_boss_roar.wav` | ✅ 已完成 |

## 3. 角色語音節拍 (Voice Blips)
| 編號 | 名稱 | 適用角色 | 檔案路徑 | 狀態 |
| :--- | :--- | :--- | :--- | :---: |
| `voice_knight` | 英雄語音節拍 | 玩家英雄台詞 | `audio/voice/voice_knight.wav` | ✅ 已完成 |
| `voice_npc` | NPC 對話節拍 | 鐵匠 / 導師 / 神秘商人 | `audio/voice/voice_npc.wav` | ✅ 已完成 |
| `voice_boss` | Boss 低沉語音 | 暗影騎士王台詞 | `audio/voice/voice_boss.wav` | ✅ 已完成 |
