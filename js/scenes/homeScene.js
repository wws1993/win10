import { getMaxUnlockedLevel, getCoins } from '../systems/saveManager';
import { getActiveGameBrand } from '../config/gameBranding';
import * as Render from '../render';
import * as HomeMapArt from './homeMapArt';

/** 主页：藤蔓地图惯性滑动 + 松手阻尼；拖拽时紧跟手指；关卡序号胶囊。 */

/** 超前绘制的锁定房间个数（前路预览）；另加 `_tailExtra` 按需扩展以实现无限下拉 */
const LOCK_PREVIEW = 8;

/** 视口下端距地图内容末梢不足此步数时，追加一串虚拟后续关 */
const TAIL_CHUNK_LEVELS = 28;

/** 距离内容底还有多少步高时触发追加 */
const TAIL_EXPAND_MARGIN_STEPS = 5;

/** 惯性速度指数衰减（等价约 0.4～1s 内停）：pow(BASE_FLING_DRAG, dt*60) */
const BASE_FLING_DRAG = 0.9915;

/** 低于该速度(px/s)则停止惯性积分 */
const FLING_STOP_EPS = 0.75;

/** 惯性结束后绘制层向 `_scrollY` 贴合的插值速率 */
const SCROLL_DRAW_LERP = 42;

/** 松手时对惯性初速度的倍率（<1 则滑得更短；约 0.5 约为原滑动距离一半） */
const FLING_RELEASE_SCALE = 0.5;

export default class HomeScene {
  /**
   * @param {import('../main').MainLike} main
   * @param {import('./sceneRouter').SceneRouterLike} router
   * @param {object} _payload
   */
  constructor(main, router, _payload) {
    this.main = main;
    this.router = router;
    /** @type {{ level: number; cx: number; cy: number; locked: boolean; cleared: boolean; current: boolean }[]} */
    this._nodes = [];
    /** @type {number} 世界坐标原点相对画布：内容上边缘在画布中的 Y（裁剪区顶端） */
    this._scrollOriginTop = 0;
    /** @type {number} 裁剪区内可视高度（逻辑像素） */
    this._viewportInnerH = 400;
    this._scrollY = 0;
    /** 实际用于绘制/命中：惯性阶段向 _scrollY 缓插，减少锯齿感 */
    this._scrollDrawY = 0;
    /** @type {{ x:number; y:number}|null} */
    this._touchStart = null;
    this._lastFingerY = 0;
    /** @type {number} 最近一次 touchMove 时刻（秒级时间戳，用于估速） */
    this._lastFingerT = 0;
    /** 惯性速度（px/s）：正值对应 scrollY 增大（内容下移） */
    this._scrollVel = 0;
    /** 手指是否在裁剪区内拖拽地图（与点房区分） */
    this._fingerOnMap = false;
    this._dragScroll = false;
    /** @type {number} 在 max+LOCK 之外再虚拟多少关，用于无限向下滚动 */
    this._tailExtra = 0;
    /** @type {number} 装饰相位：当前房间光圈轻微呼吸 */
    this._decorT = 0;
    /** @type {{ x: number; y: number; w: number; h: number } | null} */
    this._coinsPillHit = null;
  }

  /** @returns {number} 当前地图上绘制的最后一个房间编号 */
  _roomCount() {
    const maxLv = getMaxUnlockedLevel();
    return maxLv + LOCK_PREVIEW + this._tailExtra;
  }

  /** 根据裁剪区与世界高度夹紧 `_scrollY` */
  _clampScroll() {
    const maxScr = this._maxScroll();
    if (this._scrollY < 0) this._scrollY = 0;
    else if (this._scrollY > maxScr) this._scrollY = maxScr;
  }

  /** 手指即将拖出内容底时批量追加虚拟关，保证可继续下滑 */
  _maybeExpandTailIfNeeded() {
    if (this._viewportInnerH <= 0) return;
    const span = this._contentWorldHeight();
    const viewportBottomWorld = this._scrollY + this._viewportInnerH;
    const margin = HomeMapArt.HOME_STEP_Y * TAIL_EXPAND_MARGIN_STEPS;
    if (viewportBottomWorld <= span - margin) return;
    this._tailExtra += TAIL_CHUNK_LEVELS;
    this.rebuildRoomNodes();
    this._clampScroll();
  }

  /** 世界坐标系下的可滚动内容总高度（由节点上下留白与间距隐含） */
  _contentWorldHeight() {
    const n = this._roomCount();
    if (n < 1) return HomeMapArt.HOME_PAD_TOP + HomeMapArt.HOME_PAD_BOT;
    return HomeMapArt.nodeCenterY(n) + HomeMapArt.HOME_PAD_BOT;
  }

  enter(_payload) {
    this._tailExtra = 0;
    this.rebuildRoomNodes();
    this._scrollTowardProgress();
    this._dragScroll = false;
    this._fingerOnMap = false;
    this._touchStart = null;
    this._scrollVel = 0;
  }

