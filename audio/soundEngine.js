/**
 * 遊戲音效與背景音樂播放引擎 (Sound Engine)
 * 分支：遊戲音效 (audio/)
 *
 * 透過 HTMLAudioElement 播放 audio/bgm、audio/sfx、audio/voice 中的 8-bit WAV 資源，
 * 支援 BGM 無縫循環、SFX 多重疊音 (Polyphony)、音量控制與靜音切換，並內建 Web Audio API 備援合成器。
 */
(function (global) {
  'use strict';

  function detectBasePath() {
    const scripts = document.getElementsByTagName('script');
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].getAttribute('src') || '';
      if (src.indexOf('soundEngine.js') !== -1) {
        return src.replace(/soundEngine\.js(\?.*)?$/, '');
      }
    }
    return '../audio/';
  }

  const BASE_PATH = detectBasePath();

  const BGM_MANIFEST = {
    bgm_title: 'bgm/bgm_title.wav',
    bgm_lobby: 'bgm/bgm_lobby.wav',
    bgm_dungeon: 'bgm/bgm_dungeon.wav',
    bgm_boss: 'bgm/bgm_boss.wav',
    bgm_victory: 'bgm/bgm_victory.wav'
  };

  const SFX_MANIFEST = {
    sfx_shoot_pistol: 'sfx/sfx_shoot_pistol.wav',
    sfx_shoot_shotgun: 'sfx/sfx_shoot_shotgun.wav',
    sfx_shoot_laser: 'sfx/sfx_shoot_laser.wav',
    sfx_sword_slash: 'sfx/sfx_sword_slash.wav',
    sfx_hit: 'sfx/sfx_hit.wav',
    sfx_enemy_die: 'sfx/sfx_enemy_die.wav',
    sfx_player_hurt: 'sfx/sfx_player_hurt.wav',
    sfx_shield_break: 'sfx/sfx_shield_break.wav',
    sfx_pickup_coin: 'sfx/sfx_pickup_coin.wav',
    sfx_pickup_orb: 'sfx/sfx_pickup_orb.wav',
    sfx_chest_open: 'sfx/sfx_chest_open.wav',
    sfx_skill: 'sfx/sfx_skill.wav',
    sfx_portal: 'sfx/sfx_portal.wav',
    sfx_click: 'sfx/sfx_click.wav',
    sfx_boss_roar: 'sfx/sfx_boss_roar.wav',
    voice_knight: 'voice/voice_knight.wav',
    voice_npc: 'voice/voice_npc.wav',
    voice_boss: 'voice/voice_boss.wav'
  };

  let bgmVolume = 0.35;
  let sfxVolume = 0.55;
  let muted = false;
  let currentBgmKey = null;
  let currentBgmEl = null;
  let audioCtx = null;

  // 為每個 SFX 建立 4 個播放池，避免射擊連發互相中斷
  const sfxPools = {};
  const POOL_SIZE = 4;

  function initPools() {
    Object.keys(SFX_MANIFEST).forEach((key) => {
      const pool = [];
      const url = BASE_PATH + SFX_MANIFEST[key];
      for (let i = 0; i < POOL_SIZE; i++) {
        const el = new Audio(url);
        el.preload = 'auto';
        pool.push(el);
      }
      sfxPools[key] = { idx: 0, list: pool };
    });
  }

  function ensureWebAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function fallbackBeep(freq, dur, type) {
    if (muted) return;
    const ctx = ensureWebAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq || 440, ctx.currentTime);
    gain.gain.setValueAtTime(sfxVolume * 0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (dur || 0.08));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (dur || 0.08));
  }

  function playBgm(key) {
    if (!BGM_MANIFEST[key]) return;
    if (currentBgmKey === key && currentBgmEl && !currentBgmEl.paused) return;

    stopBgm();
    currentBgmKey = key;
    const el = new Audio(BASE_PATH + BGM_MANIFEST[key]);
    el.loop = true;
    el.volume = muted ? 0 : bgmVolume;
    currentBgmEl = el;
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(function () {
        // 瀏覽器自動播放限制：將於玩家首次互動後重試
      });
    }
  }

  function stopBgm() {
    if (currentBgmEl) {
      currentBgmEl.pause();
      currentBgmEl.currentTime = 0;
      currentBgmEl = null;
    }
    currentBgmKey = null;
  }

  function unlockAudio() {
    ensureWebAudio();
    if (currentBgmEl && currentBgmEl.paused && !muted) {
      currentBgmEl.play().catch(function () {});
    }
  }

  function playSfx(key) {
    if (muted) return;
    const pool = sfxPools[key];
    if (!pool) {
      fallbackBeep(520, 0.07, 'square');
      return;
    }
    const el = pool.list[pool.idx];
    pool.idx = (pool.idx + 1) % POOL_SIZE;
    try {
      el.currentTime = 0;
      el.volume = sfxVolume;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          fallbackBeep(440, 0.06, 'square');
        });
      }
    } catch (e) {
      fallbackBeep(440, 0.06, 'square');
    }
  }

  function setMuted(flag) {
    muted = !!flag;
    if (currentBgmEl) {
      currentBgmEl.volume = muted ? 0 : bgmVolume;
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function setBgmVolume(v) {
    bgmVolume = Math.max(0, Math.min(1, v));
    if (currentBgmEl && !muted) {
      currentBgmEl.volume = bgmVolume;
    }
  }

  function setSfxVolume(v) {
    sfxVolume = Math.max(0, Math.min(1, v));
  }

  initPools();

  // 玩家第一次點擊或按鍵即自動解鎖音訊
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  global.SoulCoreAudio = {
    version: '1.0.0',
    bgmManifest: BGM_MANIFEST,
    sfxManifest: SFX_MANIFEST,
    playBgm: playBgm,
    stopBgm: stopBgm,
    playSfx: playSfx,
    unlockAudio: unlockAudio,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
    setBgmVolume: setBgmVolume,
    setSfxVolume: setSfxVolume
  };
})(window);
