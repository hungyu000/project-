/**
 * 《元氣星核：像素地牢》主遊戲引擎 (Game Loop & State Machine)
 * 分支：遊戲邏輯 (logic/src/)
 */
(function (global) {
  'use strict';

  const Cfg = global.SoulCoreConfig;
  const Dungeon = global.SoulCoreDungeon;
  const Combat = global.SoulCoreCombat;

  const SAVE_KEY = 'soulcore_pixel_dungeon_save_v1';

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { highScore: 0, clears: 0, totalKills: 0, runs: 0 };
  }

  function writeSave(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function getStory() {
    return global.SoulCoreStory || {
      title: '元氣星核：像素地牢',
      subtitle: 'SOUL CORE : PIXEL DUNGEON',
      prologue: '深入隨機生成的像素地牢，擊敗暗影騎士王，奪回星核水晶！',
      heroes: {},
      npcs: {},
      floors: {
        1: { code: '1-1', name: '地牢遺跡', theme: 'dungeon', intro: '清理魔物，尋找下層傳送門！' },
        2: { code: '1-2', name: '熔岩堡壘', theme: 'lava', intro: '小心熔岩砲塔與暗影刺客！' },
        3: { code: '1-3', name: '虛空王座', theme: 'void', intro: '暗影騎士王就在前方！' }
      },
      shrineEvent: {
        speaker: '古老星核祭壇',
        text: '獻上金幣或免費汲取星核微光。',
        choices: [
          { id: 'pray_gold', label: '投入 15 金幣祈禱（回滿血 + 能量 + 攻擊加成）' },
          { id: 'absorb_free', label: '免費汲取星核能量（+80 能量與全額護甲）' },
          { id: 'leave', label: '離開' }
        ]
      },
      weapons: {},
      boss: {
        name: '暗影騎士王',
        intro: '星核水晶的力量，豈是凡人能駕馭的！',
        phase2: '虛空真正的深淵，現在才正要甦醒！！！',
        defeat: '……真正的星核之力……在你們心中……'
      },
      endings: {
        victoryTitle: '星核奪還！地牢完全制霸',
        victoryText: '你擊敗了暗影騎士王，成功奪回星核水晶！',
        defeatTitle: '緊急傳送撤離',
        defeatText: '你在彈幕中倒下，已被送回騎士客廳。整裝再出發吧！'
      }
    };
  }

  class SoulCoreGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.saveData = loadSave();

      this.state = 'TITLE'; // TITLE, LOBBY, PLAYING, DIALOGUE, BUFF_SELECT, PAUSED, VICTORY, DEFEAT
      this.prevState = 'LOBBY';
      this.selectedHeroId = 'knight';

      this.keys = {};
      this.mouse = { x: 0, y: 0, down: false, activeTimer: 0 };
      this.camera = { x: 0, y: 0, shake: 0 };

      this.map = null;
      this.player = null;
      this.enemies = [];
      this.telegraphs = [];
      this.playerBullets = [];
      this.enemyBullets = [];
      this.drops = [];
      this.groundWeapons = [];
      this.particles = [];
      this.floatingTexts = [];
      this.slashes = [];
      this.beams = [];

      this.score = 0;
      this.kills = 0;
      this.runTime = 0;
      this.bannerTimer = 0;
      this.bannerTitle = '';
      this.bannerSub = '';
      this.nextEnemyUid = 1;
      this.pendingDialogueCallback = null;

      this.bindUI();
      this.bindInputs();
      this.resizeCanvas();
      this.renderTitleScreen();
      this.lastFrameTime = performance.now();
      requestAnimationFrame(this.loop.bind(this));
    }

    playBgm(key) {
      if (global.SoulCoreAudio) global.SoulCoreAudio.playBgm(key);
    }

    playSfx(key) {
      if (global.SoulCoreAudio) global.SoulCoreAudio.playSfx(key);
    }

    addShake(amount) {
      this.camera.shake = Math.min(18, Math.max(this.camera.shake, amount));
    }

    showBanner(title, sub, duration) {
      this.bannerTitle = title;
      this.bannerSub = sub || '';
      this.bannerTimer = duration || 3.2;
    }

    addFloatingText(x, y, text, color, life) {
      this.floatingTexts.push({
        x: x,
        y: y,
        text: text,
        color: color || '#ffffff',
        life: life || 0.85,
        maxLife: life || 0.85
      });
    }

    spawnParticles(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.3 + Math.random() * 0.7) * (speed || 120);
        this.particles.push({
          x: x,
          y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 4,
          color: color,
          life: 0.25 + Math.random() * 0.25,
          maxLife: 0.5
        });
      }
    }

    resizeCanvas() {
      const wrap = document.getElementById('canvasWrap');
      this.canvas.width = wrap.clientWidth || 960;
      this.canvas.height = wrap.clientHeight || 600;
    }

    bindUI() {
      const self = this;
      window.addEventListener('resize', function () {
        self.resizeCanvas();
      });

      document.getElementById('btnStartGame').addEventListener('click', function () {
        self.playSfx('sfx_click');
        self.startNewRun(self.selectedHeroId);
      });

      document.getElementById('btnMute').addEventListener('click', function () {
        if (global.SoulCoreAudio) {
          const m = global.SoulCoreAudio.toggleMute();
          this.textContent = m ? '🔇 靜音' : '🔊 音效';
        }
      });

      document.getElementById('btnPause').addEventListener('click', function () {
        self.togglePause();
      });

      document.getElementById('btnResume').addEventListener('click', function () {
        self.togglePause();
      });

      document.getElementById('btnBackTitle').addEventListener('click', function () {
        self.playSfx('sfx_click');
        self.goToTitle();
      });

      document.getElementById('btnRestartRun').addEventListener('click', function () {
        self.playSfx('sfx_click');
        self.startNewRun(self.selectedHeroId);
      });

      document.getElementById('btnResultTitle').addEventListener('click', function () {
        self.playSfx('sfx_click');
        self.goToTitle();
      });

      // 套用標題 Logo SVG（若已合併 遊戲美術 分支）
      const logoImg = document.getElementById('titleLogoImg');
      if (global.SoulCoreArt && global.SoulCoreArt.getAssetUrl('title_logo')) {
        logoImg.src = global.SoulCoreArt.getAssetUrl('title_logo');
        logoImg.style.display = 'block';
        document.getElementById('titleFallbackHeading').style.display = 'none';
      }
    }

    renderTitleScreen() {
      const story = getStory();
      document.getElementById('titlePrologue').textContent = story.prologue;
      document.getElementById('saveStatsBadge').textContent =
        '最高分 ' + this.saveData.highScore + ' ｜ 通關 ' + this.saveData.clears + ' 次 ｜ 總擊殺 ' + this.saveData.totalKills;

      const list = document.getElementById('heroSelectList');
      list.innerHTML = '';
      const self = this;

      ['knight', 'ranger', 'wizard'].forEach(function (hid) {
        const h = Cfg.HEROES[hid];
        const sh = (story.heroes && story.heroes[hid]) || {};
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'hero-card' + (self.selectedHeroId === hid ? ' selected' : '');
        const spriteUrl = global.SoulCoreArt ? global.SoulCoreArt.getAssetUrl(h.sprite) : '';
        const avatarHtml = spriteUrl
          ? '<img class="hero-avatar" src="' + spriteUrl + '" alt="' + h.name + '">'
          : '<div class="hero-avatar-box" style="background:' + h.color + '"></div>';

        card.innerHTML =
          avatarHtml +
          '<div class="hero-name">' + (sh.name || h.name) + '</div>' +
          '<div class="hero-role">' + (sh.title || h.skillName) + '</div>' +
          '<div class="hero-stats">❤️' + h.hp + '  🛡️' + h.armor + '  ⚡' + h.energy + '</div>' +
          '<div class="hero-skill">技能：' + h.skillName + '</div>' +
          '<div class="hero-desc">' + (sh.desc || '') + '</div>';

        card.addEventListener('click', function () {
          self.selectedHeroId = hid;
          self.playSfx('voice_knight');
          self.renderTitleScreen();
        });
        list.appendChild(card);
      });
    }

    goToTitle() {
      this.state = 'TITLE';
      document.getElementById('titleOverlay').classList.remove('hidden');
      document.getElementById('hudLayer').classList.add('hidden');
      document.getElementById('pauseOverlay').classList.add('hidden');
      document.getElementById('resultOverlay').classList.add('hidden');
      document.getElementById('dialogueOverlay').classList.add('hidden');
      document.getElementById('buffOverlay').classList.add('hidden');
      this.renderTitleScreen();
      this.playBgm('bgm_title');
    }

    bindInputs() {
      const self = this;
      window.addEventListener('keydown', function (e) {
        const k = e.key.toLowerCase();
        self.keys[k] = true;

        if (k === 'm') {
          if (global.SoulCoreAudio) {
            const m = global.SoulCoreAudio.toggleMute();
            document.getElementById('btnMute').textContent = m ? '🔇 靜音' : '🔊 音效';
          }
          return;
        }

        if (k === 'escape' || k === 'p') {
          if (self.state === 'PLAYING' || self.state === 'LOBBY' || self.state === 'PAUSED') {
            self.togglePause();
          }
          return;
        }

        if (self.state !== 'PLAYING' && self.state !== 'LOBBY') return;

        if (k === 'tab') {
          e.preventDefault();
          self.switchWeapon();
        } else if (k === '1') {
          self.selectWeaponSlot(0);
        } else if (k === '2') {
          self.selectWeaponSlot(1);
        } else if (k === ' ' || k === 'q') {
          e.preventDefault();
          Combat.activateHeroSkill(self);
        } else if (k === 'e') {
          self.tryInteract();
        }
      });

      window.addEventListener('keyup', function (e) {
        self.keys[e.key.toLowerCase()] = false;
      });

      this.canvas.addEventListener('mousemove', function (e) {
        const rect = self.canvas.getBoundingClientRect();
        self.mouse.x = e.clientX - rect.left;
        self.mouse.y = e.clientY - rect.top;
        self.mouse.activeTimer = 2.0;
      });

      this.canvas.addEventListener('mousedown', function (e) {
        if (e.button === 0) {
          self.mouse.down = true;
          self.mouse.activeTimer = 2.0;
        } else if (e.button === 2 && (self.state === 'PLAYING' || self.state === 'LOBBY')) {
          Combat.activateHeroSkill(self);
        }
      });

      window.addEventListener('mouseup', function (e) {
        if (e.button === 0) self.mouse.down = false;
      });

      this.canvas.addEventListener('contextmenu', function (e) {
        e.preventDefault();
      });

      this.canvas.addEventListener('wheel', function (e) {
        if (self.state === 'PLAYING' || self.state === 'LOBBY') {
          e.preventDefault();
          self.switchWeapon();
        }
      }, { passive: false });
    }

    togglePause() {
      if (this.state === 'PLAYING' || this.state === 'LOBBY') {
        this.prevState = this.state;
        this.state = 'PAUSED';
        document.getElementById('pauseOverlay').classList.remove('hidden');
      } else if (this.state === 'PAUSED') {
        this.state = this.prevState;
        document.getElementById('pauseOverlay').classList.add('hidden');
      }
    }

    startNewRun(heroId) {
      const hero = Cfg.HEROES[heroId] || Cfg.HEROES.knight;
      this.score = 0;
      this.kills = 0;
      this.runTime = 0;
      this.saveData.runs = (this.saveData.runs || 0) + 1;
      writeSave(this.saveData);

      this.player = {
        hero: hero,
        x: 0,
        y: 0,
        radius: 15,
        hp: hero.hp,
        maxHp: hero.hp,
        armor: hero.armor,
        maxArmor: hero.armor,
        energy: hero.energy,
        maxEnergy: hero.energy,
        speed: hero.speed,
        critBonus: hero.critBonus,
        coins: 20, // 出發贈送 20 金幣可在客廳/祭壇體驗互動
        weapons: [Cfg.WEAPONS[hero.startWeapon], Cfg.WEAPONS[hero.secondWeapon]],
        activeSlot: 0,
        fireTimer: 0,
        skillTimer: 0,
        dualWieldTimer: 0,
        dodgeTimer: 0,
        dodgeVx: 0,
        dodgeVy: 0,
        forceCritTimer: 0,
        invulnTimer: 0,
        timeSinceHit: 0,
        armorRegenAcc: 0,
        aimAngle: 0,
        moveAngle: null,
        facingLeft: false,
        walkPhase: 0,
        buffs: {},
        shrineDamageBonus: 1.0,
        npcGifted: false,
        npcBlessed: false
      };

      document.getElementById('titleOverlay').classList.add('hidden');
      document.getElementById('resultOverlay').classList.add('hidden');
      document.getElementById('pauseOverlay').classList.add('hidden');
      document.getElementById('hudLayer').classList.remove('hidden');

      this.loadLobby();
    }

    resetFloorEntities() {
      this.enemies = [];
      this.telegraphs = [];
      this.playerBullets = [];
      this.enemyBullets = [];
      this.drops = [];
      this.groundWeapons = [];
      this.particles = [];
      this.floatingTexts = [];
      this.slashes = [];
      this.beams = [];
    }

    loadLobby() {
      this.resetFloorEntities();
      this.map = Dungeon.generateLobby(Cfg.TILE_SIZE);
      this.player.x = this.map.spawnX;
      this.player.y = this.map.spawnY;
      this.camera.x = this.player.x;
      this.camera.y = this.player.y;
      this.state = 'LOBBY';
      this.playBgm('bgm_lobby');

      const sh = getStory().heroes && getStory().heroes[this.player.hero.id];
      this.showBanner('騎士客廳', (sh && sh.selectQuote) || '向 NPC 領取補給，步入北方傳送門開始地牢冒險！', 3.4);
      this.updateHUD();
    }

    enterFloor(floorNum) {
      this.resetFloorEntities();
      this.map = Dungeon.generateDungeon(floorNum, Cfg.TILE_SIZE);
      this.player.x = this.map.spawnX;
      this.player.y = this.map.spawnY;
      this.camera.x = this.player.x;
      this.camera.y = this.player.y;
      this.state = 'PLAYING';
      this.playSfx('sfx_portal');
      this.playBgm(floorNum === 3 ? 'bgm_boss' : 'bgm_dungeon');

      const fInfo = (getStory().floors && getStory().floors[floorNum]) || {
        code: '1-' + floorNum,
        name: '像素地牢',
        intro: '消滅所有敵人並前進！'
      };
      this.showBanner(fInfo.code + ' ' + fInfo.name, fInfo.intro, 3.6);
      this.updateHUD();
    }

    switchWeapon() {
      if (!this.player || this.player.weapons.length < 2) return;
      this.player.activeSlot = (this.player.activeSlot + 1) % this.player.weapons.length;
      this.playSfx('sfx_click');
      this.updateHUD();
    }

    selectWeaponSlot(idx) {
      if (!this.player || idx >= this.player.weapons.length) return;
      if (this.player.activeSlot !== idx) {
        this.player.activeSlot = idx;
        this.playSfx('sfx_click');
        this.updateHUD();
      }
    }

    giveWeapon(weaponId) {
      const w = Cfg.WEAPONS[weaponId];
      if (!w) return;
      const p = this.player;
      if (p.weapons.length < 2) {
        p.weapons.push(w);
        p.activeSlot = p.weapons.length - 1;
      } else {
        const dropped = p.weapons[p.activeSlot];
        p.weapons[p.activeSlot] = w;
        this.groundWeapons.push({
          weapon: dropped,
          x: p.x + (Math.random() - 0.5) * 32,
          y: p.y + 24,
          radius: 22
        });
      }
      this.addFloatingText(p.x, p.y - 28, '獲得 ' + w.name + '!', Cfg.RARITY_COLORS[w.rarity] || '#fbbf24', 1.2);
      this.updateHUD();
    }

    // --- 對話視窗系統 ---
    openDialogue(speaker, text, choices, voiceKey) {
      this.prevState = this.state;
      this.state = 'DIALOGUE';
      this.mouse.down = false;
      this.playSfx(voiceKey || 'voice_npc');

      document.getElementById('dialogueSpeaker').textContent = speaker;
      document.getElementById('dialogueText').textContent = text;
      const box = document.getElementById('dialogueChoices');
      box.innerHTML = '';

      const self = this;
      const list = choices && choices.length ? choices : [{ label: '確定 [繼續]', onSelect: null }];
      list.forEach(function (ch) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';
        btn.textContent = ch.label;
        btn.addEventListener('click', function () {
          self.playSfx('sfx_click');
          document.getElementById('dialogueOverlay').classList.add('hidden');
          self.state = self.prevState;
          if (typeof ch.onSelect === 'function') {
            ch.onSelect();
          }
        });
        box.appendChild(btn);
      });

      document.getElementById('dialogueOverlay').classList.remove('hidden');
    }

    // --- 天賦三選一系統 ---
    openBuffSelection(nextFloor) {
      this.prevState = 'PLAYING';
      this.state = 'BUFF_SELECT';
      this.mouse.down = false;

      const available = Cfg.BUFFS.filter((b) => !this.player.buffs[b.id]);
      const shuffled = available.sort(function () { return Math.random() - 0.5; }).slice(0, 3);
      if (shuffled.length === 0) {
        this.enterFloor(nextFloor);
        return;
      }

      const list = document.getElementById('buffCardList');
      list.innerHTML = '';
      const self = this;

      shuffled.forEach(function (buff) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'buff-card';
        card.innerHTML =
          '<div class="buff-icon">' + buff.icon + '</div>' +
          '<div class="buff-name">' + buff.name + '</div>' +
          '<div class="buff-desc">' + buff.desc + '</div>';
        card.addEventListener('click', function () {
          self.applyBuff(buff);
          document.getElementById('buffOverlay').classList.add('hidden');
          self.enterFloor(nextFloor);
        });
        list.appendChild(card);
      });

      document.getElementById('buffOverlay').classList.remove('hidden');
    }

    applyBuff(buff) {
      const p = this.player;
      p.buffs[buff.id] = true;
      this.playSfx('sfx_chest_open');
      if (buff.id === 'blue_shield') {
        p.maxArmor += 2;
        p.armor = p.maxArmor;
      } else if (buff.id === 'max_hp') {
        p.maxHp += 3;
        p.hp = Math.min(p.maxHp, p.hp + 3);
      } else if (buff.id === 'swift_boots') {
        p.speed = Math.round(p.speed * 1.18);
      }
      this.updateHUD();
    }

    // --- 互動邏輯 (E 鍵) ---
    getNearestInteractable() {
      const p = this.player;
      let best = null;
      let bestDist = 72;

      // 優先檢查地面武器
      for (let i = 0; i < this.groundWeapons.length; i++) {
        const gw = this.groundWeapons[i];
        const d = Math.hypot(gw.x - p.x, gw.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          best = { kind: 'ground_weapon', index: i, obj: gw, label: '拾取 ' + gw.weapon.name + ' [E]' };
        }
      }

      for (let i = 0; i < this.map.interactables.length; i++) {
        const it = this.map.interactables[i];
        if (it.type === 'portal' && !it.active) continue;
        if (it.type === 'chest' && it.opened) continue;
        if (it.type === 'shrine' && it.used) continue;
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          best = { kind: 'interactable', obj: it, label: it.label };
        }
      }
      return best;
    }

    tryInteract() {
      const near = this.getNearestInteractable();
      if (!near) return;

      if (near.kind === 'ground_weapon') {
        const gw = this.groundWeapons.splice(near.index, 1)[0];
        this.playSfx('sfx_pickup_orb');
        this.giveWeapon(gw.weapon.id);
        return;
      }

      const it = near.obj;
      const story = getStory();
      const p = this.player;

      if (it.type === 'portal') {
        if (this.map.isLobby) {
          this.enterFloor(1);
        } else if (this.map.floor < 3) {
          this.openBuffSelection(this.map.floor + 1);
        } else {
          this.triggerEnding(true);
        }
        return;
      }

      if (it.type === 'chest') {
        it.opened = true;
        this.playSfx('sfx_chest_open');
        const owned = p.weapons.map(function (w) { return w.id; });
        const wid = Cfg.pickRandomWeapon('chest', owned);
        this.groundWeapons.push({
          weapon: Cfg.WEAPONS[wid],
          x: it.x,
          y: it.y + 30,
          radius: 22
        });
        this.spawnParticles(it.x, it.y, '#fbbf24', 18, 150);
        this.addFloatingText(it.x, it.y - 22, '寶箱開啟！', '#fbbf24', 1.1);
        return;
      }

      if (it.type === 'shrine') {
        const se = story.shrineEvent;
        const self = this;
        this.openDialogue(se.speaker, se.text, [
          {
            label: se.choices[0].label,
            onSelect: function () {
              if (p.coins >= 15) {
                p.coins -= 15;
                p.hp = p.maxHp;
                p.energy = Math.min(p.maxEnergy, p.energy + 100);
                p.shrineDamageBonus += 0.15;
                it.used = true;
                self.playSfx('sfx_chest_open');
                self.addFloatingText(p.x, p.y - 30, '星核祝福！生命回滿 + 攻擊 +15%', '#38bdf8', 1.4);
                self.updateHUD();
              } else {
                self.addFloatingText(p.x, p.y - 26, '金幣不足 15！', '#ef4444', 1.0);
              }
            }
          },
          {
            label: se.choices[1].label,
            onSelect: function () {
              p.energy = Math.min(p.maxEnergy, p.energy + 80);
              p.armor = p.maxArmor;
              it.used = true;
              self.playSfx('sfx_pickup_orb');
              self.addFloatingText(p.x, p.y - 28, '回復 80 能量與全額護甲！', '#22d3ee', 1.2);
              self.updateHUD();
            }
          },
          { label: se.choices[2].label }
        ]);
        return;
      }

      if (it.type === 'npc') {
        this.handleNpcDialogue(it.npcKey);
      }
    }

    handleNpcDialogue(npcKey) {
      const story = getStory();
      const npc = (story.npcs && story.npcs[npcKey]) || { name: 'NPC', greeting: '祝你冒險順利！', choices: [] };
      const p = this.player;
      const self = this;

      if (npcKey === 'blacksmith') {
        if (p.npcGifted) {
          this.openDialogue(npc.name, npc.alreadyGifted || '祝你武運昌隆！', [
            { label: '聽老錘聊鍛造秘訣', onSelect: function () { self.openDialogue(npc.name, npc.chatReply || '近戰長劍可消彈！'); } },
            { label: '謝啦老錘！' }
          ]);
        } else {
          this.openDialogue(npc.name, npc.greeting, [
            {
              label: (npc.choices[0] && npc.choices[0].label) || '領取免費補給武器',
              onSelect: function () {
                p.npcGifted = true;
                const wid = Cfg.pickRandomWeapon('chest', p.weapons.map(function (w) { return w.id; }));
                self.playSfx('sfx_chest_open');
                self.giveWeapon(wid);
              }
            },
            {
              label: (npc.choices[1] && npc.choices[1].label) || '聽鍛造秘訣',
              onSelect: function () { self.openDialogue(npc.name, npc.chatReply || '近戰武器揮砍能劈碎子彈！'); }
            }
          ]);
        }
      } else if (npcKey === 'mentor') {
        if (p.npcBlessed) {
          this.openDialogue(npc.name, npc.alreadyBlessed || '祝你旗開得勝！', [
            { label: '查看操作說明', onSelect: function () { self.openDialogue(npc.name, npc.tipsReply || 'WASD 移動、左鍵射擊、Space 技能'); } },
            { label: '出發去地牢！' }
          ]);
        } else {
          this.openDialogue(npc.name, npc.greeting, [
            {
              label: (npc.choices[0] && npc.choices[0].label) || '領取戰術祝福（護甲 +1）',
              onSelect: function () {
                p.npcBlessed = true;
                p.maxArmor += 1;
                p.armor = p.maxArmor;
                self.playSfx('sfx_chest_open');
                self.addFloatingText(p.x, p.y - 28, '護甲上限 +1！', '#38bdf8', 1.2);
                self.updateHUD();
              }
            },
            {
              label: (npc.choices[1] && npc.choices[1].label) || '查看操作要訣',
              onSelect: function () { self.openDialogue(npc.name, npc.tipsReply || 'WASD 移動、左鍵射擊、Space 技能'); }
            }
          ]);
        }
      } else if (npcKey === 'merchant') {
        this.openDialogue(npc.name, npc.greeting, [
          {
            label: (npc.choices[0] && npc.choices[0].label) || '購買生命藥水（15 金幣）',
            onSelect: function () {
              if (p.coins >= 15) {
                p.coins -= 15;
                p.hp = p.maxHp;
                self.playSfx('sfx_pickup_coin');
                self.addFloatingText(p.x, p.y - 28, '生命已回滿！', '#4ade80', 1.1);
                self.updateHUD();
              } else {
                self.openDialogue(npc.name, npc.noMoney || '金幣不夠喔！');
              }
            }
          },
          {
            label: (npc.choices[1] && npc.choices[1].label) || '抽神秘武器箱（25 金幣）',
            onSelect: function () {
              if (p.coins >= 25) {
                p.coins -= 25;
                const wid = Cfg.pickRandomWeapon('premium', p.weapons.map(function (w) { return w.id; }));
                self.playSfx('sfx_chest_open');
                self.giveWeapon(wid);
              } else {
                self.openDialogue(npc.name, npc.noMoney || '金幣不夠喔！');
              }
            }
          },
          { label: (npc.choices[2] && npc.choices[2].label) || '下次再來' }
        ]);
      }
    }

    // --- 房間戰鬥波次與 Boss 生成 ---
    startRoomEncounter(room) {
      room.started = true;
      Dungeon.setRoomGates(this.map, room, true);
      this.playSfx('sfx_click');

      if (room.type === 'boss') {
        const bossStory = getStory().boss;
        this.playSfx('sfx_boss_roar');
        const self = this;
        this.openDialogue(bossStory.name, bossStory.intro, [
          {
            label: '奪回星核水晶！（開戰）',
            onSelect: function () {
              self.spawnBossInRoom(room);
            }
          }
        ], 'voice_boss');
      } else {
        room.wave = 1;
        this.spawnWaveInRoom(room);
      }
    }

    spawnWaveInRoom(room) {
      const floor = this.map.floor;
      const pool =
        floor === 1
          ? ['slime', 'goblin', 'skeleton']
          : floor === 2
          ? ['goblin', 'skeleton', 'turret', 'assassin']
          : ['skeleton', 'turret', 'assassin'];
      const count = room.type === 'portal' ? 4 + floor : 3 + floor + (room.wave - 1);

      for (let i = 0; i < count; i++) {
        const eid = pool[Math.floor(Math.random() * pool.length)];
        const pos = this.findSafeSpawnInRoom(room);
        this.telegraphs.push({
          x: pos.x,
          y: pos.y,
          enemyId: eid,
          roomId: room.id,
          timer: 0.72
        });
      }
    }

    spawnBossInRoom(room) {
      this.telegraphs.push({
        x: room.cx,
        y: room.cy - 20,
        enemyId: 'boss_dark_knight',
        roomId: room.id,
        timer: 0.85
      });
    }

    findSafeSpawnInRoom(room) {
      const ts = this.map.tileSize;
      for (let tries = 0; tries < 25; tries++) {
        const tx = room.tx + 2 + Math.floor(Math.random() * (room.tw - 4));
        const ty = room.ty + 2 + Math.floor(Math.random() * (room.th - 4));
        const x = (tx + 0.5) * ts;
        const y = (ty + 0.5) * ts;
        if (Dungeon.canStandAt(this.map, x, y, 20) && Math.hypot(x - this.player.x, y - this.player.y) > 125) {
          return { x: x, y: y };
        }
      }
      return { x: room.cx, y: room.cy };
    }

    materializeEnemy(t) {
      const def = Cfg.ENEMIES[t.enemyId] || Cfg.ENEMIES.slime;
      const scaleHp = t.enemyId === 'boss_dark_knight' ? 1 : 1 + (this.map.floor - 1) * 0.25;
      const maxHp = Math.round(def.hp * scaleHp);
      this.enemies.push({
        uid: this.nextEnemyUid++,
        def: def,
        id: def.id,
        roomId: t.roomId,
        x: t.x,
        y: t.y,
        vx: 0,
        vy: 0,
        radius: def.radius,
        hp: maxHp,
        maxHp: maxHp,
        attackTimer: 0.6 + Math.random() * 0.8,
        aiTimer: 0,
        phase2: false,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        flashTimer: 0,
        slowTimer: 0,
        stunTimer: 0,
        spiralAngle: 0,
        facingLeft: false
      });
      this.spawnParticles(t.x, t.y, '#ef4444', 10, 110);
    }

    damageEnemy(e, dmg, isCrit, kbX, kbY) {
      if (e.hp <= 0) return;
      e.hp -= dmg;
      e.flashTimer = 0.1;
      if (e.def.behavior !== 'boss' && e.def.speed > 0) {
        e.vx += (kbX || 0) * 0.4;
        e.vy += (kbY || 0) * 0.4;
      }
      this.playSfx('sfx_hit');
      this.addFloatingText(
        e.x + (Math.random() - 0.5) * 16,
        e.y - e.radius,
        (isCrit ? '💥' : '') + dmg,
        isCrit ? '#fde047' : '#ffffff',
        0.7
      );
      this.spawnParticles(e.x, e.y, isCrit ? '#fde047' : '#f87171', isCrit ? 7 : 4, 120);

      // Boss 二階段觸發
      if (e.def.behavior === 'boss' && !e.phase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
        e.phase2 = true;
        this.playSfx('sfx_boss_roar');
        this.addShake(10);
        const bossStory = getStory().boss;
        this.showBanner('暗影騎士王 — 狂暴二階段！', bossStory.phase2, 3.0);
        this.spawnParticles(e.x, e.y, '#a855f7', 28, 220);
      }

      if (e.hp <= 0) {
        this.onEnemyKilled(e);
      }
    }

    onEnemyKilled(e) {
      this.kills++;
      this.score += e.def.score;
      this.playSfx('sfx_enemy_die');
      this.spawnParticles(e.x, e.y, e.def.bulletColor || '#ef4444', 16, 170);

      if (this.player.buffs.crit_energy) {
        this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 12);
      }

      // 掉落金幣與藍量能量球
      for (let i = 0; i < (e.def.coins || 2); i++) {
        this.drops.push({
          type: 'coin',
          x: e.x + (Math.random() - 0.5) * 28,
          y: e.y + (Math.random() - 0.5) * 28,
          value: 2
        });
      }
      for (let i = 0; i < (e.def.energyDrops || 2); i++) {
        this.drops.push({
          type: 'energy',
          x: e.x + (Math.random() - 0.5) * 32,
          y: e.y + (Math.random() - 0.5) * 32,
          value: 10
        });
      }
      if (Math.random() < 0.16) {
        this.drops.push({ type: 'heart', x: e.x, y: e.y, value: 2 });
      }

      if (e.def.behavior === 'boss') {
        this.addShake(14);
        const bossStory = getStory().boss;
        this.showBanner('暗影騎士王 已被擊敗！', bossStory.defeat, 4.0);
        // 掉落傳說武器或進入凱旋門
        this.groundWeapons.push({
          weapon: Cfg.WEAPONS.starblade,
          x: e.x,
          y: e.y + 32,
          radius: 22
        });
      }
    }

    // --- 木箱與炸藥桶破壞 ---
    hitProp(prop, dmg) {
      prop.hp -= dmg;
      this.spawnParticles(prop.x, prop.y, prop.type === 'barrel' ? '#f97316' : '#d97706', 5, 90);
      if (prop.hp <= 0) {
        if (prop.type === 'barrel') {
          this.triggerExplosion(prop.x, prop.y, 115, 24);
        } else {
          this.playSfx('sfx_hit');
          this.drops.push({ type: 'energy', x: prop.x, y: prop.y, value: 12 });
          if (Math.random() < 0.5) {
            this.drops.push({ type: 'coin', x: prop.x + 8, y: prop.y, value: 2 });
          }
        }
      }
    }

    hitPropsInCone(ox, oy, aimAngle, range, halfArc, dmg) {
      for (let i = this.map.props.length - 1; i >= 0; i--) {
        const pr = this.map.props[i];
        const d = Math.hypot(pr.x - ox, pr.y - oy);
        const a = Math.atan2(pr.y - oy, pr.x - ox);
        if (d <= range + pr.radius && Math.abs(Combat.angleDiff(a, aimAngle)) <= halfArc) {
          this.hitProp(pr, dmg);
          if (pr.hp <= 0) this.map.props.splice(i, 1);
        }
      }
    }

    hitPropsAlongLine(x1, y1, x2, y2, dmg) {
      const segLen = Math.hypot(x2 - x1, y2 - y1) || 1;
      for (let i = this.map.props.length - 1; i >= 0; i--) {
        const pr = this.map.props[i];
        const t = Math.max(0, Math.min(1, ((pr.x - x1) * (x2 - x1) + (pr.y - y1) * (y2 - y1)) / (segLen * segLen)));
        const cx = x1 + t * (x2 - x1);
        const cy = y1 + t * (y2 - y1);
        if (Math.hypot(pr.x - cx, pr.y - cy) <= pr.radius + 10) {
          this.hitProp(pr, dmg);
          if (pr.hp <= 0) this.map.props.splice(i, 1);
        }
      }
    }

    triggerExplosion(x, y, radius, damage) {
      this.playSfx('sfx_enemy_die');
      this.addShake(9);
      this.spawnParticles(x, y, '#f97316', 24, 210);
      this.spawnParticles(x, y, '#fde047', 12, 130);
      this.slashes.push({
        x: x,
        y: y,
        explosion: true,
        range: radius,
        color: '#f97316',
        life: 0.24,
        maxLife: 0.24
      });

      this.enemies.forEach((e) => {
        if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
          this.damageEnemy(e, damage, true, 0, 0);
        }
      });

      // 連鎖引爆鄰近炸藥桶
      for (let i = this.map.props.length - 1; i >= 0; i--) {
        const pr = this.map.props[i];
        if (pr.hp > 0 && Math.hypot(pr.x - x, pr.y - y) <= radius) {
          pr.hp = 0;
          const removed = this.map.props.splice(i, 1)[0];
          if (removed.type === 'barrel') {
            this.triggerExplosion(removed.x, removed.y, 110, 22);
          }
        }
      }
    }

    triggerEnding(victory) {
      this.state = victory ? 'VICTORY' : 'DEFEAT';
      this.mouse.down = false;

      if (this.score > this.saveData.highScore) this.saveData.highScore = this.score;
      if (victory) this.saveData.clears = (this.saveData.clears || 0) + 1;
      this.saveData.totalKills = (this.saveData.totalKills || 0) + this.kills;
      writeSave(this.saveData);

      this.playBgm(victory ? 'bgm_victory' : 'bgm_lobby');

      const endings = getStory().endings;
      document.getElementById('resultTitle').textContent = victory ? endings.victoryTitle : endings.defeatTitle;
      document.getElementById('resultTitle').className = victory ? 'result-win' : 'result-lose';
      document.getElementById('resultText').textContent = victory ? endings.victoryText : endings.defeatText;
      document.getElementById('resultStats').innerHTML =
        '<span>🏆 分數：<b>' + this.score + '</b></span>' +
        '<span>💀 擊殺：<b>' + this.kills + '</b></span>' +
        '<span>⏱️ 時間：<b>' + Math.floor(this.runTime) + 's</b></span>' +
        '<span>👑 最高分：<b>' + this.saveData.highScore + '</b></span>';

      document.getElementById('resultOverlay').classList.remove('hidden');
    }

    // --- 主更新迴圈 ---
    update(dt) {
      if (this.state !== 'PLAYING' && this.state !== 'LOBBY') return;

      if (this.state === 'PLAYING') this.runTime += dt;
      if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.mouse.activeTimer > 0) this.mouse.activeTimer = Math.max(0, this.mouse.activeTimer - dt);

      this.updatePlayer(dt);
      this.updateRoomProgression(dt);
      this.updateEnemies(dt);
      this.updateBullets(dt);
      this.updateDrops(dt);
      this.updateEffects(dt);
      this.updateCamera(dt);
      this.updateHUD();
    }

    updatePlayer(dt) {
      const p = this.player;
      p.fireTimer = Math.max(0, p.fireTimer - dt);
      p.skillTimer = Math.max(0, p.skillTimer - dt);
      p.dualWieldTimer = Math.max(0, p.dualWieldTimer - dt);
      p.forceCritTimer = Math.max(0, p.forceCritTimer - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);

      // 護甲自動回復（元氣騎士經典機制：3.5 秒未受傷開始快速回盾）
      p.timeSinceHit += dt;
      if (p.timeSinceHit >= 3.5 && p.armor < p.maxArmor) {
        p.armorRegenAcc += dt;
        if (p.armorRegenAcc >= 0.85) {
          p.armorRegenAcc = 0;
          p.armor = Math.min(p.maxArmor, p.armor + 1);
          this.spawnParticles(p.x, p.y, '#38bdf8', 5, 60);
        }
      }

      // 移動控制
      let mx = 0;
      let my = 0;
      if (this.keys['w'] || this.keys['arrowup']) my -= 1;
      if (this.keys['s'] || this.keys['arrowdown']) my += 1;
      if (this.keys['a'] || this.keys['arrowleft']) mx -= 1;
      if (this.keys['d'] || this.keys['arrowright']) mx += 1;

      let vx = 0;
      let vy = 0;
      if (p.dodgeTimer > 0) {
        p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
        vx = p.dodgeVx;
        vy = p.dodgeVy;
        this.spawnParticles(p.x, p.y, '#10b981', 1, 40);
      } else if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        p.moveAngle = Math.atan2(my, mx);
        vx = mx * p.speed;
        vy = my * p.speed;
        p.walkPhase += dt * 12;
      } else {
        p.moveAngle = null;
      }

      const nx = p.x + vx * dt;
      const ny = p.y + vy * dt;
      if (Dungeon.canStandAt(this.map, nx, p.y, p.radius)) p.x = nx;
      if (Dungeon.canStandAt(this.map, p.x, ny, p.radius)) p.y = ny;

      // 瞄準邏輯：自動鎖定最近敵人；滑鼠移動或按住時平滑支援手動瞄準
      const autoTarget = Combat.findAutoAimTarget(p, this.enemies, this.map);
      this.lockedTarget = autoTarget;

      if (autoTarget && this.mouse.activeTimer <= 0.1) {
        p.aimAngle = Math.atan2(autoTarget.y - p.y, autoTarget.x - p.x);
      } else if (this.mouse.activeTimer > 0) {
        const worldMx = this.mouse.x + this.camera.x - this.canvas.width / 2;
        const worldMy = this.mouse.y + this.camera.y - this.canvas.height / 2;
        p.aimAngle = Math.atan2(worldMy - p.y, worldMx - p.x);
      } else if (autoTarget) {
        p.aimAngle = Math.atan2(autoTarget.y - p.y, autoTarget.x - p.x);
      } else if (p.moveAngle !== null) {
        p.aimAngle = p.moveAngle;
      }

      p.facingLeft = Math.cos(p.aimAngle) < 0;

      // 攻擊判定
      if ((this.mouse.down || this.keys['j']) && p.fireTimer <= 0) {
        const weapon = p.weapons[p.activeSlot];
        if (weapon) {
          const cost = weapon.energyCost || 0;
          if (p.energy >= cost) {
            p.energy -= cost;
            const rateMult = p.dualWieldTimer > 0 ? 0.65 : 1.0;
            p.fireTimer = weapon.cooldown * rateMult;

            if (p.dualWieldTimer > 0) {
              Combat.fireWeapon(this, weapon, p.aimAngle, -9);
              const second = p.weapons[(p.activeSlot + 1) % p.weapons.length] || weapon;
              Combat.fireWeapon(this, second, p.aimAngle, 9);
            } else {
              Combat.fireWeapon(this, weapon, p.aimAngle, 0);
            }
          } else {
            p.fireTimer = 0.25;
            this.addFloatingText(p.x, p.y - 28, '能量不足！切換零耗武器', '#38bdf8', 0.8);
          }
        }
      }
    }

    updateRoomProgression(dt) {
      if (this.map.isLobby) return;

      // 更新怪物生成紅框預警
      for (let i = this.telegraphs.length - 1; i >= 0; i--) {
        const t = this.telegraphs[i];
        t.timer -= dt;
        if (t.timer <= 0) {
          this.materializeEnemy(t);
          this.telegraphs.splice(i, 1);
        }
      }

      const room = Dungeon.findRoomAt(this.map, this.player.x, this.player.y);
      if (room) {
        room.visited = true;
        this.map.activeRoomId = room.id;

        if (!room.cleared && !room.started && (room.type === 'combat' || room.type === 'portal' || room.type === 'boss')) {
          this.startRoomEncounter(room);
        }

        if (room.started && !room.cleared && this.telegraphs.length === 0) {
          const aliveInRoom = this.enemies.some(function (e) {
            return e.hp > 0 && e.roomId === room.id;
          });
          if (!aliveInRoom) {
            if (room.type === 'combat' && room.wave < room.maxWaves) {
              room.wave++;
              this.spawnWaveInRoom(room);
            } else {
              room.cleared = true;
              Dungeon.setRoomGates(this.map, room, false);
              this.playSfx('sfx_chest_open');
              this.addFloatingText(this.player.x, this.player.y - 34, '房間清空！', '#4ade80', 1.2);

              // 解鎖傳送門
              if (room.type === 'portal' || room.type === 'boss') {
                this.map.interactables.forEach(function (it) {
                  if (it.type === 'portal') it.active = true;
                });
              } else if (Math.random() < 0.45) {
                // 戰鬥房機率獎勵寶箱
                this.map.interactables.push({
                  id: 'reward_' + room.id,
                  type: 'chest',
                  roomId: room.id,
                  x: room.cx,
                  y: room.cy,
                  radius: 26,
                  opened: false,
                  label: '戰利品寶箱 [E 開啟]'
                });
              }
            }
          }
        }
      }
    }

    updateEnemies(dt) {
      const p = this.player;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.hp <= 0) {
          this.enemies.splice(i, 1);
          continue;
        }

        e.flashTimer = Math.max(0, e.flashTimer - dt);
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        e.stunTimer = Math.max(0, e.stunTimer - dt);

        if (e.stunTimer > 0) continue;

        const speedMult = e.slowTimer > 0 ? 0.5 : 1.0;
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const angToPlayer = Math.atan2(dy, dx);
        e.facingLeft = dx < 0;
        e.attackTimer -= dt;
        e.aiTimer += dt;

        let moveX = 0;
        let moveY = 0;
        const b = e.def.behavior;

        if (b === 'chase_burst') {
          moveX = (dx / dist) * e.def.speed * speedMult;
          moveY = (dy / dist) * e.def.speed * speedMult;
          if (e.attackTimer <= 0) {
            e.attackTimer = e.def.attackCooldown;
            for (let k = 0; k < 6; k++) {
              const a = (Math.PI * 2 * k) / 6 + e.aiTimer;
              this.spawnEnemyBullet(e.x, e.y, Math.cos(a) * 210, Math.sin(a) * 210, e.def.damage, e.def.bulletColor, 6);
            }
          }
        } else if (b === 'strafe_shoot') {
          const desired = 190;
          const radial = dist > desired + 30 ? 1 : dist < desired - 30 ? -0.7 : 0;
          const strafe = Math.sin(e.aiTimer * 2.1 + e.uid) > 0 ? 1 : -1;
          moveX = ((dx / dist) * radial + (-dy / dist) * strafe * 0.65) * e.def.speed * speedMult;
          moveY = ((dy / dist) * radial + (dx / dist) * strafe * 0.65) * e.def.speed * speedMult;
          if (e.attackTimer <= 0 && dist < 420) {
            e.attackTimer = e.def.attackCooldown;
            this.spawnEnemyBullet(e.x, e.y, Math.cos(angToPlayer) * 270, Math.sin(angToPlayer) * 270, e.def.damage, e.def.bulletColor, 6);
          }
        } else if (b === 'spread_shoot') {
          const radial = dist > 230 ? 1 : dist < 140 ? -0.8 : 0;
          moveX = (dx / dist) * radial * e.def.speed * speedMult;
          moveY = (dy / dist) * radial * e.def.speed * speedMult;
          if (e.attackTimer <= 0 && dist < 460) {
            e.attackTimer = e.def.attackCooldown;
            for (let s = -1; s <= 1; s++) {
              const a = angToPlayer + s * 0.24;
              this.spawnEnemyBullet(e.x, e.y, Math.cos(a) * 260, Math.sin(a) * 260, e.def.damage, e.def.bulletColor, 6);
            }
          }
        } else if (b === 'ring_shoot') {
          if (e.attackTimer <= 0) {
            e.attackTimer = e.def.attackCooldown;
            e.spiralAngle += 0.35;
            for (let k = 0; k < 8; k++) {
              const a = (Math.PI * 2 * k) / 8 + e.spiralAngle;
              this.spawnEnemyBullet(e.x, e.y, Math.cos(a) * 205, Math.sin(a) * 205, e.def.damage, e.def.bulletColor, 7);
            }
          }
        } else if (b === 'dash_charge') {
          if (e.dashTimer > 0) {
            e.dashTimer -= dt;
            moveX = e.dashVx;
            moveY = e.dashVy;
          } else {
            moveX = (dx / dist) * e.def.speed * 0.75 * speedMult;
            moveY = (dy / dist) * e.def.speed * 0.75 * speedMult;
            if (e.attackTimer <= 0 && dist < 320) {
              e.attackTimer = e.def.attackCooldown;
              e.dashTimer = 0.36;
              e.dashVx = Math.cos(angToPlayer) * 410;
              e.dashVy = Math.sin(angToPlayer) * 410;
              this.spawnEnemyBullet(e.x, e.y, Math.cos(angToPlayer) * 300, Math.sin(angToPlayer) * 300, e.def.damage, e.def.bulletColor, 6);
            }
          }
        } else if (b === 'boss') {
          this.updateBossAI(e, dt, dx, dy, dist, angToPlayer, speedMult);
          moveX = e.bossMoveX || 0;
          moveY = e.bossMoveY || 0;
        }

        // 套用移動與擊退阻尼
        e.vx *= Math.pow(0.05, dt);
        e.vy *= Math.pow(0.05, dt);
        const nx = e.x + (moveX + e.vx) * dt;
        const ny = e.y + (moveY + e.vy) * dt;
        if (Dungeon.canStandAt(this.map, nx, e.y, e.radius * 0.85)) e.x = nx;
        if (Dungeon.canStandAt(this.map, e.x, ny, e.radius * 0.85)) e.y = ny;

        // 接觸傷害
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 2) {
          this.damagePlayer(e.def.damage);
        }
      }
    }

    updateBossAI(e, dt, dx, dy, dist, angToPlayer, speedMult) {
      if (e.dashTimer > 0) {
        e.dashTimer -= dt;
        e.bossMoveX = e.dashVx;
        e.bossMoveY = e.dashVy;
        return;
      }

      e.bossMoveX = (dx / dist) * e.def.speed * (e.phase2 ? 1.25 : 0.9) * speedMult;
      e.bossMoveY = (dy / dist) * e.def.speed * (e.phase2 ? 1.25 : 0.9) * speedMult;

      if (e.attackTimer <= 0) {
        e.attackTimer = e.phase2 ? 1.05 : 1.45;
        const pattern = Math.floor(Math.random() * 3);
        if (pattern === 0) {
          // 螺旋彈幕環
          const count = e.phase2 ? 14 : 10;
          e.spiralAngle += 0.45;
          for (let k = 0; k < count; k++) {
            const a = (Math.PI * 2 * k) / count + e.spiralAngle;
            this.spawnEnemyBullet(e.x, e.y, Math.cos(a) * 230, Math.sin(a) * 230, 2, '#a855f7', 8);
          }
        } else if (pattern === 1) {
          // 扇形重彈齊射
          const half = e.phase2 ? 3 : 2;
          for (let s = -half; s <= half; s++) {
            const a = angToPlayer + s * 0.18;
            this.spawnEnemyBullet(e.x, e.y, Math.cos(a) * 295, Math.sin(a) * 295, 2, '#f43f5e', 7);
          }
        } else {
          // 暗影重甲衝鋒 + 十字彈幕
          e.dashTimer = 0.42;
          e.dashVx = Math.cos(angToPlayer) * 420;
          e.dashVy = Math.sin(angToPlayer) * 420;
          for (let k = 0; k < 4; k++) {
            const a = (Math.PI / 2) * k + (e.phase2 ? Math.PI / 4 : 0);
            this.spawnEnemyBullet(e.x, e.y, Math.cos(a) * 250, Math.sin(a) * 250, 2, '#fbbf24', 8);
          }
        }
      }
    }

    spawnEnemyBullet(x, y, vx, vy, damage, color, radius) {
      this.enemyBullets.push({
        x: x,
        y: y,
        vx: vx,
        vy: vy,
        damage: damage,
        color: color || '#ef4444',
        radius: radius || 6,
        life: 3.5
      });
    }

    damagePlayer(rawDmg) {
      const res = Combat.applyDamageToPlayer(this.player, rawDmg);
      if (res.blocked) return;

      this.addShake(res.hpLost > 0 ? 9 : 4);
      if (res.shieldBroken) {
        this.playSfx('sfx_shield_break');
        this.addFloatingText(this.player.x, this.player.y - 30, '護甲破裂！', '#38bdf8', 1.0);
      } else {
        this.playSfx('sfx_player_hurt');
      }

      if (res.hpLost > 0) {
        this.addFloatingText(this.player.x, this.player.y - 22, '-' + res.hpLost + ' HP', '#ef4444', 0.9);
      }
      this.spawnParticles(this.player.x, this.player.y, res.hpLost > 0 ? '#ef4444' : '#38bdf8', 10, 140);

      if (this.player.hp <= 0) {
        this.triggerEnding(false);
      }
    }

    updateBullets(dt) {
      const ts = this.map.tileSize;

      // 玩家子彈
      for (let i = this.playerBullets.length - 1; i >= 0; i--) {
        const b = this.playerBullets[i];
        b.life -= dt;
        if (b.life <= 0) {
          this.playerBullets.splice(i, 1);
          continue;
        }

        // 追蹤法杖導引
        if (b.homing && this.enemies.length > 0) {
          let target = null;
          let minD = 320;
          for (let j = 0; j < this.enemies.length; j++) {
            const e = this.enemies[j];
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < minD) {
              minD = d;
              target = e;
            }
          }
          if (target) {
            const curAng = Math.atan2(b.vy, b.vx);
            const spd = Math.hypot(b.vx, b.vy);
            const desired = Math.atan2(target.y - b.y, target.x - b.x);
            const diff = Combat.angleDiff(desired, curAng);
            const newAng = curAng + Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
            b.vx = Math.cos(newAng) * spd;
            b.vy = Math.sin(newAng) * spd;
          }
        }

        const nx = b.x + b.vx * dt;
        const ny = b.y + b.vy * dt;

        // 牆壁碰撞與反彈天賦
        const hitX = Dungeon.isSolidTile(this.map, Math.floor(nx / ts), Math.floor(b.y / ts));
        const hitY = Dungeon.isSolidTile(this.map, Math.floor(b.x / ts), Math.floor(ny / ts));
        if (hitX || hitY) {
          if (b.explosiveRadius) {
            this.triggerExplosion(b.x, b.y, b.explosiveRadius, b.damage);
            this.playerBullets.splice(i, 1);
            continue;
          }
          if (b.bounces > 0) {
            b.bounces--;
            if (hitX) b.vx = -b.vx;
            if (hitY) b.vy = -b.vy;
            this.spawnParticles(b.x, b.y, b.color, 4, 80);
          } else {
            this.spawnParticles(b.x, b.y, b.color, 4, 90);
            this.playerBullets.splice(i, 1);
            continue;
          }
        } else {
          b.x = nx;
          b.y = ny;
        }

        // 木箱/炸藥桶碰撞
        let removed = false;
        for (let j = this.map.props.length - 1; j >= 0; j--) {
          const pr = this.map.props[j];
          if (Math.hypot(pr.x - b.x, pr.y - b.y) <= pr.radius + b.radius) {
            if (b.explosiveRadius) {
              this.triggerExplosion(b.x, b.y, b.explosiveRadius, b.damage);
            } else {
              this.hitProp(pr, b.damage);
              if (pr.hp <= 0) this.map.props.splice(j, 1);
            }
            if (!b.pierce) {
              this.playerBullets.splice(i, 1);
              removed = true;
            }
            break;
          }
        }
        if (removed) continue;

        // 怪物命中判定
        for (let j = 0; j < this.enemies.length; j++) {
          const e = this.enemies[j];
          if (e.hp <= 0 || b.hitIds[e.uid]) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) <= e.radius + b.radius) {
            b.hitIds[e.uid] = true;
            if (b.slows) e.slowTimer = 2.0;
            if (b.explosiveRadius) {
              this.triggerExplosion(b.x, b.y, b.explosiveRadius, b.damage);
              this.playerBullets.splice(i, 1);
              break;
            } else {
              this.damageEnemy(e, b.damage, b.crit, b.vx * 0.25, b.vy * 0.25);
              if (!b.pierce) {
                this.playerBullets.splice(i, 1);
                break;
              }
            }
          }
        }
      }

      // 敵人子彈
      const p = this.player;
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.life <= 0 || Dungeon.isSolidTile(this.map, Math.floor(b.x / ts), Math.floor(b.y / ts))) {
          this.spawnParticles(b.x, b.y, b.color, 3, 60);
          this.enemyBullets.splice(i, 1);
          continue;
        }

        if (Math.hypot(b.x - p.x, b.y - p.y) <= p.radius + b.radius - 2) {
          if (p.dodgeTimer <= 0) {
            this.damagePlayer(b.damage);
            this.enemyBullets.splice(i, 1);
          }
        }
      }
    }

    updateDrops(dt) {
      const p = this.player;
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        const dist = Math.hypot(p.x - d.x, p.y - d.y);
        // 磁力吸附（元氣騎士爽快吸球手感！）
        if (dist < 120) {
          const pull = 340 * dt;
          d.x += ((p.x - d.x) / (dist || 1)) * pull;
          d.y += ((p.y - d.y) / (dist || 1)) * pull;
        }
        if (dist < 22) {
          if (d.type === 'coin') {
            p.coins += d.value;
            this.score += d.value * 5;
            this.playSfx('sfx_pickup_coin');
          } else if (d.type === 'energy') {
            p.energy = Math.min(p.maxEnergy, p.energy + d.value);
            this.playSfx('sfx_pickup_orb');
          } else if (d.type === 'heart') {
            p.hp = Math.min(p.maxHp, p.hp + d.value);
            this.playSfx('sfx_pickup_orb');
            this.addFloatingText(p.x, p.y - 24, '+' + d.value + ' HP', '#4ade80', 0.8);
          }
          this.drops.splice(i, 1);
        }
      }
    }

    updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 38 * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
    }

    updateCamera(dt) {
      this.camera.x += (this.player.x - this.camera.x) * Math.min(1, dt * 8);
      this.camera.y += (this.player.y - this.camera.y) * Math.min(1, dt * 8);
      if (this.camera.shake > 0) {
        this.camera.shake = Math.max(0, this.camera.shake - dt * 28);
      }
    }

    // --- HUD 與小地圖更新 ---
    updateHUD() {
      if (!this.player) return;
      const p = this.player;

      document.getElementById('hpBarFill').style.width = (p.hp / p.maxHp) * 100 + '%';
      document.getElementById('hpText').textContent = p.hp + ' / ' + p.maxHp;

      document.getElementById('armorBarFill').style.width = (p.armor / p.maxArmor) * 100 + '%';
      document.getElementById('armorText').textContent = p.armor + ' / ' + p.maxArmor;

      document.getElementById('energyBarFill').style.width = (p.energy / p.maxEnergy) * 100 + '%';
      document.getElementById('energyText').textContent = Math.floor(p.energy) + ' / ' + p.maxEnergy;

      document.getElementById('coinText').textContent = p.coins;
      document.getElementById('scoreText').textContent = this.score;

      const fInfo = this.map && this.map.isLobby
        ? '🏰 騎士客廳'
        : '⚔️ ' + ((getStory().floors && getStory().floors[this.map.floor] && (getStory().floors[this.map.floor].code + ' ' + getStory().floors[this.map.floor].name)) || '1-' + this.map.floor);
      document.getElementById('floorBadge').textContent = fInfo;

      // 技能冷卻
      const skillEl = document.getElementById('skillStatus');
      if (p.dualWieldTimer > 0) {
        skillEl.textContent = '🔥 雙持中 ' + p.dualWieldTimer.toFixed(1) + 's';
        skillEl.className = 'skill-pill active';
      } else if (p.skillTimer > 0) {
        skillEl.textContent = '⏳ ' + p.hero.skillName + ' ' + p.skillTimer.toFixed(1) + 's';
        skillEl.className = 'skill-pill cooling';
      } else {
        skillEl.textContent = '✨ ' + p.hero.skillName + ' [Space 就緒]';
        skillEl.className = 'skill-pill ready';
      }

      // 雙武器欄
      const w = p.weapons[p.activeSlot];
      const w2 = p.weapons[(p.activeSlot + 1) % p.weapons.length];
      const wLore = (getStory().weapons && getStory().weapons[w.id]) || '';
      const rarityCol = Cfg.RARITY_COLORS[w.rarity] || '#ffffff';
      const wIcon = global.SoulCoreArt ? global.SoulCoreArt.getAssetUrl(w.sprite) : '';
      document.getElementById('weaponSlotMain').style.borderColor = rarityCol;
      document.getElementById('weaponMainName').style.color = rarityCol;
      document.getElementById('weaponMainName').textContent = w.name;
      document.getElementById('weaponMainMeta').textContent =
        '傷害 ' + w.damage + ' ｜ 耗藍 ' + w.energyCost + (w.clearsBullets ? ' ｜ ⚔️可消彈' : '');
      document.getElementById('weaponMainLore').textContent = wLore;
      const mainImg = document.getElementById('weaponMainImg');
      if (wIcon) {
        mainImg.src = wIcon;
        mainImg.style.display = 'block';
      } else {
        mainImg.style.display = 'none';
      }
      document.getElementById('weaponSubName').textContent = w2 ? '副武器 [Tab]：' + w2.name : '';

      // Boss 血條
      const boss = this.enemies.find(function (e) { return e.def.behavior === 'boss' && e.hp > 0; });
      const bossWrap = document.getElementById('bossBarWrap');
      if (boss) {
        bossWrap.classList.remove('hidden');
        document.getElementById('bossNameLabel').textContent = boss.def.name + (boss.phase2 ? '（狂暴二階段）' : '');
        document.getElementById('bossBarFill').style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';
      } else {
        bossWrap.classList.add('hidden');
      }
    }

    // --- 渲染系統 ---
    render() {
      const ctx = this.ctx;
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      const Art = global.SoulCoreArt;
      const theme = (Art && Art.themes && this.map && Art.themes[this.map.theme]) || {
        bgFill: '#141622',
        floorSprite: 'tile_floor_dungeon',
        wallTint: '#334155',
        ambientLight: 'rgba(56,189,248,0.05)'
      };

      ctx.fillStyle = theme.bgFill;
      ctx.fillRect(0, 0, cw, ch);

      if (!this.map || !this.player) return;

      const shakeX = (Math.random() - 0.5) * this.camera.shake * 2;
      const shakeY = (Math.random() - 0.5) * this.camera.shake * 2;
      const camLeft = this.camera.x - cw / 2 + shakeX;
      const camTop = this.camera.y - ch / 2 + shakeY;

      ctx.save();
      ctx.translate(-camLeft, -camTop);
      ctx.imageSmoothingEnabled = false;

      // 1. 地圖地板、牆壁與柵欄門
      const ts = this.map.tileSize;
      const minTx = Math.max(0, Math.floor(camLeft / ts) - 1);
      const maxTx = Math.min(this.map.width - 1, Math.ceil((camLeft + cw) / ts) + 1);
      const minTy = Math.max(0, Math.floor(camTop / ts) - 1);
      const maxTy = Math.min(this.map.height - 1, Math.ceil((camTop + ch) / ts) + 1);

      const floorImg = Art ? Art.getSprite(theme.floorSprite) : null;
      const wallImg = Art ? Art.getSprite('tile_wall') : null;

      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const tile = this.map.grid[ty][tx];
          if (tile === Dungeon.TILE_VOID) continue;
          const px = tx * ts;
          const py = ty * ts;

          if (tile === Dungeon.TILE_FLOOR || tile === Dungeon.TILE_GATE) {
            if (floorImg) {
              ctx.drawImage(floorImg, px, py, ts, ts);
            } else {
              ctx.fillStyle = (tx + ty) % 2 === 0 ? '#2a2d3e' : '#252838';
              ctx.fillRect(px, py, ts, ts);
            }
            if (tile === Dungeon.TILE_GATE) {
              // 戰鬥鎖定鐵柵欄
              ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
              ctx.fillRect(px, py, ts, ts);
              ctx.fillStyle = '#94a3b8';
              for (let bx = 4; bx < ts; bx += 11) {
                ctx.fillRect(px + bx, py, 4, ts);
              }
              ctx.fillStyle = '#475569';
              ctx.fillRect(px, py + 10, ts, 4);
              ctx.fillRect(px, py + ts - 14, ts, 4);
            }
          } else if (tile === Dungeon.TILE_WALL) {
            if (wallImg) {
              ctx.drawImage(wallImg, px, py, ts, ts);
            } else {
              ctx.fillStyle = theme.wallTint;
              ctx.fillRect(px, py, ts, ts);
              ctx.strokeStyle = '#0f172a';
              ctx.strokeRect(px, py, ts, ts);
            }
          }
        }
      }

      // 2. 互動物件 (傳送門、NPC、寶箱、祭壇)
      const now = performance.now() / 1000;
      this.map.interactables.forEach((it) => {
        if (it.type === 'portal') {
          if (!it.active) return;
          if (Art) {
            Art.drawSprite(ctx, 'portal', it.x, it.y, 72, 72, { angle: now * 2.2 });
          } else {
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(it.x, it.y, 28, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (it.type === 'npc') {
          const bob = Math.sin(now * 3.5 + it.x) * 2.5;
          if (Art) {
            Art.drawSprite(ctx, it.sprite, it.x, it.y + bob, 48, 48, { shadow: true });
          } else {
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(it.x - 16, it.y - 16, 32, 32);
          }
        } else if (it.type === 'chest') {
          const key = it.opened ? 'chest_open' : 'chest_closed';
          if (Art) {
            Art.drawSprite(ctx, key, it.x, it.y, 44, 44, { shadow: true });
          } else {
            ctx.fillStyle = it.opened ? '#78350f' : '#fbbf24';
            ctx.fillRect(it.x - 16, it.y - 14, 32, 28);
          }
        } else if (it.type === 'shrine') {
          ctx.save();
          ctx.fillStyle = it.used ? '#475569' : '#22d3ee';
          ctx.beginPath();
          ctx.arc(it.x, it.y, 22 + Math.sin(now * 4) * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(it.x - 12, it.y - 18, 24, 36);
          ctx.fillStyle = it.used ? '#64748b' : '#67e8f9';
          ctx.fillRect(it.x - 6, it.y - 12, 12, 16);
          ctx.restore();
        }
      });

      // 3. 木箱與炸藥桶
      this.map.props.forEach((pr) => {
        const key = pr.type === 'barrel' ? 'barrel_tnt' : 'crate';
        if (Art) {
          Art.drawSprite(ctx, key, pr.x, pr.y, 40, 40, { shadow: true });
        } else {
          ctx.fillStyle = pr.type === 'barrel' ? '#ef4444' : '#b45309';
          ctx.fillRect(pr.x - 16, pr.y - 16, 32, 32);
        }
      });

      // 4. 地面武器與掉落物
      this.groundWeapons.forEach((gw) => {
        const col = Cfg.RARITY_COLORS[gw.weapon.rarity] || '#fbbf24';
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gw.x, gw.y, 20 + Math.sin(now * 5) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (Art) {
          Art.drawSprite(ctx, gw.weapon.sprite, gw.x, gw.y + Math.sin(now * 4) * 3, 36, 36);
        }
      });

      this.drops.forEach((d) => {
        ctx.save();
        ctx.fillStyle = d.type === 'coin' ? '#fbbf24' : d.type === 'energy' ? '#22d3ee' : '#ef4444';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.type === 'heart' ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      });

      // 5. 怪物出生紅框預警 (!)
      this.telegraphs.forEach((t) => {
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 20 + Math.sin(now * 20) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', t.x, t.y + 8);
        ctx.restore();
      });

      // 6. 敵人與自動瞄準準星
      this.enemies.forEach((e) => {
        const size = e.def.behavior === 'boss' ? 88 : 44;
        if (Art) {
          Art.drawSprite(ctx, e.def.sprite, e.x, e.y, size, size, {
            shadow: true,
            flipX: e.facingLeft,
            flashWhite: e.flashTimer > 0
          });
        } else {
          ctx.fillStyle = e.flashTimer > 0 ? '#ffffff' : e.def.bulletColor;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // 一般怪物小血條
        if (e.def.behavior !== 'boss' && e.hp < e.maxHp) {
          const bw = 36;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw, 5);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw * (e.hp / e.maxHp), 5);
        }
      });

      if (this.lockedTarget && this.lockedTarget.hp > 0) {
        const lt = this.lockedTarget;
        ctx.save();
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2;
        const r = lt.radius + 7;
        ctx.beginPath();
        ctx.arc(lt.x, lt.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. 玩家英雄與手持武器
      const p = this.player;
      const walkBob = p.moveAngle !== null ? Math.abs(Math.sin(p.walkPhase)) * 4 : 0;
      const blink = p.invulnTimer > 0 && Math.floor(now * 20) % 2 === 0;
      if (!blink) {
        if (Art) {
          Art.drawSprite(ctx, p.hero.sprite, p.x, p.y - walkBob, 46, 46, {
            shadow: true,
            flipX: p.facingLeft,
            alpha: p.dodgeTimer > 0 ? 0.6 : 1
          });
        } else {
          ctx.fillStyle = p.hero.color;
          ctx.fillRect(p.x - 14, p.y - 14, 28, 28);
        }

        // 繪製手持武器（雙持狀態繪製兩把！）
        const curW = p.weapons[p.activeSlot];
        if (curW && Art) {
          const wx = p.x + Math.cos(p.aimAngle) * 16;
          const wy = p.y + Math.sin(p.aimAngle) * 16;
          Art.drawSprite(ctx, curW.sprite, wx, wy, 30, 30, {
            angle: p.aimAngle,
            flipX: false
          });
          if (p.dualWieldTimer > 0) {
            const w2 = p.weapons[(p.activeSlot + 1) % p.weapons.length] || curW;
            const sideA = p.aimAngle + Math.PI / 2;
            Art.drawSprite(ctx, w2.sprite, wx + Math.cos(sideA) * 12, wy + Math.sin(sideA) * 12, 28, 28, {
              angle: p.aimAngle
            });
          }
        }
      }

      // 8. 斬擊弧光與雷射/閃電光束
      this.slashes.forEach((s) => {
        const a = s.life / s.maxLife;
        ctx.save();
        ctx.globalAlpha = a;
        if (s.explosion) {
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.range * (1.2 - a * 0.4), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 14 * a;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.range * 0.78, s.angle - s.arc / 2, s.angle + s.arc / 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      this.beams.forEach((bm) => {
        const a = bm.life / bm.maxLife;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = bm.lightning ? 5 : 10 * a;
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        if (bm.lightning) {
          const mx = (bm.x1 + bm.x2) / 2 + (Math.random() - 0.5) * 26;
          const my = (bm.y1 + bm.y2) / 2 + (Math.random() - 0.5) * 26;
          ctx.lineTo(mx, my);
        }
        ctx.lineTo(bm.x2, bm.y2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * a;
        ctx.stroke();
        ctx.restore();
      });

      // 9. 子彈（高對比發光像素彈幕）
      this.playerBullets.forEach((b) => {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      this.enemyBullets.forEach((b) => {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 10. 粒子與浮動傷害字
      this.particles.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        ctx.restore();
      });

      this.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = 'bold 15px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      // 11. 互動提示氣泡
      const near = this.getNearestInteractable();
      if (near) {
        const tx = near.obj.x;
        const ty = near.obj.y - 36;
        ctx.save();
        ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
        const w = ctx.measureText(near.label).width + 20;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.fillRect(tx - w / 2, ty - 14, w, 24);
        ctx.strokeRect(tx - w / 2, ty - 14, w, 24);
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(near.label, tx, ty + 3);
        ctx.restore();
      }

      ctx.restore();

      // 12. 畫面疊層：環境光、小地圖與樓層進場橫幅
      ctx.fillStyle = theme.ambientLight;
      ctx.fillRect(0, 0, cw, ch);

      if (!this.map.isLobby) {
        this.renderMinimap(ctx, cw);
      }

      if (this.bannerTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.bannerTimer);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(cw / 2 - 260, 84, 520, 68);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(cw / 2 - 260, 84, 520, 68);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 22px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.bannerTitle, cw / 2, 114);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '13px "Microsoft JhengHei", sans-serif';
        ctx.fillText(this.bannerSub, cw / 2, 138);
        ctx.restore();
      }
    }

    renderMinimap(ctx, cw) {
      const boxW = 148;
      const boxH = 128;
      const x0 = cw - boxW - 16;
      const y0 = 62;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.fillRect(x0, y0, boxW, boxH);
      ctx.strokeRect(x0, y0, boxW, boxH);

      const cell = 22;
      const ox = x0 + 18;
      const oy = y0 + 12;

      this.map.rooms.forEach((r) => {
        const rx = ox + r.gx * cell;
        const ry = oy + r.gy * cell;
        let col = '#334155';
        if (r.id === this.map.activeRoomId) col = '#38bdf8';
        else if (r.type === 'boss') col = '#a855f7';
        else if (r.type === 'portal') col = '#22d3ee';
        else if (r.type === 'treasure') col = '#fbbf24';
        else if (r.type === 'shrine') col = '#10b981';
        else if (r.cleared) col = '#64748b';

        ctx.fillStyle = col;
        ctx.fillRect(rx, ry, 16, 16);
        if (r.id === this.map.activeRoomId) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(rx, ry, 16, 16);
        }
      });
      ctx.restore();
    }

    loop(ts) {
      const dt = Math.min(0.05, (ts - this.lastFrameTime) / 1000);
      this.lastFrameTime = ts;
      this.update(dt);
      this.render();
      requestAnimationFrame(this.loop.bind(this));
    }
  }

  window.addEventListener('DOMContentLoaded', function () {
    global.soulCoreGame = new SoulCoreGame();
  });
})(window);
