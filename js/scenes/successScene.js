import { recordCompletedLevel, getCoins } from '../systems/saveManager';
import { getActiveGameBrand } from '../config/gameBranding';
import {
  spawnFluidFireworkBurst,
  updateFluidFirework,
  drawFluidFirework,
} from '../systems/successFluidFirework';
import * as Render from '../render';
import * as HomeMapArt from './homeMapArt';

/** 过关页：顶卡下移；首页地图同款「已清扫」别墅徽章；焰火下落渐隐；金币反馈与底栏操作。 */

export default class SuccessScene {
  /**
   * @param {import('../main').MainLike} main
   * @param {import('./sceneRouter').SceneRouterLike} router
   * @param {{ level: number; coinsEarned?: number }} payload
   */
  constructor(main, router, payload) {
    this.main = main;
    this.router = router;
    this.level = payload.level || 1;
    /** @type {import('../systems/successFluidFirework').FluidParticle[]} */
    this._parts = [];
    /** @type {number} */
    this._coinsEarned = typeof payload.coinsEarned === 'number' ? payload.coinsEarned : 0;
    /** @type {number} */
    this._burstX = 0;
    /** @type {number} */
    this._burstY = 0;
    /** @type {number} 粒子下落超过此后从列表移除（屏幕像素 Y） */
    this._dissolveY = 0;
    /** @type {number} 自该高度带宽向上逐渐透明直至 dissolveY */
    this._fadeBand = 0;
    /** @type {number} */
    this._houseCx = 0;
    /** @type {number} */
    this._houseCy = 0;
    /** @type {number} drawHouseBadge 相对首页地图默认尺寸的缩放（以锚点 cx,cy 为中心） */
    this._houseScale = 1.22;
    /** @type {number} */
    this._cardTop = 84;
    /** @type {number} 与首页藤蔓屋装饰相位同源，屋顶星与五官动效 */
    this._decorT = 0;
    /** @type {{ next: object; home: object }|null} */
    this._ui = null;
  }

  /** @param {{ level: number; coinsEarned?: number }} payload */
  enter(payload) {
    this.level = payload.level || 1;
    if (typeof payload.coinsEarned === 'number') this._coinsEarned = payload.coinsEarned;
    recordCompletedLevel(this.level);
    this._layoutUi();
    this._spawn();
  }

  _layoutUi() {
    const w = this.main.screenW;
    const h = this.main.screenH;
    const m = Math.min(w, h);
    const CARD_H = 100;

    /** 顶卡下移：避开状态栏并让出上方留白 */
    this._cardTop = Math.max(88, Math.round(h * 0.12));

    this._houseScale = Math.min(1.42, Math.max(1.1, m * 0.00315));
    this._houseCx = w / 2;

    const btnH = 48;
    /** 底部按钮上移，留出与地面装饰的间距 */
    const btnY = h - btnH - 52;

    /** 小屋锚点落在卡片与按钮之间的条带中段，焰火与屋体重心重合（略上移贴近帽沿） */
    const cardBot = this._cardTop + CARD_H;
    const gapAboveBtn = 20;
    const midH = Math.max(btnY - gapAboveBtn - cardBot, 48);
    this._houseCy = cardBot + midH * 0.52;
    this._burstX = this._houseCx;
    this._burstY = this._houseCy - 14 * this._houseScale;

    /** 微粒下落越过屋底后在按钮上方一带渐隐、消失 */
    this._dissolveY = btnY - 18;
    this._fadeBand = Math.max(h * 0.09, Math.min(midH * 0.42, 96));
    const gap = 10;
    const side = 18;
    const bw = (w - side * 2 - gap) / 2;
    this._ui = {
      next: {
        x: side,
        y: btnY,
        w: bw,
        h: btnH,
        label: '下一间',
        disabled: false,
      },
      home: {
        x: side + bw + gap,
        y: btnY,
        w: bw,
        h: btnH,
        label: '回藤蔓地图',
        disabled: false,
      },
    };
  }

  _spawn() {
    this._parts = spawnFluidFireworkBurst(this._burstX, this._burstY);
  }

  /** @param {number} dt */
  update(dt) {
    this._decorT += dt;
    updateFluidFirework(this._parts, dt, this._burstX, this._burstY, this._dissolveY);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   */
  draw(ctx, w, h) {
    Render.fillBackgroundGradient(ctx, w, h);
    const brand = getActiveGameBrand();
    const balance = getCoins();
    const line1 = `第 ${this.level} 间已净 · ${brand.successLine}`;
    const line2 = `本关 +${this._coinsEarned} 金币 · 钱包共 ${balance}`;
    Render.drawSuccessHeaderCard(ctx, w, this._cardTop, '清扫大成功', line1, line2);

    drawFluidFirework(ctx, this._parts, { dissolveY: this._dissolveY, fadeBand: this._fadeBand });

    ctx.save();
    ctx.translate(this._houseCx, this._houseCy);
    ctx.scale(this._houseScale, this._houseScale);
    ctx.translate(-this._houseCx, -this._houseCy);
    /** 与首页地图上「已完成关」同款：mint 帽檐、happy 笑脸、屋顶金星 */
    const houseNode = {
      level: this.level,
      cx: this._houseCx,
      cy: this._houseCy,
      locked: false,
      cleared: true,
      current: false,
    };
    HomeMapArt.drawHouseBadge(ctx, houseNode, this._decorT);
    ctx.restore();

    if (this._ui) {
      Render.drawButton(ctx, this._ui.next);
      Render.drawButton(ctx, this._ui.home);
    }
  }

  /** @param {{ ex: number; ey: number; dist: number; trail: { x: number; y: number }[] }|null} p */
  onFingerEnd(p) {
    this._layoutUi();
    if (!p || !this._ui) return;
    const x = p.ex;
    const y = p.ey;
    const nxt = this._ui.next;
    if (x >= nxt.x && x <= nxt.x + nxt.w && y >= nxt.y && y <= nxt.y + nxt.h) {
      this.router.goto('game', { level: this.level + 1 });
      return;
    }
    const hbtn = this._ui.home;
    if (x >= hbtn.x && x <= hbtn.x + hbtn.w && y >= hbtn.y && y <= hbtn.y + hbtn.h) this.router.goto('home', {});
  }
}
