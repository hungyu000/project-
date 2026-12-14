/**
 * 隨機地牢與騎士客廳地圖生成器 (Dungeon Generator)
 * 分支：遊戲邏輯 (logic/src/)
 *
 * 模仿《元氣騎士》經典房間網格結構：
 * - 每個房間為獨立矩陣，房間之間以 3 格寬走道連接
 * - 戰鬥房進入時自動關上鐵柵欄，擊敗全數波次後解鎖並開啟寶箱/掉落獎勵
 * - 內建碰撞偵測、牆體射線阻擋與安全生成座標
 */
(function (global) {
  'use strict';

  const TILE_VOID = 0;
  const TILE_FLOOR = 1;
  const TILE_WALL = 2;
  const TILE_GATE = 3; // 戰鬥時可關閉的柵欄門

  const ROOM_W = 13;
  const ROOM_H = 11;
  const CORRIDOR_LEN = 4;
  const CELL_STRIDE_X = ROOM_W + CORRIDOR_LEN;
  const CELL_STRIDE_Y = ROOM_H + CORRIDOR_LEN;

  function createEmptyGrid(w, h) {
    const g = [];
    for (let y = 0; y < h; y++) {
      const row = new Uint8Array(w);
      g.push(row);
    }
    return g;
  }

  /**
   * 建立騎士客廳 (Lobby)
   */
  function generateLobby(tileSize) {
    const w = 19;
    const h = 15;
    const grid = createEmptyGrid(w, h);

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        grid[y][x] = TILE_FLOOR;
      }
    }
    for (let x = 0; x < w; x++) {
      grid[0][x] = TILE_WALL;
      grid[h - 1][x] = TILE_WALL;
    }
    for (let y = 0; y < h; y++) {
      grid[y][0] = TILE_WALL;
      grid[y][w - 1] = TILE_WALL;
    }

    const cx = Math.floor(w / 2);
    const cy = Math.floor(h / 2) + 2;

    const interactables = [
      {
        id: 'portal_start',
        type: 'portal',
        x: (cx + 0.5) * tileSize,
        y: 2.5 * tileSize,
        radius: 34,
        label: '地牢傳送門 [E 進入 1-1]',
        active: true
      },
      {
        id: 'npc_blacksmith',
        type: 'npc',
        npcKey: 'blacksmith',
        sprite: 'npc_blacksmith',
        x: 4.5 * tileSize,
        y: 6.5 * tileSize,
        radius: 26,
        label: '鐵匠 老錘 [E 對話]'
      },
      {
        id: 'npc_mentor',
        type: 'npc',
        npcKey: 'mentor',
        sprite: 'npc_mentor',
        x: 9.5 * tileSize,
        y: 5.5 * tileSize,
        radius: 26,
        label: '導師 艾琳 [E 對話]'
      },
      {
        id: 'npc_merchant',
        type: 'npc',
        npcKey: 'merchant',
        sprite: 'npc_merchant',
        x: 14.5 * tileSize,
        y: 6.5 * tileSize,
        radius: 26,
        label: '神秘商人 莫斯 [E 對話]'
      }
    ];

    // 客廳練習木箱
    const props = [
      { type: 'crate', x: 3.5 * tileSize, y: 11.5 * tileSize, hp: 12, maxHp: 12, radius: 18 },
      { type: 'crate', x: 4.5 * tileSize, y: 11.5 * tileSize, hp: 12, maxHp: 12, radius: 18 },
      { type: 'crate', x: 14.5 * tileSize, y: 11.5 * tileSize, hp: 12, maxHp: 12, radius: 18 },
      { type: 'barrel', x: 15.5 * tileSize, y: 11.5 * tileSize, hp: 10, maxHp: 10, radius: 18 }
    ];

    return {
      isLobby: true,
      floor: 0,
      theme: 'lobby',
      tileSize: tileSize,
      width: w,
      height: h,
      grid: grid,
      rooms: [
        {
          id: 0,
          gx: 0,
          gy: 0,
          type: 'lobby',
          tx: 1,
          ty: 1,
          tw: w - 2,
          th: h - 2,
          cleared: true,
          visited: true,
          gateTiles: []
        }
      ],
      spawnX: (cx + 0.5) * tileSize,
      spawnY: (cy + 0.5) * tileSize,
      interactables: interactables,
      props: props,
      activeRoomId: 0
    };
  }

  /**
   * 隨機生成指定樓層的地牢 (1 = 地牢遺跡, 2 = 熔岩堡壘, 3 = 虛空王座 Boss)
   */
  function generateDungeon(floor, tileSize) {
    const gridDim = 5;
    const targetRooms = floor === 3 ? 5 : 6 + (floor === 2 ? 1 : 0);
    const startGx = 2;
    const startGy = 2;

    const cells = {};
    const roomList = [];
    const dirs = [
      { dx: 0, dy: -1 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 }
    ];

    function key(gx, gy) {
      return gx + ',' + gy;
    }

    function addCell(gx, gy, dist) {
      const r = {
        id: roomList.length,
        gx: gx,
        gy: gy,
        dist: dist,
        type: 'combat',
        neighbors: [],
        cleared: false,
        visited: false,
        started: false,
        wave: 0,
        maxWaves: floor === 1 ? 2 : 2,
        gateTiles: []
      };
      cells[key(gx, gy)] = r;
      roomList.push(r);
      return r;
    }

    const startRoom = addCell(startGx, startGy, 0);
    startRoom.type = 'start';
    startRoom.cleared = true;
    startRoom.visited = true;

    let attempts = 0;
    while (roomList.length < targetRooms && attempts < 200) {
      attempts++;
      const base = roomList[Math.floor(Math.random() * roomList.length)];
      const d = dirs[Math.floor(Math.random() * dirs.length)];
      const nx = base.gx + d.dx;
      const ny = base.gy + d.dy;
      if (nx < 0 || ny < 0 || nx >= gridDim || ny >= gridDim) continue;
      if (cells[key(nx, ny)]) continue;
      const nr = addCell(nx, ny, base.dist + 1);
      base.neighbors.push(nr.id);
      nr.neighbors.push(base.id);
    }

    // 指派最遠房間為傳送門房或 Boss 房
    let farthest = roomList[roomList.length - 1];
    for (let i = 1; i < roomList.length; i++) {
      if (roomList[i].dist >= farthest.dist) {
        farthest = roomList[i];
      }
    }
    farthest.type = floor === 3 ? 'boss' : 'portal';
    farthest.maxWaves = 1;

    // 挑選寶箱房與祭壇房
    const candidates = roomList.filter(function (r) {
      return r.type === 'combat';
    });
    if (candidates.length >= 2) {
      const treasure = candidates.pop();
      treasure.type = 'treasure';
      treasure.cleared = true;
      const shrine = candidates.pop();
      shrine.type = 'shrine';
      shrine.cleared = true;
    } else if (candidates.length === 1) {
      const treasure = candidates.pop();
      treasure.type = 'treasure';
      treasure.cleared = true;
    }

    // 計算正規化地圖尺寸
    let minGx = 99, maxGx = -99, minGy = 99, maxGy = -99;
    roomList.forEach(function (r) {
      if (r.gx < minGx) minGx = r.gx;
      if (r.gx > maxGx) maxGx = r.gx;
      if (r.gy < minGy) minGy = r.gy;
      if (r.gy > maxGy) maxGy = r.gy;
    });

    const spanX = maxGx - minGx + 1;
    const spanY = maxGy - minGy + 1;
    const pad = 2;
    const mapW = spanX * CELL_STRIDE_X + pad * 2;
    const mapH = spanY * CELL_STRIDE_Y + pad * 2;
    const grid = createEmptyGrid(mapW, mapH);

    // 挖掘每個房間地板
    roomList.forEach(function (r) {
      const rx = pad + (r.gx - minGx) * CELL_STRIDE_X;
      const ry = pad + (r.gy - minGy) * CELL_STRIDE_Y;
      r.tx = rx;
      r.ty = ry;
      r.tw = ROOM_W;
      r.th = ROOM_H;
      r.cx = (rx + ROOM_W / 2) * tileSize;
      r.cy = (ry + ROOM_H / 2) * tileSize;

      for (let y = ry; y < ry + ROOM_H; y++) {
        for (let x = rx; x < rx + ROOM_W; x++) {
          grid[y][x] = TILE_FLOOR;
        }
      }
    });

    // 挖掘連接走道並記錄柵欄門位置
    const drawnEdges = {};
    roomList.forEach(function (a) {
      a.neighbors.forEach(function (bid) {
        const b = roomList[bid];
        const eid = Math.min(a.id, b.id) + '-' + Math.max(a.id, b.id);
        if (drawnEdges[eid]) return;
        drawnEdges[eid] = true;

        if (a.gx !== b.gx) {
          const left = a.gx < b.gx ? a : b;
          const right = a.gx < b.gx ? b : a;
          const cy = left.ty + Math.floor(ROOM_H / 2);
          for (let x = left.tx + ROOM_W; x < right.tx; x++) {
            for (let dy = -1; dy <= 1; dy++) {
              grid[cy + dy][x] = TILE_FLOOR;
            }
          }
          for (let dy = -1; dy <= 1; dy++) {
            left.gateTiles.push({ x: left.tx + ROOM_W, y: cy + dy });
            right.gateTiles.push({ x: right.tx - 1, y: cy + dy });
          }
        } else {
          const top = a.gy < b.gy ? a : b;
          const bot = a.gy < b.gy ? b : a;
          const cx = top.tx + Math.floor(ROOM_W / 2);
          for (let y = top.ty + ROOM_H; y < bot.ty; y++) {
            for (let dx = -1; dx <= 1; dx++) {
              grid[y][cx + dx] = TILE_FLOOR;
            }
          }
          for (let dx = -1; dx <= 1; dx++) {
            top.gateTiles.push({ x: cx + dx, y: top.ty + ROOM_H });
            bot.gateTiles.push({ x: cx + dx, y: bot.ty - 1 });
          }
        }
      });
    });

    // 在所有地板周圍自動包覆牆壁
    for (let y = 1; y < mapH - 1; y++) {
      for (let x = 1; x < mapW - 1; x++) {
        if (grid[y][x] !== TILE_VOID) continue;
        let touchesFloor = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (grid[y + dy][x + dx] === TILE_FLOOR) {
              touchesFloor = true;
            }
          }
        }
        if (touchesFloor) {
          grid[y][x] = TILE_WALL;
        }
      }
    }

    // 房間內掩體、寶箱、祭壇、炸藥桶與傳送門
    const interactables = [];
    const props = [];

    roomList.forEach(function (r) {
      if (r.type === 'combat') {
        // 四角對稱放置 2~4 個石柱或木箱/炸藥桶（保證中間走道通暢）
        const offsets = [
          { dx: 3, dy: 3 },
          { dx: ROOM_W - 4, dy: 3 },
          { dx: 3, dy: ROOM_H - 4 },
          { dx: ROOM_W - 4, dy: ROOM_H - 4 }
        ];
        offsets.forEach(function (o, idx) {
          const tx = r.tx + o.dx;
          const ty = r.ty + o.dy;
          const roll = Math.random();
          if (roll < 0.35) {
            grid[ty][tx] = TILE_WALL;
          } else if (roll < 0.72) {
            props.push({
              type: 'crate',
              roomId: r.id,
              x: (tx + 0.5) * tileSize,
              y: (ty + 0.5) * tileSize,
              hp: 10,
              maxHp: 10,
              radius: 18
            });
          } else if (idx % 2 === 0) {
            props.push({
              type: 'barrel',
              roomId: r.id,
              x: (tx + 0.5) * tileSize,
              y: (ty + 0.5) * tileSize,
              hp: 8,
              maxHp: 8,
              radius: 18
            });
          }
        });
      } else if (r.type === 'treasure') {
        interactables.push({
          id: 'chest_' + r.id,
          type: 'chest',
          roomId: r.id,
          x: r.cx,
          y: r.cy,
          radius: 26,
          opened: false,
          label: '黃金武器寶箱 [E 開啟]'
        });
      } else if (r.type === 'shrine') {
        interactables.push({
          id: 'shrine_' + r.id,
          type: 'shrine',
          roomId: r.id,
          x: r.cx,
          y: r.cy,
          radius: 28,
          used: false,
          label: '古老星核祭壇 [E 祈禱]'
        });
      } else if (r.type === 'portal' || r.type === 'boss') {
        interactables.push({
          id: 'portal_exit',
          type: 'portal',
          roomId: r.id,
          x: r.cx,
          y: r.cy - tileSize * 1.5,
          radius: 34,
          active: false, // 清空該房間後啟動
          label: floor === 3 ? '星核凱旋門 [E 完成冒險]' : '下層傳送門 [E 前往下一層]'
        });
      }
    });

    const theme = floor === 1 ? 'dungeon' : floor === 2 ? 'lava' : 'void';

    return {
      isLobby: false,
      floor: floor,
      theme: theme,
      tileSize: tileSize,
      width: mapW,
      height: mapH,
      grid: grid,
      rooms: roomList,
      spawnX: startRoom.cx,
      spawnY: startRoom.cy,
      interactables: interactables,
      props: props,
      activeRoomId: startRoom.id
    };
  }

  function setRoomGates(map, room, closed) {
    if (!room || !room.gateTiles) return;
    const val = closed ? TILE_GATE : TILE_FLOOR;
    room.gateTiles.forEach(function (t) {
      if (t.y >= 0 && t.y < map.height && t.x >= 0 && t.x < map.width) {
        map.grid[t.y][t.x] = val;
      }
    });
  }

  function isSolidTile(map, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
    const v = map.grid[ty][tx];
    return v === TILE_VOID || v === TILE_WALL || v === TILE_GATE;
  }

  function canStandAt(map, x, y, radius) {
    const ts = map.tileSize;
    const pts = [
      [x - radius, y - radius],
      [x + radius, y - radius],
      [x - radius, y + radius],
      [x + radius, y + radius]
    ];
    for (let i = 0; i < pts.length; i++) {
      const tx = Math.floor(pts[i][0] / ts);
      const ty = Math.floor(pts[i][1] / ts);
      if (isSolidTile(map, tx, ty)) return false;
    }
    return true;
  }

  function findRoomAt(map, x, y) {
    const tx = Math.floor(x / map.tileSize);
    const ty = Math.floor(y / map.tileSize);
    for (let i = 0; i < map.rooms.length; i++) {
      const r = map.rooms[i];
      // 稍微內縮 1 格，確保玩家完整踏入房間後才關門
      if (tx >= r.tx + 1 && tx < r.tx + r.tw - 1 && ty >= r.ty + 1 && ty < r.ty + r.th - 1) {
        return r;
      }
    }
    return null;
  }

  function hasLineOfSight(map, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / (map.tileSize * 0.4)));
    for (let i = 1; i < steps; i++) {
      const px = x1 + (dx * i) / steps;
      const py = y1 + (dy * i) / steps;
      if (isSolidTile(map, Math.floor(px / map.tileSize), Math.floor(py / map.tileSize))) {
        return false;
      }
    }
    return true;
  }

  global.SoulCoreDungeon = {
    TILE_VOID: TILE_VOID,
    TILE_FLOOR: TILE_FLOOR,
    TILE_WALL: TILE_WALL,
    TILE_GATE: TILE_GATE,
    generateLobby: generateLobby,
    generateDungeon: generateDungeon,
    setRoomGates: setRoomGates,
    isSolidTile: isSolidTile,
    canStandAt: canStandAt,
    findRoomAt: findRoomAt,
    hasLineOfSight: hasLineOfSight
  };
})(window);
