import GridSimulation, { parseAsciiMap } from '../systems/gridSimulation';
import { getLevelDefinition, normalizedRows, estimateStepsFromRows } from '../levels/levelData';
import * as Render from '../render';
import { hudGuideLine } from '../config/gameBranding';
import { awardVictoryCoins } from '../systems/saveManager';

import {
  trailToCellPath,
  cellPathToSteps,
  normalizedCellPathFromTrail,
  cellsToScreenOrthoPolyline,
} from '../systems/pathFromTrail';

/** @typedef {{ x: number; y: number; w: number; h: number }} HudButtonRect */
/** 单局游玩：划线按格拆解为轴向折线预览；抬起后机器人按格 ease-in-out 滑移（步进落在每格结束时）。 */

const SEG_DURATION_S = 0.14 /** 一格位移时长 */;

/** @param {number} u 未约束；返回平滑 0～1 ease-in-out（smoothstep） */
function easeInOut01(u) {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
}

export default class GameScene {
  /**
   * @param {import('../main').MainLike} main
   * @param {import('./sceneRouter').SceneRouterLike} router
   * @param {{ level: number }} payload
   */
  constructor(main, router, payload) {
    this.main = main;
    this.router = router;
    this.levelIndex = payload.level || 1;
    /** @type {GridSimulation|null} */
    this.sim = null;
    /** @type {import('../render').GridLayout|null} */
    this.layout = null;
    /** @type {{ undo: HudButtonRect; restart: HudButtonRect; home: HudButtonRect } | null} */
    this._ui = null;
    /** @type {{ x: number; y: number }[]} */
    this._previewPts = [];
    /** @private 手指在按钮区按下时，本场手势当作点按处理 */
    this._suppressFinger = false;
    /** @private 播放路径时当前格的插值（逻辑格坐标系起止） */
    this._robotTween = null;
  }

  enter(payload) {
    this.levelIndex = payload.level || 1;
    const def = getLevelDefinition(this.levelIndex);
    const rows = normalizedRows(def.rows);
    const maxSteps = def.maxSteps == null ? estimateStepsFromRows(rows) : def.maxSteps;
    const parsed = parseAsciiMap(rows, maxSteps);
    this.sim = new GridSimulation(parsed.tiles, parsed.robot, maxSteps, parsed.initialDust);
    this._previewPts = [];
    this._suppressFinger = false;
    this._robotTween = null;
    this._relayout();
  }

  _relayout() {
    if (!this.sim) return;
    const w = this.main.screenW;
    const h = this.main.screenH;
    const snap = this.sim.snapshot();
    const cols = snap.tiles[0].length;
    const rows = snap.tiles.length;
    this.layout = Render.layoutGrid({ width: w, height: h, rows, cols }, { w, h });
    const btnH = 44;
    const y = Render.getGameBottomButtonY(h, btnH);
    const marginX = 14;
    const gap = 8;
    const totalW = w - marginX * 2;
    const btnW = (totalW - 2 * gap) / 3;
    this._ui = {
      undo: { x: marginX, y, w: btnW, h: btnH },
      restart: { x: marginX + btnW + gap, y, w: btnW, h: btnH },
      home: { x: marginX + 2 * (btnW + gap), y, w: btnW, h: btnH },
    };
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  _hitUi(x, y) {
    if (!this._ui) return false;
    const { undo, restart, home } = this._ui;
    if (x >= undo.x && x <= undo.x + undo.w && y >= undo.y && y <= undo.y + undo.h) return true;
    if (x >= restart.x && x <= restart.x + restart.w && y >= restart.y && y <= restart.y + restart.h) return true;
    if (x >= home.x && x <= home.x + home.w && y >= home.y && y <= home.y + home.h) return true;
    return false;
  }

  /** @returns {{ x: number; y: number }[]} 格中心首尾相连的正交预览折线（屏幕像素） */
  _getPreviewOrthoLine() {
    if (!this.layout || !this.sim || this._previewPts.length === 0) return [];
    const snap = this.sim.snapshot();
    const cols = snap.tiles[0].length;
    const rows = snap.tiles.length;
    const rawCells = trailToCellPath(this._previewPts, this.layout, cols, rows, Render.screenToCell);
    const aligned = normalizedCellPathFromTrail(rawCells, snap.robot);
    return cellsToScreenOrthoPolyline(this.layout, aligned);
  }

  /**
   * 路径队列按格耗尽；单帧内可连续收口多步（极短 dt 时避免漏帧）。
   *
   * @param {number} dt
   */
  _updatePathPlayback(dt) {
    if (!this.sim || !this.layout) return;

    while (this.sim.hasPlaybackPending() || this._robotTween) {
      if (!this._robotTween) {
        const d = this.sim.peekPlaybackDirection();
        if (!d) break;
        const s = this.sim.snapshot();
        this._robotTween = {
          gx0: s.robot.x,
          gy0: s.robot.y,
          gx1: s.robot.x + d.x,
          gy1: s.robot.y + d.y,
          elapsed: 0,
        };
        return;
      }

      this._robotTween.elapsed += dt;
      const u = this._robotTween.elapsed / SEG_DURATION_S;
      if (u < 1) return;

      this.sim.consumeNextPlaybackStep();
      this._robotTween = null;

      if (!this.sim.hasPlaybackPending()) break;
    }
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.sim) return;
    this._updatePathPlayback(dt);
    if (this.sim.won) {
      const fin = this.sim.snapshot();
      const coinsEarned = awardVictoryCoins(this.levelIndex, fin.movesLeft);
      this.router.goto('success', {
        level: this.levelIndex,
        coinsEarned,
        movesLeft: fin.movesLeft,
      });
      return;
    }
    if (this.sim.lost) {
      this.router.goto('fail', { level: this.levelIndex });
    }
  }

