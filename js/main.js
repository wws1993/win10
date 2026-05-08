import { getInitialRoute } from './config/appSettings';
import createSceneRouter from './scenes/sceneRouter';

/** Main 对外暴露给场景使用的屏幕与画布尺寸（逻辑像素，与触摸坐标一致）。 */
/** @typedef {{ screenW: number; screenH: number; canvas: any }} MainLike */

/** 微信小游戏入口：创建 Canvas、驱动场景路由与触摸手势（含划线轨迹）。 */
export default class Main {
  constructor() {
    this.canvas = wx.createCanvas();
    this.ctx = this.canvas.getContext('2d');
    this.screenW = 375;
    this.screenH = 667;
    this.lastT = Date.now();
    /** @private */
    this._running = true;
    /** @type {{ sx: number; sy: number; pts: {x:number;y:number}[]; last: {x:number;y:number} }|null} */
    this._finger = null;
    /** @type {ReturnType<typeof createSceneRouter>} */
    this.router = createSceneRouter(this);

    wx.onTouchStart((e) => {
      const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
      if (!t) return;
      const x = t.clientX;
      const y = t.clientY;
      this._finger = {
        sx: x,
        sy: y,
        pts: [{ x, y }],
        last: { x, y },
      };
      this.router.onTouchStart(x, y);
    });

    wx.onTouchMove((e) => {
      if (!this._finger) return;
      const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
      if (!t) return;
      const x = t.clientX;
      const y = t.clientY;
      const lx = x - this._finger.last.x;
      const ly = y - this._finger.last.y;
      if (lx * lx + ly * ly > 18) {
        this._finger.pts.push({ x, y });
        this._finger.last = { x, y };
      }
      this.router.onTouchMove(x, y);
    });

    wx.onTouchEnd((e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t || !this._finger) {
        this._finger = null;
        this.router.onFingerEnd(null);
        return;
      }
      const ex = t.clientX;
      const ey = t.clientY;
      this._finger.pts.push({ x: ex, y: ey });
      const payload = {
        sx: this._finger.sx,
        sy: this._finger.sy,
        ex,
        ey,
        trail: this._finger.pts.slice(),
        dist: Math.hypot(ex - this._finger.sx, ey - this._finger.sy),
      };
      this._finger = null;
      this.router.onFingerEnd(payload);
    });

    wx.onTouchCancel(() => {
      this._finger = null;
      if (typeof this.router.onTouchCancel === 'function') this.router.onTouchCancel();
    });

    this.resize();
    const boot = getInitialRoute();
    this.router.goto(boot.name, boot.payload);

    const loop = () => {
      if (!this._running) return;
      const now = Date.now();
      const dt = Math.min(0.05, (now - this.lastT) / 1000);
      this.lastT = now;
      this.router.update(dt);
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width + 1, this.canvas.height + 1);
      this.router.draw(this.ctx, this.screenW, this.screenH);
      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);

    if (typeof wx.onWindowResize === 'function')
      wx.onWindowResize(() => {
        this.resize();
      });
  }

  /** 根据窗口信息同步 canvas 的逻辑像素宽高。 */

  resize() {
    let w = this.screenW;
    let h = this.screenH;
    try {
      const info = wx.getWindowInfoSync();
      w = info.windowWidth;
      h = info.windowHeight;
    } catch (_e1) {
      try {
        const sys = wx.getSystemInfoSync();
        w = sys.windowWidth || w;
        h = sys.windowHeight || h;
      } catch (_e2) {
        /* 默认值 */
      }
    }
    this.screenW = w;
    this.screenH = h;
    this.canvas.width = w;
    this.canvas.height = h;
  }
}
