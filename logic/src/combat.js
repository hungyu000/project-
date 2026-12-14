/**
 * 戰鬥、武器射擊、近戰消彈與粒子特效系統 (Combat Engine)
 * 分支：遊戲邏輯 (logic/src/)
 */
(function (global) {
  'use strict';

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /**
   * 尋找最近且無牆壁遮擋的敵人（元氣騎士靈魂：自動鎖定！）
   */
  function findAutoAimTarget(player, enemies, map) {
    let best = null;
    let bestDist = 420;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d < bestDist && global.SoulCoreDungeon.hasLineOfSight(map, player.x, player.y, e.x, e.y)) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  /**
   * 護甲優先吸收傷害計算（含藍盾防破天賦）
   */
  function applyDamageToPlayer(player, rawDamage) {
    if (player.invulnTimer > 0 || player.dodgeTimer > 0) {
      return { blocked: true, shieldBroken: false, hpLost: 0 };
    }

    let dmg = Math.max(1, rawDamage);
    let shieldBroken = false;
    let hpLost = 0;
    const hadArmor = player.armor > 0;

    if (player.armor > 0) {
      const absorbed = Math.min(player.armor, dmg);
      player.armor -= absorbed;
      dmg -= absorbed;
      if (hadArmor && player.armor <= 0) {
        shieldBroken = true;
        // 藍盾防破：破盾當下溢出的傷害歸零
        if (player.buffs.blue_shield) {
          dmg = 0;
        }
      }
    }

    if (dmg > 0) {
      player.hp = Math.max(0, player.hp - dmg);
      hpLost = dmg;
    }

    player.invulnTimer = 0.72;
    player.timeSinceHit = 0;
    return { blocked: false, shieldBroken: shieldBroken, hpLost: hpLost };
  }

  /**
   * 觸發武器攻擊（支援遠程、散彈、雷射、追蹤法杖、爆破火箭、近戰消彈與劍氣）
   */
  function fireWeapon(game, weapon, aimAngle, offsetSide) {
    const p = game.player;
    const dmgMult = (p.buffs.heavy_firepower ? 1.25 : 1.0) * (p.shrineDamageBonus || 1.0);
    const critRate = (weapon.critChance || 0.1) + p.critBonus + (p.buffs.crit_energy ? 0.15 : 0);
    const forceCrit = p.forceCritTimer > 0;

    const muzzleDist = 22;
    const sideAngle = aimAngle + Math.PI / 2;
    const ox = p.x + Math.cos(aimAngle) * muzzleDist + Math.cos(sideAngle) * (offsetSide || 0);
    const oy = p.y + Math.sin(aimAngle) * muzzleDist + Math.sin(sideAngle) * (offsetSide || 0);

    game.playSfx(weapon.sfx || 'sfx_shoot_pistol');

    // 近戰揮砍 / 聖光劍氣
    if (weapon.type === 'melee' || weapon.type === 'melee_wave') {
      const range = weapon.range || 74;
      const arc = weapon.arc || 2.1;

      game.slashes.push({
        x: p.x,
        y: p.y,
        angle: aimAngle,
        range: range,
        arc: arc,
        color: weapon.bulletColor || '#e2e8f0',
        life: 0.18,
        maxLife: 0.18
      });

      // 元氣騎士核心機制：近戰消彈！
      if (weapon.clearsBullets) {
        for (let i = game.enemyBullets.length - 1; i >= 0; i--) {
          const b = game.enemyBullets[i];
          const dist = Math.hypot(b.x - p.x, b.y - p.y);
          const ang = Math.atan2(b.y - p.y, b.x - p.x);
          if (dist <= range + 14 && Math.abs(angleDiff(ang, aimAngle)) <= arc * 0.58) {
            game.spawnParticles(b.x, b.y, '#67e8f9', 5, 110);
            game.enemyBullets.splice(i, 1);
          }
        }
      }

      // 範圍內敵人傷害
      for (let i = 0; i < game.enemies.length; i++) {
        const e = game.enemies[i];
        if (e.hp <= 0) continue;
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        if (dist <= range + e.radius && Math.abs(angleDiff(ang, aimAngle)) <= arc * 0.6) {
          const isCrit = forceCrit || Math.random() < critRate;
          const dmg = Math.round(weapon.damage * dmgMult * (isCrit ? 2 : 1));
          game.damageEnemy(e, dmg, isCrit, Math.cos(ang) * 180, Math.sin(ang) * 180);
        }
      }

      // 木箱與炸藥桶破壞
      game.hitPropsInCone(p.x, p.y, aimAngle, range + 16, arc * 0.65, weapon.damage);

      if (weapon.type === 'melee_wave') {
        const isCrit = forceCrit || Math.random() < critRate;
        const dmg = Math.round(weapon.damage * 0.85 * dmgMult * (isCrit ? 2 : 1));
        game.playerBullets.push({
          x: ox,
          y: oy,
          vx: Math.cos(aimAngle) * weapon.bulletSpeed,
          vy: Math.sin(aimAngle) * weapon.bulletSpeed,
          radius: weapon.bulletRadius || 10,
          damage: dmg,
          crit: isCrit,
          color: weapon.bulletColor,
          pierce: true,
          hitIds: {},
          bounces: p.buffs.bounce_bullets ? 1 : 0,
          life: 1.2
        });
      }
      return;
    }

    // 即時貫穿雷射
    if (weapon.type === 'laser') {
      const maxRange = weapon.range || 520;
      let endX = ox;
      let endY = oy;
      const step = 10;
      const dx = Math.cos(aimAngle);
      const dy = Math.sin(aimAngle);
      for (let d = 0; d <= maxRange; d += step) {
        const px = ox + dx * d;
        const py = oy + dy * d;
        if (global.SoulCoreDungeon.isSolidTile(game.map, Math.floor(px / game.map.tileSize), Math.floor(py / game.map.tileSize))) {
          break;
        }
        endX = px;
        endY = py;
      }

      game.beams.push({
        x1: ox,
        y1: oy,
        x2: endX,
        y2: endY,
        color: weapon.bulletColor || '#22d3ee',
        life: 0.16,
        maxLife: 0.16
      });
      game.addShake(4);

      const segLen = Math.hypot(endX - ox, endY - oy);
      game.enemies.forEach(function (e) {
        if (e.hp <= 0) return;
        const t = Math.max(0, Math.min(1, ((e.x - ox) * (endX - ox) + (e.y - oy) * (endY - oy)) / (segLen * segLen || 1)));
        const cx = ox + t * (endX - ox);
        const cy = oy + t * (endY - oy);
        if (Math.hypot(e.x - cx, e.y - cy) <= e.radius + 10) {
          const isCrit = forceCrit || Math.random() < critRate;
          const dmg = Math.round(weapon.damage * dmgMult * (isCrit ? 2 : 1));
          game.damageEnemy(e, dmg, isCrit, dx * 90, dy * 90);
        }
      });
      game.hitPropsAlongLine(ox, oy, endX, endY, weapon.damage);
      game.spawnParticles(endX, endY, '#22d3ee', 8, 130);
      return;
    }

    // 一般遠程 / 霰彈 / 追蹤法杖 / 爆破火箭
    let pellets = weapon.pellets || 1;
    if (pellets > 1 && p.buffs.heavy_firepower) {
      pellets += 2;
    }
    const spread = weapon.spread || 0.05;

    for (let i = 0; i < pellets; i++) {
      let ang = aimAngle;
      if (pellets > 1) {
        const frac = pellets === 1 ? 0 : i / (pellets - 1) - 0.5;
        ang += frac * spread + (Math.random() - 0.5) * 0.05;
      } else {
        ang += (Math.random() - 0.5) * spread;
      }

      const isCrit = forceCrit || Math.random() < critRate;
      const dmg = Math.round(weapon.damage * dmgMult * (isCrit ? 2 : 1));

      game.playerBullets.push({
        x: ox,
        y: oy,
        vx: Math.cos(ang) * weapon.bulletSpeed,
        vy: Math.sin(ang) * weapon.bulletSpeed,
        radius: weapon.bulletRadius || 5,
        damage: dmg,
        crit: isCrit,
        color: isCrit ? '#fef08a' : weapon.bulletColor,
        homing: !!weapon.homing,
        slows: !!weapon.slows,
        explosiveRadius: weapon.explosiveRadius || 0,
        pierce: !!weapon.pierce,
        hitIds: {},
        bounces: p.buffs.bounce_bullets ? 1 : 0,
        life: 2.2
      });
    }

    game.spawnParticles(ox, oy, '#fef08a', 3, 80);
    if (weapon.explosiveRadius || pellets >= 5) {
      game.addShake(4.5);
    }
  }

  /**
   * 英雄主動技能觸發
   */
  function activateHeroSkill(game) {
    const p = game.player;
    if (p.skillTimer > 0) return false;

    const cdMult = p.buffs.swift_boots ? 0.8 : 1.0;
    p.skillTimer = p.hero.skillCooldown * cdMult;
    game.playSfx('sfx_skill');

    const storyHero = global.SoulCoreStory && global.SoulCoreStory.heroes && global.SoulCoreStory.heroes[p.hero.id];
    if (storyHero && storyHero.skillQuote) {
      game.addFloatingText(p.x, p.y - 34, storyHero.skillQuote, '#fef08a', 1.1);
    }

    if (p.hero.id === 'knight') {
      // 雙持狂暴：雙武器同時連射 5 秒
      p.dualWieldTimer = p.hero.skillDuration;
      game.spawnParticles(p.x, p.y, '#fbbf24', 18, 170);
      game.addShake(5);
    } else if (p.hero.id === 'ranger') {
      // 翻滾突襲：朝移動方向快速無敵翻滾 + 2 秒必出暴擊
      const ang = p.moveAngle !== null ? p.moveAngle : p.aimAngle;
      p.dodgeTimer = p.hero.skillDuration;
      p.dodgeVx = Math.cos(ang) * 520;
      p.dodgeVy = Math.sin(ang) * 520;
      p.forceCritTimer = 2.2;
      game.spawnParticles(p.x, p.y, '#10b981', 14, 150);
    } else if (p.hero.id === 'wizard') {
      // 星核雷暴：連鎖閃電打擊最多 5 名敵人並短暫麻痺
      const targets = game.enemies
        .filter(function (e) {
          return e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 380;
        })
        .sort(function (a, b) {
          return Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y);
        })
        .slice(0, 5);

      let prevX = p.x;
      let prevY = p.y;
      if (targets.length === 0) {
        game.spawnParticles(p.x, p.y, '#22d3ee', 16, 160);
      } else {
        targets.forEach(function (e) {
          game.beams.push({
            x1: prevX,
            y1: prevY,
            x2: e.x,
            y2: e.y,
            color: '#38bdf8',
            lightning: true,
            life: 0.28,
            maxLife: 0.28
          });
          e.stunTimer = Math.max(e.stunTimer || 0, 1.3);
          game.damageEnemy(e, 18, true, 0, 0);
          game.spawnParticles(e.x, e.y, '#67e8f9', 10, 140);
          prevX = e.x;
          prevY = e.y;
        });
        game.addShake(6);
      }
    }
    return true;
  }

  global.SoulCoreCombat = {
    angleDiff: angleDiff,
    findAutoAimTarget: findAutoAimTarget,
    applyDamageToPlayer: applyDamageToPlayer,
    fireWeapon: fireWeapon,
    activateHeroSkill: activateHeroSkill
  };
})(window);