  draw(ctx, w, h) {
    if (!this.sim) return;
    this._relayout();
    if (!this.layout) return;
    Render.fillGameplayBackgroundGradient(ctx, w, h);
    const def = getLevelDefinition(this.levelIndex);
    const snap = this.sim.snapshot();
    Render.drawHud(
      ctx,
      this.layout.gameHud,
      def.title,
      {
        movesLeft: snap.movesLeft,
        dustRemain: snap.dustRemain,
      },
      hudGuideLine(),
    );

    /** @type {{ x: number; y: number } | undefined} */
    let robotPx;
    if (this._robotTween) {
      const L = this.layout;
      const { cell, ox, oy } = L;
      const tw = this._robotTween;
      const t = Math.min(1, tw.elapsed / SEG_DURATION_S);
      const e = easeInOut01(t);
      const x0 = ox + tw.gx0 * cell + cell / 2;
      const y0 = oy + tw.gy0 * cell + cell / 2;
      const x1 = ox + tw.gx1 * cell + cell / 2;
      const y1 = oy + tw.gy1 * cell + cell / 2;
      robotPx = { x: x0 + (x1 - x0) * e, y: y0 + (y1 - y0) * e };
    }

    Render.drawGrid(ctx, this.layout, snap, robotPx);
    Render.drawFingerTrail(ctx, this._getPreviewOrthoLine());
    if (this._ui) {
      Render.drawButton(ctx, { ...this._ui.undo, label: '撤销' });
      Render.drawButton(ctx, { ...this._ui.restart, label: '重开' });
      Render.drawButton(ctx, { ...this._ui.home, label: '首页' });
    }
  }

  /** @returns {boolean} 禁止新划线（路径正在播或整段待播） */
  _isPathBusy() {
    return !!(this.sim && (this.sim.hasPlaybackPending() || this._robotTween));
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  onTouchStart(x, y) {
    if (!this.sim || this.sim.won || this.sim.lost || this._isPathBusy()) return;
    this._suppressFinger = this._hitUi(x, y);
    this._previewPts = this._suppressFinger ? [] : [{ x, y }];
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  onTouchMove(x, y) {
    if (!this.sim || this._suppressFinger || this.sim.won || this.sim.lost || this._isPathBusy()) return;
    const last = this._previewPts[this._previewPts.length - 1];
    if (!last) {
      this._previewPts.push({ x, y });
      return;
    }
    const dd = (x - last.x) * (x - last.x) + (y - last.y) * (y - last.y);
    if (dd > 18) this._previewPts.push({ x, y });
  }

  /** @param {{ ex: number; ey: number; dist: number; trail: { x: number; y: number }[] }|null} p */
  onFingerEnd(p) {
    this._previewPts = [];
    const sup = this._suppressFinger;
    this._suppressFinger = false;
    if (!p || !this.sim || this.sim.won || this.sim.lost || this._isPathBusy()) return;

    if (sup) {
      if (p.dist < 40) this._handleTap(p.ex, p.ey);
      return;
    }

    const tapLike = p.dist < 22 && p.trail.length < 8;
    if (tapLike) {
      this._handleTap(p.ex, p.ey);
      return;
    }

    if (!this.layout) return;
    const snap0 = this.sim.snapshot();
    const cols = snap0.tiles[0].length;
    const rows = snap0.tiles.length;
    const cells = trailToCellPath(p.trail, this.layout, cols, rows, Render.screenToCell);
    const steps = cellPathToSteps(cells, this.sim.robot);
    if (!steps || steps.length === 0) return;

    this.sim.beginPathPlayback(steps);
  }

  onTouchCancel() {
    this._previewPts = [];
    this._suppressFinger = false;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  _handleTap(x, y) {
    if (!this._ui || !this.sim) return;
    const { undo, restart, home } = this._ui;
    if (x >= undo.x && x <= undo.x + undo.w && y >= undo.y && y <= undo.y + undo.h) {
      this.sim.undo();
      this._robotTween = null;
      return;
    }
    if (x >= restart.x && x <= restart.x + restart.w && y >= restart.y && y <= restart.y + restart.h) {
      this.enter({ level: this.levelIndex });
      return;
    }
    if (x >= home.x && x <= home.x + home.w && y >= home.y && y <= home.y + home.h) this.router.goto('home', {});
  }
}