  /** 将进入场景时的视口对齐到解锁进度附近，便于接续挑战 */
  _scrollTowardProgress() {
    const maxLv = getMaxUnlockedLevel();
    const focusY = HomeMapArt.nodeCenterY(maxLv);
    this._scrollY = focusY - this._viewportInnerH * 0.52;
    this._clampScroll();
    this._scrollDrawY = this._scrollY;
    this._scrollVel = 0;
  }

  /** @returns {number} */
  _maxScroll() {
    const span = this._contentWorldHeight();
    return Math.max(0, span - this._viewportInnerH);
  }

  /** 根据最新解锁刷新节点元数据（尺寸变化时可再调用） */
  rebuildRoomNodes() {
    const w = this.main.screenW;
    const maxLv = getMaxUnlockedLevel();
    const cnt = this._roomCount();
    this._nodes = [];
    for (let level = 1; level <= cnt; level += 1) {
      const cleared = maxLv > level;
      const current = maxLv === level;
      const locked = level > maxLv;
      this._nodes.push({
        level,
        cx: HomeMapArt.nodeCenterX(w, level),
        cy: HomeMapArt.nodeCenterY(level),
        locked,
        cleared,
        current,
      });
    }
  }

  /**
   * 背景柔光斑：增强层次，弱对比避免抢主内容。
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   */
  _drawAmbientOrbs(ctx, w, h) {
    const drawOrb = (ox, oy, r, fill, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      g.addColorStop(0, fill);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawOrb(w * 0.1, h * 0.08, 72, 'rgba(255, 182, 210, 0.55)', 0.7);
    drawOrb(w * 0.9, h * 0.14, 58, 'rgba(170, 214, 255, 0.5)', 0.65);
    drawOrb(w * 0.88, h * 0.62, 90, 'rgba(200, 230, 255, 0.35)', 0.5);
  }

  /** @param {number} w @param {number} h */
  _layoutTopBar(w, h) {
    const ty = h * 0.094;
    this._coinsPillHit = { x: w - 108, y: ty + 28, w: 98, h: 30 };
  }

  /**
   * 顶栏展示名「快乐大扫除」、标语与金币余额。
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   */
  _drawHero(ctx, w, h) {
    this._layoutTopBar(w, h);
    const brand = getActiveGameBrand();
    const title = brand.displayName;
    const slogan = brand.slogan;

    const ty = h * 0.096;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.fillText(title, w / 2 + 0.8, ty + 0.8);
    ctx.fillStyle = Render.COLORS.textMain;
    ctx.fillText(title, w / 2, ty);

    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#8D6E63';
    let sloganShow = slogan;
    while (sloganShow.length > 1 && ctx.measureText(sloganShow).width > w - 32) sloganShow = sloganShow.slice(0, -1);
    if (sloganShow.length < slogan.length) sloganShow = `${sloganShow}…`;
    ctx.fillText(sloganShow, w / 2, ty + 26);

    const cp = this._coinsPillHit;
    if (cp) {
      Render.pathRoundRect(ctx, cp.x, cp.y, cp.w, cp.h, 14);
      const g = ctx.createLinearGradient(cp.x, cp.y, cp.x + cp.w, cp.y + cp.h);
      g.addColorStop(0, '#FFFDE7');
      g.addColorStop(1, '#FFD54F');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#FF8F00';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#BF360C';
      ctx.fillText('金币', cp.x + 10, cp.y + cp.h / 2);
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${getCoins()}`, cp.x + cp.w - 10, cp.y + cp.h / 2);
    }
    ctx.restore();
  }

  /** @returns {{ clipTop: number; viewportInnerH: number }} 与 draw 地图裁剪区一致，供 touchStart 判定 */
  _mapClipFromScreenHeight(h) {
    const footerReserve = 20;
    const clipTop = Math.min(h - 100, Math.max(82, Math.floor(h * 0.185)));
    const clipBot = h - footerReserve;
    return { clipTop, viewportInnerH: clipBot - clipTop };
  }

  /** 藤蔓与关卡节点直接叠在全屏渐变上（无半透明地图底）。 */
  _drawVineMap(ctx, w) {
    HomeMapArt.drawVineRibbon(ctx, this._nodes, this._decorT * 0.45);
    this._nodes.forEach((n) => {
      HomeMapArt.drawHouseBadge(ctx, n, this._decorT);
      HomeMapArt.drawHouseLevelLabel(ctx, n.cx, n.cy, n.level, n.locked);
    });
  }

  /** @param {number} x @param {number} y */
  onTouchStart(x, y) {
    this.rebuildRoomNodes();
    this._touchStart = { x, y };
    this._lastFingerY = y;
    this._dragScroll = false;
    const clip = this._mapClipFromScreenHeight(this.main.screenH);
    this._fingerOnMap = y >= clip.clipTop && y <= clip.clipTop + clip.viewportInnerH;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this._lastFingerT = nowMs / 1000;
    if (this._fingerOnMap) {
      this._scrollVel = 0;
      this._scrollDrawY = this._scrollY;
    }
  }

  /** @param {number} x @param {number} y */
  onTouchMove(x, y) {
    if (!this._fingerOnMap) return;
    if (!this._touchStart) {
      this._touchStart = { x, y };
      this._lastFingerY = y;
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this._lastFingerT = nowMs / 1000;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const now = nowMs / 1000;
    let dt = now - this._lastFingerT;
    if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 120;
    if (dt > 0.065) dt = 0.065;
    this._lastFingerT = now;

    const dyFinger = y - this._lastFingerY;
    this._lastFingerY = y;
    if (Math.abs(y - this._touchStart.y) > 10 || Math.abs(x - this._touchStart.x) > 10) this._dragScroll = true;

    this._scrollY -= dyFinger;
    this._scrollDrawY = this._scrollY;

    /** 手势瞬时速率与历史平滑，用于松手惯性 */
    const instV = -(dyFinger / dt);
    this._scrollVel = this._scrollVel * 0.72 + instV * 0.28;

    this._clampScroll();
    this._maybeExpandTailIfNeeded();

    /** 撞到边界时清零速度分量，减轻边界抖动 */
    const maxScr = this._maxScroll();
    if (this._scrollY <= 0 && this._scrollVel < 0) this._scrollVel = 0;
    else if (this._scrollY >= maxScr && this._scrollVel > 0) this._scrollVel = 0;
  }

  /** @param {number} dt */
  update(dt) {
    const t = typeof dt === 'number' && dt > 0 ? Math.min(dt, 0.05) : 1 / 60;
    this._decorT += t;

    if (!this._fingerOnMap) {
      const maxScr = this._maxScroll();
      if (Math.abs(this._scrollVel) > FLING_STOP_EPS && maxScr > 0.5) {
        this._scrollY += this._scrollVel * t;
        const beforeClamp = this._scrollY;
        this._clampScroll();
        const maxScr2 = this._maxScroll();
        if (Math.abs(beforeClamp - this._scrollY) > 0.01) this._scrollVel *= 0.82;
        this._scrollVel *= Math.pow(BASE_FLING_DRAG, t * 60);
        if (this._scrollY <= 0 && this._scrollVel < 0) this._scrollVel = 0;
        else if (this._scrollY >= maxScr2 && this._scrollVel > 0) this._scrollVel = 0;
        if (Math.abs(this._scrollVel) < FLING_STOP_EPS) this._scrollVel = 0;
      }

      /** 惯性/静止阶段：绘制缓跟 physics，抚平 touch 低频采样带来的阶梯感 */
      const lk = Math.min(1, SCROLL_DRAW_LERP * t);
      this._scrollDrawY += (this._scrollY - this._scrollDrawY) * lk;
      if (
        Math.abs(this._scrollY - this._scrollDrawY) < 0.35 &&
        Math.abs(this._scrollVel) < FLING_STOP_EPS
      )
        this._scrollDrawY = this._scrollY;
      this._maybeExpandTailIfNeeded();
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   */
  draw(ctx, w, h) {
    Render.fillHomeBackgroundGradient(ctx, w, h);
    this._drawAmbientOrbs(ctx, w, h);
    this._drawHero(ctx, w, h);

    const clip = this._mapClipFromScreenHeight(h);
    const { clipTop, viewportInnerH } = clip;
    this._scrollOriginTop = clipTop;
    this._viewportInnerH = viewportInnerH;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, clipTop, w, viewportInnerH);
    ctx.clip();
    ctx.translate(0, this._scrollOriginTop - this._scrollDrawY);
    this._drawVineMap(ctx, w);
    ctx.restore();
  }

  /** @param {number} fx @param {number} fy 画布像素坐标 */
  pickRoomFromScreen(fx, fy) {
    this.rebuildRoomNodes();
    const innerY = fy - this._scrollOriginTop + this._scrollDrawY;
    const R = HomeMapArt.HOME_HIT_RADIUS;
    const R2 = R * R;
    for (let i = this._nodes.length - 1; i >= 0; i -= 1) {
      const n = this._nodes[i];
      if (n.locked) continue;
      const dx = fx - n.cx;
      const dy = innerY - n.cy;
      if (dx * dx + dy * dy <= R2) return n.level;
    }
    return null;
  }

  /** @param {{ ex: number; ey: number; dist: number; trail: { x: number; y: number }[] }|null} p */
  onFingerEnd(p) {
    const wasMap = this._fingerOnMap;
    this._fingerOnMap = false;
    if (wasMap) this._scrollVel *= FLING_RELEASE_SCALE;
    if (!p) {
      this._touchStart = null;
      this._dragScroll = false;
      return;
    }
    try {
      if (!this._touchStart) return;

      const movedFar = Math.hypot(p.ex - this._touchStart.x, p.ey - this._touchStart.y) > 18;
      if (this._dragScroll || movedFar || (p.dist > 52 && p.trail.length > 22)) return;
      const level = this.pickRoomFromScreen(p.ex, p.ey);
      if (level != null) this.router.goto('game', { level });
    } finally {
      this._touchStart = null;
      this._dragScroll = false;
    }
  }

  /** 取消轮指时复位手势状态 */
  onTouchCancel() {
    this._touchStart = null;
    this._dragScroll = false;
    this._fingerOnMap = false;
    this._scrollVel = 0;
    this._scrollDrawY = this._scrollY;
  }
}
