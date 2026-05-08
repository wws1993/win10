/** 网格常量：墙体、可走空地、有待清扫灰尘（机器人踩上即清）。 */

export const TILE = {
  WALL: 0,
  EMPTY: 1,
  DUST: 2,
};

/** @typedef {{ x: number; y: number }} Point */

/** @typedef {{ tiles: number[][]; robot: Point; movesLeft: number; dustRemain: number; won: boolean; lost: boolean }} GridSnapshot */

/**
 * @param {number[][]} tiles
 */
function cloneTiles(tiles) {
  return tiles.map((row) => row.slice());
}

/**
 * 将 ASCII 行解析成网格与子图块；仅在解析阶段扫描一次确定机器人与尘土数量。
 *
 * '#' 墙体；'.'、'空'可走无灰；'*'灰尘；'R' 起点（底格按 '.' 看待）。
 *
 * @param {string[]} rows
 * @param {number|null} maxSteps 若为空则外层应填入 estimateSteps。
 * @returns {{
 * tiles: number[][];
 * robot: Point;
 * maxSteps: number;
 * initialDust: number;
 * width: number;
 * height: number;
 * }}
 */
export function parseAsciiMap(rows, maxSteps) {
  /** @type {number[][]} */
  const tiles = [];
  /** @type {Point} */
  let robot = { x: 0, y: 0 };
  let dust = 0;
  let foundR = false;
  const h = rows.length;

  rows.forEach((line, y) => {
    /** @type {number[]} */
    const row = [];
    const wLine = line.length;
    for (let x = 0; x < wLine; x += 1) {
      const c = line[x];
      if (c === '#') {
        row.push(TILE.WALL);
      } else if (c === '*') {
        row.push(TILE.DUST);
        dust += 1;
      } else if (c === 'R') {
        foundR = true;
        robot = { x, y };
        row.push(TILE.EMPTY);
      } else {
        row.push(TILE.EMPTY);
      }
    }
    tiles.push(row);
  });

  if (!foundR) {
    robot = { x: 1, y: 1 };
  }

  return {
    tiles,
    robot,
    maxSteps,
    initialDust: dust,
    width: tiles[0]?.length ?? 0,
    height: h,
  };
}

/**
 * 棋盘逻辑：单次手指路线为多步的正交走动；整条路线支持一次撤销快照。
 */

export default class GridSimulation {
  /**
   * @param {number[][]} tiles
   * @param {{ x: number; y: number }} robot
   * @param {number} movesLeft
   * @param {number} initialDustCount
   */
  constructor(tiles, robot, movesLeft, initialDustCount) {
    this.tiles = cloneTiles(tiles);
    /** @type {Point} */
    this.robot = { ...robot };
    this.movesLeft = movesLeft;
    this.initialDust = initialDustCount;
    /** @private 手势前快照栈：一次撤销恢复整条滑行路径。 */
    this._hist = [];
    /** @private 路径动画：待应用的四向单位步队列 */
    this._playbackQueue = null;
    this.won = false;
    this.lost = false;
    this.bootstrapEndState();
  }

  /** @private */
  _isWalkable(nx, ny) {
    const row = this.tiles[ny];
    const cell = row ? row[nx] : TILE.WALL;
    return cell !== undefined && cell !== TILE.WALL;
  }

  /** @private */
  _pushHistSnapshot() {
    this._hist.push({
      tiles: cloneTiles(this.tiles),
      robot: { ...this.robot },
      movesLeft: this.movesLeft,
    });
  }

  /**
   * 沿朝向走一格并成功清扫尘土；朝向为墙则无操作且不扣步。
   *
   * @private @param {Point} dxdy
   */
  _applyStep(dxdy) {
    const nx = this.robot.x + dxdy.x;
    const ny = this.robot.y + dxdy.y;
    if (!this._isWalkable(nx, ny)) return false;
    this.robot.x = nx;
    this.robot.y = ny;
    if (this.tiles[ny][nx] === TILE.DUST) this.tiles[ny][nx] = TILE.EMPTY;
    this.movesLeft -= 1;
    this._evaluateEnd();
    return true;
  }

