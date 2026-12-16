/**
 * 遊戲美術資源載入與像素渲染引擎 (Art Engine)
 * 分支：遊戲美術 (art/)
 *
 * 提供給 logic/ 呼叫，負責載入角色、敵人、武器、地圖磚塊、UI 與特效精靈圖，
 * 並內建自動路徑偵測與色票主題，支援 file:// 與 HTTP 伺服器直接執行。
 */
(function (global) {
  'use strict';

  function detectBasePath() {
    const scripts = document.getElementsByTagName('script');
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].getAttribute('src') || '';
      if (src.indexOf('artEngine.js') !== -1) {
        return src.replace(/artEngine\.js(\?.*)?$/, '');
      }
    }
    return '../art/';
  }

  const BASE_PATH = detectBasePath();

  const SPRITE_MANIFEST = {
    // 玩家英雄
    hero_knight: 'characters/hero_knight.png',
    hero_ranger: 'characters/hero_ranger.png',
    hero_wizard: 'characters/hero_wizard.png',
    // 敵人與 Boss
    enemy_slime: 'characters/enemy_slime.png',
    enemy_goblin: 'characters/enemy_goblin.png',
    enemy_skeleton: 'characters/enemy_skeleton.png',
    enemy_turret: 'characters/enemy_turret.png',
    enemy_assassin: 'characters/enemy_assassin.png',
    boss_dark_knight: 'characters/boss_dark_knight.png',
    // NPC 與互動物件
    npc_blacksmith: 'characters/npc_blacksmith.png',
    npc_mentor: 'characters/npc_mentor.png',
    npc_merchant: 'characters/npc_merchant.png',
    chest_closed: 'characters/chest_closed.png',
    chest_open: 'characters/chest_open.png',
    crate: 'characters/crate.png',
    barrel_tnt: 'characters/barrel_tnt.png',
    // 背景與地板圖塊
    tile_floor_dungeon: 'backgrounds/tile_floor_dungeon.png',
    tile_floor_lava: 'backgrounds/tile_floor_lava.png',
    tile_floor_void: 'backgrounds/tile_floor_void.png',
    tile_floor_lobby: 'backgrounds/tile_floor_lobby.png',
    tile_wall: 'backgrounds/tile_wall.png',
    portal: 'backgrounds/portal.png',
    // 武器與 UI 圖示
    weapon_pistol: 'ui/weapon_pistol.png',
    weapon_sword: 'ui/weapon_sword.png',
    weapon_shotgun: 'ui/weapon_shotgun.png',
    weapon_smg: 'ui/weapon_smg.png',
    weapon_laser: 'ui/weapon_laser.png',
    weapon_staff: 'ui/weapon_staff.png',
    weapon_bazooka: 'ui/weapon_bazooka.png',
    weapon_starblade: 'ui/weapon_starblade.png',
    icon_heart: 'ui/icon_heart.png',
    icon_shield: 'ui/icon_shield.png',
    icon_energy: 'ui/icon_energy.png',
    icon_coin: 'ui/icon_coin.png',
    title_logo: 'ui/title_logo.svg',
    // 特效
    fx_explosion: 'effects/fx_explosion.png',
    fx_slash: 'effects/fx_slash.png',
    fx_hit: 'effects/fx_hit.png',
    fx_lightning: 'effects/fx_lightning.png'
  };

  const PALETTE = {
    primary: '#3b82f6',
    secondary: '#1e1b2e',
    accent: '#fbbf24',
    danger: '#ef4444',
    energy: '#22d3ee',
    shield: '#94a3b8',
    rare: '#38bdf8',
    epic: '#a855f7',
    legendary: '#f59e0b'
  };

  const FLOOR_THEMES = {
    lobby: {
      name: '騎士客廳',
      floorSprite: 'tile_floor_lobby',
      bgFill: '#24160e',
      wallTint: '#5c4033',
      ambientLight: 'rgba(251, 191, 36, 0.06)'
    },
    dungeon: {
      name: '地牢遺跡',
      floorSprite: 'tile_floor_dungeon',
      bgFill: '#141622',
      wallTint: '#334155',
      ambientLight: 'rgba(56, 189, 248, 0.05)'
    },
    lava: {
      name: '熔岩堡壘',
      floorSprite: 'tile_floor_lava',
      bgFill: '#1c1014',
      wallTint: '#57282b',
      ambientLight: 'rgba(249, 115, 22, 0.08)'
    },
    void: {
      name: '虛空王座',
      floorSprite: 'tile_floor_void',
      bgFill: '#110b1f',
      wallTint: '#3b2466',
      ambientLight: 'rgba(168, 85, 247, 0.10)'
    }
  };

  const images = {};
  const loadedFlags = {};
  let totalCount = 0;
  let loadedCount = 0;

  function preloadAll() {
    const keys = Object.keys(SPRITE_MANIFEST);
    totalCount = keys.length;
    keys.forEach((key) => {
      const img = new Image();
      img.onload = () => {
        loadedFlags[key] = true;
        loadedCount++;
      };
      img.onerror = () => {
        loadedFlags[key] = false;
        loadedCount++;
      };
      img.src = BASE_PATH + SPRITE_MANIFEST[key];
      images[key] = img;
    });
  }

  function isReady(key) {
    return !!(loadedFlags[key] && images[key] && images[key].complete && images[key].naturalWidth > 0);
  }

  function getSprite(key) {
    return isReady(key) ? images[key] : null;
  }

  function getAssetUrl(key) {
    return SPRITE_MANIFEST[key] ? BASE_PATH + SPRITE_MANIFEST[key] : '';
  }

  /**
   * 繪製像素精靈（支援翻轉、旋轉、受傷閃白與腳下陰影）
   */
  function drawSprite(ctx, key, x, y, w, h, options) {
    const opts = options || {};
    const img = getSprite(key);
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (opts.shadow) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(x, y + h * 0.42, w * 0.36, h * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(x, y);
    if (opts.angle) {
      ctx.rotate(opts.angle);
    }
    if (opts.flipX) {
      ctx.scale(-1, 1);
    }
    if (typeof opts.alpha === 'number') {
      ctx.globalAlpha = opts.alpha;
    }

    if (img) {
      if (opts.flashWhite) {
        ctx.filter = 'brightness(3.5) contrast(1.4)';
      }
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      // 備援方塊（圖片尚未載入完成時）
      ctx.fillStyle = opts.fallbackColor || '#38bdf8';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  preloadAll();

  global.SoulCoreArt = {
    version: '1.0.0',
    basePath: BASE_PATH,
    manifest: SPRITE_MANIFEST,
    palette: PALETTE,
    themes: FLOOR_THEMES,
    isReady: isReady,
    getSprite: getSprite,
    getAssetUrl: getAssetUrl,
    drawSprite: drawSprite,
    getProgress: function () {
      return totalCount === 0 ? 1 : loadedCount / totalCount;
    }
  };
})(window);
