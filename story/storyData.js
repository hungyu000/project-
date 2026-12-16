/**
 * 遊戲劇本與對話資料模組 (Story Data)
 * 分支：遊戲劇本 (story/)
 *
 * 將 story_data.json 結構以瀏覽器全域變數 window.SoulCoreStory 暴露，
 * 讓 logic/ 在 file:// 與 HTTP 環境下都能零延遲存取所有角色台詞、NPC 對話、武器介紹與結局劇本。
 */
(function (global) {
  'use strict';

  global.SoulCoreStory = {
    version: '1.0.0',
    title: '元氣星核：像素地牢',
    subtitle: 'SOUL CORE : PIXEL DUNGEON',
    prologue:
      '維繫大陸平衡的「星核水晶」被墮落的暗影騎士王奪走。選擇你的英雄，在騎士客廳整備武器，闖入隨機生成的像素地牢奪回星核吧！',
    heroes: {
      knight: {
        name: '騎士 阿爾托',
        title: '雙持狂熱者',
        desc: '均衡耐打的前鋒。技能「雙持狂暴」可在 5 秒內雙倍火力掃射全場！',
        selectQuote: '一把不夠？那就兩把一起上！',
        skillQuote: '雙持火力全開！！'
      },
      ranger: {
        name: '遊俠 莉亞',
        title: '彈幕舞者',
        desc: '高機動高暴擊。技能「翻滾突襲」能無敵穿彈並賦予 2 秒必爆！',
        selectQuote: '子彈太慢了，連我的圍巾都擦不到！',
        skillQuote: '閃避突襲，正中紅心！'
      },
      wizard: {
        name: '法師 米菈',
        title: '星核學者',
        desc: '超高能量上限。技能「星核雷暴」釋放連鎖閃電貫穿多名敵人並麻痺！',
        selectQuote: '星核的公式已經算好了——全部退場吧。',
        skillQuote: '星核雷暴，降臨！'
      }
    },
    npcs: {
      blacksmith: {
        name: '鐵匠 老錘',
        voice: 'voice_npc',
        greeting: '哈哈！只拿破舊手槍下地牢可撐不久！我這兒剛打好幾把好傢伙，要不要試試？',
        alreadyGifted: '剛剛給你的武器順手嗎？記得按 Tab 或 1/2 隨時切換雙武器喔！',
        choices: [
          { id: 'free_weapon', label: '領取鐵匠補給武器（本局免費一次）' },
          { id: 'chat', label: '聽老錘分享鍛造秘訣' }
        ],
        chatReply: '近戰長劍揮砍時能直接劈碎敵人的子彈！這可是元氣流派最經典的保命招式！'
      },
      mentor: {
        name: '導師 艾琳',
        voice: 'voice_npc',
        greeting: '歡迎回來，冒險者。北方的藍色傳送門通往地牢遺跡，出發前先領取祝福吧！',
        alreadyBlessed: '騎士團的護甲祝福已加護於你，祝你旗開得勝！',
        choices: [
          { id: 'blessing', label: '領取戰術祝福（護甲上限 +1）' },
          { id: 'tips', label: '查看戰鬥操作要訣' }
        ],
        tipsReply:
          'WASD 移動、自動瞄準鎖定敵人（也可滑鼠精準瞄準）、左鍵或 J 射擊、空白鍵或 Q 放技能、Tab 切武器、E 互動！'
      },
      merchant: {
        name: '神秘商人 莫斯',
        voice: 'voice_npc',
        greeting: '噓……只要有金幣，要藥水還是傳說武器我都變給你！',
        choices: [
          { id: 'buy_potion', label: '購買生命藥水（15 金幣：回滿血量）' },
          { id: 'buy_weapon', label: '抽神秘武器箱（25 金幣：稀有~傳說武器）' },
          { id: 'leave', label: '下次再來光顧' }
        ],
        noMoney: '金幣不夠呀朋友，進地牢打幾隻哥布林再來吧！'
      }
    },
    floors: {
      1: {
        code: '1-1',
        name: '地牢遺跡',
        theme: 'dungeon',
        intro: '潮濕古老的石磚通道在眼前展開。擊敗所有戰鬥房的魔物，尋找傳送門前進吧！'
      },
      2: {
        code: '1-2',
        name: '熔岩堡壘',
        theme: 'lava',
        intro: '熾熱岩漿照亮了地底堡壘！熔岩砲塔與暗影刺客已鎖定你的行蹤，小心走位！'
      },
      3: {
        code: '1-3',
        name: '虛空王座',
        theme: 'void',
        intro: '星核水晶的強烈波動就在前方……暗影騎士王正在王座深處等待最終決戰！'
      }
    },
    shrineEvent: {
      speaker: '古老星核祭壇',
      text: '祭壇散發柔和藍光，銘文寫著：「獻上代價，或汲取微光，星核將回應勇者。」',
      choices: [
        { id: 'pray_gold', label: '投入 15 金幣祈禱（回滿血 + 100 能量 + 攻擊加成）' },
        { id: 'absorb_free', label: '免費汲取星核能量（回復 80 能量與全額護甲）' },
        { id: 'leave', label: '轉身離開' }
      ]
    },
    weapons: {
      pistol: '老錘壓箱底的經典手槍，不耗藍、永遠可靠。',
      sword: '騎士團制式長劍，揮斬弧光可直接劈碎敵人彈幕！',
      shotgun: '貼臉五連散射，一發讓史萊姆懷疑人生。',
      smg: '超高射速的子彈風暴，小心別把能量條一口氣打空。',
      laser: '星核研究院出品，瞬間貫穿整排敵人的青藍光束。',
      staff: '蘊含冰霜星核的魔杖，發射追蹤冰晶減緩敵人腳步。',
      bazooka: '外號「大胖」的肩扛火箭砲，爆炸範圍驚人，附帶震撼餘波！',
      starblade: '【傳說】星核鑄造的聖光戰刃，近戰消彈同時斬出穿透劍氣！'
    },
    boss: {
      name: '暗影騎士王',
      intro: '又來了一批不自量力的騎士嗎……星核水晶的力量，豈是凡人能駕馭的！',
      phase2: '不錯的身手……但虛空真正的深淵，現在才正要甦醒！！！',
      defeat: '……原來，真正的星核之力……一直都在你們心中……'
    },
    endings: {
      victoryTitle: '星核奪還！地牢完全制霸',
      victoryText:
        '暗影騎士王化作星塵消散，星核水晶重新綻放青藍光輝！你帶著榮耀與戰利品凱旋歸來，騎士客廳將永遠傳頌這場像素傳奇！',
      defeatTitle: '緊急傳送撤離',
      defeatText:
        '你在彈幕中力竭倒下，緊急傳送符文將你送回了騎士客廳。導師艾琳說道：「別氣餒，整裝換把武器再戰一場吧！」'
    }
  };
})(window);
