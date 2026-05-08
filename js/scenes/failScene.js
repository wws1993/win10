import * as Render from '../render';
import { getActiveGameBrand } from '../config/gameBranding';

/** 失败页：步数耗尽仍未清尘时进入，可重开本关或返回首页。 */
export default class FailScene {
  /**
   * @param {import('../main').MainLike} main
   * @param {import('./sceneRouter').SceneRouterLike} router
   * @param {{ level: number }} payload
   */
  constructor(main, router, payload) {
    this.main = main;
    this.router = router;
    this.level = payload.level || 1;
    /** @type {{ retry: object; home: object }|null} */
    this._ui = null;
  }

  /** @param {{ level: number }} payload */
  enter(payload) {
    this.level = payload.level || 1;
    const w = this.main.screenW;
    const h = this.main.screenH;
    this._ui = {
      retry: { x: 24, y: h - 120, w: w - 48, h: 44, label: '再扫一间' },
      home: { x: 24, y: h - 64, w: w - 48, h: 44, label: '先回藤蔓' },
    };
  }

  /** @param {number} _dt */
  update(_dt) {}

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   */
  draw(ctx, w, h) {
    Render.fillBackgroundGradient(ctx, w, h);
    Render.drawCenterTitle(ctx, { w, h }, '步数见底啦', '#B71C1C');
    const brand = getActiveGameBrand();
    ctx.save();
    ctx.fillStyle = '#6D4C41';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(brand.failLine, w / 2, h * 0.22);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#795548';
    ctx.fillText('撞墙那一段不会替你走；短线试探、看准再拉满。', w / 2, h * 0.29);
    ctx.restore();

    if (this._ui) {
      Render.drawButton(ctx, this._ui.retry);
      Render.drawButton(ctx, this._ui.home);
    }
  }

  /** @param {{ ex: number; ey: number }|null} p */
  onFingerEnd(p) {
    if (!p || !this._ui) return;
    const x = p.ex;
    const y = p.ey;
    const r = this._ui.retry;
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      this.router.goto('game', { level: this.level });
      return;
    }
    const hbtn = this._ui.home;
    if (x >= hbtn.x && x <= hbtn.x + hbtn.w && y >= hbtn.y && y <= hbtn.y + hbtn.h)
      this.router.goto('home', {});
  }
}
