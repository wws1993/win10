import { normalizedRows, estimateStepsFromRows } from './levelUtils';

/** @typedef {{ id: number; title: string; maxSteps: number; rows: string[] }} LevelDef */

/** Mulberry32：同一房间号得到同一地图。 */
/** @param {number} seed */
function rngForSeed(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @template T */

/** @param {T[]} arr */
/** @param {()=>number} rnd */
function shuffleInPlace(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
}

/**
 * 非墙格子是否四连通为一块。
 *
 * @param {string[][]} g
 */
function traversableConnected(g) {
  const H = g.length;
  const W = g[0].length;
  let total = 0;
  let sx = -1;
  let sy = -1;

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (g[y][x] === '#') continue;
      total += 1;
      if (sx < 0) {
        sx = x;
        sy = y;
      }
    }
  }

  if (total <= 1) return true;

  /** @type {boolean[][]} */
  const seen = [];
  for (let yy = 0; yy < H; yy += 1) seen.push(Array(W).fill(false));

  /** @type {{ x: number; y: number }[]} */
  const st = [{ x: sx, y: sy }];
  seen[sy][sx] = true;
  let reach = 0;
  while (st.length) {
    const c = st.pop();
    if (!c) continue;
    reach += 1;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let k = 0; k < 4; k += 1) {
      const nx = c.x + dirs[k][0];
      const ny = c.y + dirs[k][1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (g[ny][nx] === '#' || seen[ny][nx]) continue;
      seen[ny][nx] = true;
      st.push({ x: nx, y: ny });
    }
  }
  return reach === total;
}

/**
 * 生成无限房间流水线的第 `roomId` 间：难度随房间号缓升。
 *
 * @param {number} roomId 从 1 开始
 * @returns {LevelDef}
 */
export function generateRoomDefinition(roomId) {
  const rid = Math.max(1, roomId | 0);
  const rnd = rngForSeed(rid * 1000003 + 1779033703);

  /** 内室宽高：7~11，随房间增长 */
  const iw = Math.min(11, 7 + Math.floor((rid - 1) / 3) * 2);
  const ih = Math.min(11, 7 + Math.floor((rid - 1) / 4) * 2);
  const W = iw + 2;
  const H = ih + 2;

  /** @type {string[][]} */

  /** 依据全墙起点 */
  const g = [];

  /** 依据行构造 */
  for (let y = 0; y < H; y += 1) {
    const row = [];
    for (let x = 0; x < W; x += 1) row.push('#');
    g.push(row);
  }

  /** 内层先铺地板 */
  for (let y = 1; y < H - 1; y += 1) for (let x = 1; x < W - 1; x += 1) g[y][x] = '.';

  /** 障碍墙目标：随难度上升 */
  const inner = iw * ih;
  const wallRate = Math.min(0.22, 0.06 + (rid - 1) * 0.01);
  let targetWalls = Math.floor(inner * wallRate);

  /** @type {{x:number;y:number}[]} */

  /** 依据可尝试坐标 */
  const cand = [];
  for (let y = 1; y < H - 1; y += 1) for (let x = 1; x < W - 1; x += 1) cand.push({ x, y });
  shuffleInPlace(cand, rnd);

  for (let i = 0; i < cand.length && targetWalls > 0; i += 1) {
    const { x, y } = cand[i];
    if (g[y][x] !== '.') continue;
    g[y][x] = '#';
    if (!traversableConnected(g)) g[y][x] = '.';
    else targetWalls -= 1;
  }

  /** 收集可走格 */
  /** @type {{x:number;y:number}[]} */

  /** 依据地板列表 */
  const floors = [];
  for (let y = 1; y < H - 1; y += 1) for (let x = 1; x < W - 1; x += 1) if (g[y][x] === '.') floors.push({ x, y });

  /** 依据地板不可空 */
  if (!floors.length) {
    g[1][1] = '.';
    floors.push({ x: 1, y: 1 });
  }

  shuffleInPlace(floors, rnd);
  const rPos = floors[0];
  g[rPos.y][rPos.x] = 'R';

  /** 扬尘比例 */
  let dustFrac = Math.min(0.62, 0.26 + rid * 0.016);
  if (rid === 1) dustFrac = 0.34;

  const dustCand = floors.filter((p) => !(p.x === rPos.x && p.y === rPos.y));
  shuffleInPlace(dustCand, rnd);

  /** 依据至少一星尘 */

  /**  Dust 计数 */
  const wantDust = Math.max(1, Math.round(dustCand.length * dustFrac));
  for (let di = 0; di < wantDust && di < dustCand.length; di += 1) {
    const p = dustCand[di];
    g[p.y][p.x] = '*';
  }

  /** @type {string[]} */
  const rows = g.map((r) => r.join(''));

  /** 依据规整列宽 */

  /** 依据正方形本身已齐 */
  const norm = normalizedRows(rows);
  /** 估算步上限：略紧于早期 estimate，保底不低于尘格子数 *2 */

  /** 估算基础步 */

  /** 依据工具函数基数 */
  const base = estimateStepsFromRows(norm);
  const tight = Math.max(0.72, 1.05 - rid * 0.012);

  /**  Dust 下限 */
  let dustN = 0;
  norm.forEach((ln) =>
    [...ln].forEach((ch) => {
      if (ch === '*') dustN += 1;
    })
  );

  /** 依据保底步防止无解 */
  const maxSteps = Math.max(Math.floor(base * tight), dustN * 2 + Math.max(10, iw));

  /** 依据 HUD 字数 */
  return {
    id: rid,
    title: `第 ${rid} 间`,
    maxSteps,
    rows: norm,
  };
}