  /** @private @param {Point[]} steps */
  _dryRunSteps(steps) {
    const ghost = cloneTiles(this.tiles);
    let rx = this.robot.x;
    let ry = this.robot.y;
    let mv = this.movesLeft;
    for (let i = 0; i < steps.length; i += 1) {
      if (mv <= 0) return false;
      const s = steps[i];
      const nx = rx + s.x;
      const ny = ry + s.y;
      const row = ghost[ny];
      const cell = row ? row[nx] : TILE.WALL;
      if (cell === undefined || cell === TILE.WALL) return false;
      rx = nx;
      ry = ny;
      if (ghost[ry][rx] === TILE.DUST) ghost[ry][rx] = TILE.EMPTY;
      mv -= 1;
    }
    return true;
  }

  /** @param {Point[]} steps 单位方向序列；入队前快照，步进由场景按格缓动驱动 */
  beginPathPlayback(steps) {
    if (this.won || this.lost) return false;
    if (!steps || steps.length === 0) return false;
    if (!this.canExecutePath(steps)) return false;
    this._pushHistSnapshot();

    this._playbackQueue = steps.slice();
    return true;
  }

  /** @returns {boolean} 尚有未播完的规划步 */
  hasPlaybackPending() {
    return !!(this._playbackQueue && this._playbackQueue.length > 0);
  }

  /** @returns {Point | null} */
  peekPlaybackDirection() {
    return this._playbackQueue && this._playbackQueue.length ? this._playbackQueue[0] : null;
  }

  /** 应用队列首步并最终更新盘面；动画每格结束时调用一次 */
  consumeNextPlaybackStep() {
    if (!this._playbackQueue || this._playbackQueue.length === 0) return false;
    const dir = this._playbackQueue.shift();
    if (!dir) return false;
    this._applyStep(dir);
    return true;
  }

  /** @param {Point[]} steps 单位方向序列 */

  canExecutePath(steps) {
    if (!steps || steps.length === 0) return false;
    return this._dryRunSteps(steps);
  }

  /** @param {Point[]} steps 单位方向序列 */

  executePath(steps) {
    if (this.won || this.lost) return false;
    if (!steps || steps.length === 0) return false;
    if (!this.canExecutePath(steps)) return false;

    this._pushHistSnapshot();

    for (let i = 0; i < steps.length; i += 1) {
      const moved = this._applyStep(steps[i]);
      if (!moved) break;
      if (this.won || this.lost) break;
    }

    return true;
  }

  /** @returns {boolean} 若无上一整块手势快照则 false。 */
  undo() {
    const h = this._hist.pop();
    if (!h || !h.tiles) return false;

    this.tiles = cloneTiles(h.tiles);
    this.robot = { ...h.robot };
    this.movesLeft = h.movesLeft;
    this.won = false;
    this.lost = false;
    this._playbackQueue = null;
    this._evaluateEnd();
    return true;
  }

  _evaluateEnd() {
    /** 扫一遍棋盘数尘土 O(n)；关卡小可接受——简单可靠。 */
    let dustRemain = 0;
    this.tiles.forEach((line) =>
      line.forEach((cell) => {
        if (cell === TILE.DUST) dustRemain += 1;
      })
    );
    this.won = dustRemain === 0;
    /** 仅在步数为 0 且仍有尘土时失败——若同时清最后一块且耗尽步数为 win。 */
    this.lost = !this.won && this.movesLeft <= 0;
  }

  /**
   * 构造后即评估一次胜负（例如初始无解边缘情况）。
   */
  bootstrapEndState() {
    this._evaluateEnd();
  }

  snapshot() {
    /** @returns {GridSnapshot} */
    const snap = {
      tiles: cloneTiles(this.tiles),
      robot: { ...this.robot },
      movesLeft: this.movesLeft,
      dustRemain: 0,
      won: !!this.won,
      lost: !!this.lost,
    };
    snap.tiles.forEach((line) =>
      line.forEach((cell) => {
        if (cell === TILE.DUST) snap.dustRemain += 1;
      })
    );
    return snap;
  }
}
