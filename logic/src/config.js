/**
 * 遊戲核心數值設定模組 (Config)
 * 分支：遊戲邏輯 (logic/src/)
 *
 * 與 logic/data/*.json 保持完全同步，讓遊戲無須後端伺服器即可在 file:// 下立即讀取數值表。
 */
(function (global) {
  'use strict';

  const HEROES = {
    knight: {
      id: 'knight',
      name: '騎士 阿爾托',
      hp: 7,
      armor: 6,
      energy: 200,
      speed: 225,
      critBonus: 0.05,
      startWeapon: 'pistol',
      secondWeapon: 'sword',
      skillName: '雙持狂暴',
      skillCooldown: 8.0,
      skillDuration: 5.0,
      sprite: 'hero_knight',
      color: '#3b82f6'
    },
    ranger: {
      id: 'ranger',
      name: '遊俠 莉亞',
      hp: 5,
      armor: 4,
      energy: 200,
      speed: 255,
      critBonus: 0.16,
      startWeapon: 'shotgun',
      secondWeapon: 'sword',
      skillName: '翻滾突襲',
      skillCooldown: 2.4,
      skillDuration: 0.42,
      sprite: 'hero_ranger',
      color: '#10b981'
    },
    wizard: {
      id: 'wizard',
      name: '法師 米菈',
      hp: 4,
      armor: 6,
      energy: 260,
      speed: 230,
      critBonus: 0.08,
      startWeapon: 'staff',
      secondWeapon: 'pistol',
      skillName: '星核雷暴',
      skillCooldown: 5.2,
      skillDuration: 0.35,
      sprite: 'hero_wizard',
      color: '#a855f7'
    }
  };

  const WEAPONS = {
    pistol: {
      id: 'pistol',
      name: '破舊手槍',
      rarity: 'common',
      type: 'ranged',
      damage: 4,
      energyCost: 0,
      cooldown: 0.24,
      bulletSpeed: 560,
      spread: 0.05,
      pellets: 1,
      critChance: 0.1,
      bulletColor: '#fde047',
      bulletRadius: 5,
      sprite: 'weapon_pistol',
      sfx: 'sfx_shoot_pistol'
    },
    sword: {
      id: 'sword',
      name: '騎士長劍',
      rarity: 'common',
      type: 'melee',
      damage: 8,
      energyCost: 0,
      cooldown: 0.36,
      range: 74,
      arc: 2.1,
      clearsBullets: true,
      critChance: 0.18,
      bulletColor: '#e2e8f0',
      sprite: 'weapon_sword',
      sfx: 'sfx_sword_slash'
    },
    shotgun: {
      id: 'shotgun',
      name: '獵人霰彈槍',
      rarity: 'rare',
      type: 'ranged',
      damage: 4,
      energyCost: 3,
      cooldown: 0.62,
      bulletSpeed: 520,
      spread: 0.42,
      pellets: 5,
      critChance: 0.12,
      bulletColor: '#fb923c',
      bulletRadius: 5,
      sprite: 'weapon_shotgun',
      sfx: 'sfx_shoot_shotgun'
    },
    smg: {
      id: 'smg',
      name: '速射衝鋒槍',
      rarity: 'rare',
      type: 'ranged',
      damage: 3,
      energyCost: 1,
      cooldown: 0.10,
      bulletSpeed: 620,
      spread: 0.14,
      pellets: 1,
      critChance: 0.08,
      bulletColor: '#facc15',
      bulletRadius: 4,
      sprite: 'weapon_smg',
      sfx: 'sfx_shoot_pistol'
    },
    laser: {
      id: 'laser',
      name: '星核雷射槍',
      rarity: 'epic',
      type: 'laser',
      damage: 12,
      energyCost: 4,
      cooldown: 0.46,
      range: 540,
      critChance: 0.2,
      bulletColor: '#22d3ee',
      sprite: 'weapon_laser',
      sfx: 'sfx_shoot_laser'
    },
    staff: {
      id: 'staff',
      name: '冰霜法杖',
      rarity: 'epic',
      type: 'ranged',
      damage: 6,
      energyCost: 4,
      cooldown: 0.44,
      bulletSpeed: 400,
      spread: 0.35,
      pellets: 3,
      homing: true,
      slows: true,
      critChance: 0.15,
      bulletColor: '#67e8f9',
      bulletRadius: 6,
      sprite: 'weapon_staff',
      sfx: 'sfx_shoot_laser'
    },
    bazooka: {
      id: 'bazooka',
      name: '火箭砲「大胖」',
      rarity: 'epic',
      type: 'ranged',
      damage: 18,
      energyCost: 6,
      cooldown: 0.88,
      bulletSpeed: 380,
      spread: 0.04,
      pellets: 1,
      explosiveRadius: 95,
      critChance: 0.12,
      bulletColor: '#ef4444',
      bulletRadius: 8,
      sprite: 'weapon_bazooka',
      sfx: 'sfx_shoot_shotgun'
    },
    starblade: {
      id: 'starblade',
      name: '聖光星核刃',
      rarity: 'legendary',
      type: 'melee_wave',
      damage: 13,
      energyCost: 2,
      cooldown: 0.34,
      range: 84,
      arc: 2.3,
      clearsBullets: true,
      bulletSpeed: 520,
      pierce: true,
      critChance: 0.25,
      bulletColor: '#a855f7',
      bulletRadius: 10,
      sprite: 'weapon_starblade',
      sfx: 'sfx_sword_slash'
    }
  };

  const ENEMIES = {
    slime: {
      id: 'slime',
      name: '毒液史萊姆',
      hp: 18,
      speed: 95,
      radius: 18,
      damage: 1,
      score: 40,
      coins: 2,
      energyDrops: 2,
      sprite: 'enemy_slime',
      behavior: 'chase_burst',
      attackCooldown: 2.1,
      bulletColor: '#4ade80'
    },
    goblin: {
      id: 'goblin',
      name: '哥布林槍手',
      hp: 22,
      speed: 105,
      radius: 18,
      damage: 1,
      score: 55,
      coins: 3,
      energyDrops: 2,
      sprite: 'enemy_goblin',
      behavior: 'strafe_shoot',
      attackCooldown: 1.65,
      bulletColor: '#f97316'
    },
    skeleton: {
      id: 'skeleton',
      name: '骷髏弓箭手',
      hp: 26,
      speed: 90,
      radius: 18,
      damage: 2,
      score: 70,
      coins: 3,
      energyDrops: 3,
      sprite: 'enemy_skeleton',
      behavior: 'spread_shoot',
      attackCooldown: 2.0,
      bulletColor: '#e879f9'
    },
    turret: {
      id: 'turret',
      name: '熔岩砲塔',
      hp: 42,
      speed: 0,
      radius: 22,
      damage: 2,
      score: 95,
      coins: 4,
      energyDrops: 3,
      sprite: 'enemy_turret',
      behavior: 'ring_shoot',
      attackCooldown: 1.85,
      bulletColor: '#fb923c'
    },
    assassin: {
      id: 'assassin',
      name: '暗影刺客',
      hp: 30,
      speed: 135,
      radius: 18,
      damage: 2,
      score: 90,
      coins: 4,
      energyDrops: 3,
      sprite: 'enemy_assassin',
      behavior: 'dash_charge',
      attackCooldown: 2.3,
      bulletColor: '#f43f5e'
    },
    boss_dark_knight: {
      id: 'boss_dark_knight',
      name: '暗影騎士王',
      hp: 340,
      speed: 115,
      radius: 38,
      damage: 2,
      score: 1000,
      coins: 30,
      energyDrops: 10,
      sprite: 'boss_dark_knight',
      behavior: 'boss',
      attackCooldown: 1.5,
      bulletColor: '#a855f7'
    }
  };

  const BUFFS = [
    {
      id: 'blue_shield',
      name: '藍盾防破',
      icon: '🛡️',
      desc: '護甲上限 +2，且護甲破盾時不會溢傷到生命值！'
    },
    {
      id: 'bounce_bullets',
      name: '子彈反彈',
      icon: '⚡',
      desc: '所有子彈撞牆可反彈一次，房間彈幕收割利器！'
    },
    {
      id: 'crit_energy',
      name: '元氣汲取',
      icon: '💎',
      desc: '暴擊率 +15%，且每次擊殺敵人額外回復 12 點能量！'
    },
    {
      id: 'max_hp',
      name: '生命強化',
      icon: '❤️',
      desc: '生命上限 +3 並立即回復 3 點生命值。'
    },
    {
      id: 'swift_boots',
      name: '疾風戰靴',
      icon: '💨',
      desc: '移動速度 +18%，技能冷卻縮短 20%！'
    },
    {
      id: 'heavy_firepower',
      name: '火力增幅',
      icon: '🔥',
      desc: '所有武器傷害 +25%，散彈武器額外多發射 2 顆彈丸！'
    }
  ];

  const RARITY_COLORS = {
    common: '#e2e8f0',
    rare: '#38bdf8',
    epic: '#c084fc',
    legendary: '#fbbf24'
  };

  const WEAPON_POOLS = {
    any: ['pistol', 'sword', 'shotgun', 'smg', 'laser', 'staff', 'bazooka', 'starblade'],
    chest: ['shotgun', 'smg', 'laser', 'staff', 'bazooka', 'starblade'],
    premium: ['laser', 'staff', 'bazooka', 'starblade']
  };

  function pickRandomWeapon(poolName, excludeIds) {
    const pool = (WEAPON_POOLS[poolName] || WEAPON_POOLS.chest).filter(function (id) {
      return !excludeIds || excludeIds.indexOf(id) === -1;
    });
    const source = pool.length > 0 ? pool : WEAPON_POOLS.any;
    return source[Math.floor(Math.random() * source.length)];
  }

  global.SoulCoreConfig = {
    TILE_SIZE: 48,
    HEROES: HEROES,
    WEAPONS: WEAPONS,
    ENEMIES: ENEMIES,
    BUFFS: BUFFS,
    RARITY_COLORS: RARITY_COLORS,
    pickRandomWeapon: pickRandomWeapon
  };
})(window);
