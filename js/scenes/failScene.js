import { createGameImage } from '../imageAssets';
import { fillRoundRect, strokeRoundRect } from '../uiTheme';

/** 失败页主视觉素材兜底宽高比。 */
const HERO_FALLBACK_RATIO = 750 / 900;

/** 失败页入场动画时长。 */
const INTRO_DURATION_MS = 560;
/** 失败页可展示的 NPC 数量。 */
const NPC_COUNT = 10;

/** 将数值限制在给定区间内。 */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** 线性插值。 */
function lerp(from, to, t) {
  return from + (to - from) * t;
}

/** 取当前高精度时间，兼容小游戏环境。 */
function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/** 缓出三次曲线：控制透明度与位移更自然。 */
function easeOutCubic(t) {
  const p = clamp(t, 0, 1);
  return 1 - (1 - p) ** 3;
}

/** 回弹缓出：用于标题与按钮的轻微弹性感。 */
function easeOutBack(t) {
  const p = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

/** 计算分段入场动画进度。 */
function getStaggerProgress(elapsed, delay, duration) {
  if (elapsed <= delay) return 0;
  return clamp((elapsed - delay) / duration, 0, 1);
}

/** 按 contain 规则计算图片绘制尺寸，保证不拉伸。 */
function getContainSize(srcW, srcH, maxW, maxH) {
  const ratio = srcW > 0 && srcH > 0 ? srcW / srcH : HERO_FALLBACK_RATIO;
  const boxRatio = maxW / maxH;
  if (ratio > boxRatio) {
    return { w: maxW, h: maxW / ratio };
  }
  return { w: maxH * ratio, h: maxH };
}

/** 在当前画布状态下应用入场动效。 */
function applyIntroMotion(ctx, progress, centerX, centerY, offsetY, startScale) {
  const alpha = easeOutCubic(progress);
  const translateY = lerp(offsetY, 0, easeOutCubic(progress));
  const scale = lerp(startScale, 1, easeOutBack(progress));
  ctx.globalAlpha *= alpha;
  ctx.translate(centerX, centerY + translateY);
  ctx.scale(scale, scale);
  ctx.translate(-centerX, -centerY);
}

/** 绘制失败页背景。 */
function drawFailBg(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#5563C8');
  bg.addColorStop(0.4, '#7486ED');
  bg.addColorStop(0.72, '#AEB8FF');
  bg.addColorStop(1, '#DDE1FF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const halo = ctx.createRadialGradient(w * 0.5, h * 0.34, 12, w * 0.5, h * 0.34, Math.max(w, h) * 0.5);
  halo.addColorStop(0, 'rgba(255,255,255,0.54)');
  halo.addColorStop(0.35, 'rgba(241,244,255,0.22)');
  halo.addColorStop(1, 'rgba(241,244,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(w * 0.18, h * 0.13, w * 0.17, h * 0.045, -0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.84, h * 0.18, w * 0.2, h * 0.05, 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.88, w * 0.34, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 绘制失败页标题字。 */
function drawTitleText(ctx, text, x, y, fontSize) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.paintOrder = 'stroke fill';
  ctx.font = `bold ${fontSize}px sans-serif`;

  ctx.lineWidth = Math.max(8, fontSize * 0.18);
  ctx.strokeStyle = '#4650A3';
  ctx.strokeText(text, x, y + Math.max(5, fontSize * 0.1));

  ctx.lineWidth = Math.max(4, fontSize * 0.08);
  ctx.strokeStyle = '#F3F5FF';
  ctx.strokeText(text, x, y);

  ctx.fillStyle = '#9AA7FF';
  ctx.fillText(text, x, y + Math.max(5, fontSize * 0.1));
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** 绘制星芒叉号装饰。 */
function drawCrossSpark(ctx, cx, cy, size, color, rotation) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size, -size);
  ctx.lineTo(size, size);
  ctx.moveTo(size, -size);
  ctx.lineTo(-size, size);
  ctx.stroke();
  ctx.restore();
}

/** 绘制失败页装饰，保持静态风格下的轻微漂浮感。 */
function drawFailDecorations(ctx, w, h, timeSec) {
  ctx.save();
  const list = [
    [0.14, 0.18, 12, '#DCE2FF', 0.2, 0.7],
    [0.83, 0.12, 14, '#FFFFFF', -0.18, 1.2],
    [0.9, 0.3, 10, '#DCE2FF', 0.35, 1.8],
    [0.16, 0.72, 16, '#FFFFFF', -0.22, 2.4],
    [0.79, 0.78, 12, '#DCE2FF', 0.16, 3.1],
  ];
  list.forEach(([rx, ry, size, color, drift, phase]) => {
    drawCrossSpark(
      ctx,
      w * rx,
      h * ry + Math.sin(timeSec * 1.2 + phase) * h * 0.006,
      size,
      color,
      drift + Math.sin(timeSec * 0.9 + phase) * 0.12,
    );
  });
  ctx.restore();
}

/** 绘制统计信息卡片。 */
function drawStatCard(ctx, rect, streak, outcomeText) {
  const radius = 24;
  const titleY = rect.y + 12;
  const scoreY = rect.y + 36;
  const descY = rect.y + 68;
  const outcomeY = rect.y + 96;
  ctx.save();

  ctx.fillStyle = 'rgba(65, 74, 144, 0.22)';
  fillRoundRect(ctx, rect.x, rect.y + 6, rect.w, rect.h, radius);

  const bg = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  bg.addColorStop(0, 'rgba(255,255,255,0.98)');
  bg.addColorStop(1, 'rgba(240,243,255,0.94)');
  ctx.fillStyle = bg;
  fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);

  ctx.strokeStyle = 'rgba(173, 184, 255, 0.95)';
  ctx.lineWidth = 2;
  strokeRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 1.25;
  strokeRoundRect(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, Math.max(16, radius - 4));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#5563C8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('本次挑战结果', rect.x + rect.w / 2, titleY);

  ctx.fillStyle = '#36407B';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${streak}/10`, rect.x + rect.w / 2, scoreY);

  ctx.fillStyle = '#5F6799';
  ctx.font = '13px sans-serif';
  ctx.fillText(`已连续击败 ${streak} 位对手`, rect.x + rect.w / 2, descY);

  ctx.fillStyle = '#7B518B';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(outcomeText, rect.x + rect.w / 2, outcomeY);
  ctx.restore();
}

/** 绘制失败页按钮。 */
function drawActionButton(ctx, rect, primary) {
  const radius = rect.h / 2;
  ctx.save();

  ctx.fillStyle = primary ? 'rgba(70, 82, 172, 0.24)' : 'rgba(106, 116, 172, 0.16)';
  fillRoundRect(ctx, rect.x, rect.y + Math.max(5, rect.h * 0.1), rect.w, rect.h, radius);

  const bg = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (primary) {
    bg.addColorStop(0, '#8A97FF');
    bg.addColorStop(1, '#6675E6');
  } else {
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(1, '#EAEFFF');
  }
  ctx.fillStyle = bg;
  fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);

  ctx.fillStyle = primary ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.75)';
  fillRoundRect(
    ctx,
    rect.x + 8,
    rect.y + 6,
    rect.w - 16,
    Math.max(12, rect.h * 0.34),
    Math.max(10, radius - 7),
  );

  ctx.strokeStyle = primary ? '#C8D0FF' : '#BFC8F5';
  ctx.lineWidth = 2;
  strokeRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.restore();
}

/** 失败页：展示失败结果、当前连胜进度与再次挑战入口。 */
export default class FailScene {
  /**
   * @param {object} opts
   * @param {number} opts.width
   * @param {number} opts.height
   * @param {number} opts.safeTop
   * @param {number} opts.safeBottom
   * @param {object} [opts.handlers]
   * @param {() => void} [opts.handlers.onAgain]
   * @param {() => void} [opts.handlers.onHome]
   */
  constructor(opts) {
    this.width = opts.width;
    this.height = opts.height;
    this.safeTop = opts.safeTop;
    this.safeBottom = opts.safeBottom;
    this.handlers = opts.handlers || {};
    /** 失败页默认主视觉：当对手立绘缺失时退回狐狸失败图。 */
    this._imgFallbackHero = createGameImage('images/fail.png');
    /** 失败页可复用的 NPC 立绘。 */
    this._npcImages = Array.from({ length: NPC_COUNT }, (_, i) => createGameImage(`images/npc${i + 1}.png`));
    /** 入场动画起始时间戳。 */
    this._introStartAt = 0;
    /** 当前失败前的连胜数。 */
    this._streak = 0;
    /** 当前失败类型：`draw` 或 `lose`。 */
    this._outcomeType = 'lose';
    /** 当前终结挑战的对手序号（0 开始）。 */
    this._npcIndex = -1;
    /** @type {{ artBox: { x: number; y: number; w: number; h: number }; artDraw: { x: number; y: number; w: number; h: number }; stat: { x: number; y: number; w: number; h: number }; again: { x: number; y: number; w: number; h: number }; home: { x: number; y: number; w: number; h: number }; titleY: number; subY: number; footerY: number } | null} */
    this._hit = null;
    this.show();
  }

  /**
   * 重置失败页状态，并写入当前结果数据。
   * @param {{ streak?: number; outcomeType?: 'draw' | 'lose'; npcIndex?: number }} [payload]
   */
  show(payload = {}) {
    this._introStartAt = 0;
    this._streak = typeof payload.streak === 'number' ? payload.streak : 0;
    this._outcomeType = payload.outcomeType === 'draw' ? 'draw' : 'lose';
    this._npcIndex = typeof payload.npcIndex === 'number' ? payload.npcIndex : -1;
  }

  /** 根据失败来源返回当前应展示的主视觉。 */
  _getHeroImage() {
    if (this._npcIndex >= 0 && this._npcIndex < this._npcImages.length) {
      return this._npcImages[this._npcIndex];
    }
    return this._imgFallbackHero;
  }

  /** 根据安全区计算失败页布局。 */
  _layout() {
    const w = this.width;
    const safeH = this.safeBottom - this.safeTop;
    const topPad = clamp(safeH * 0.03, 22, 38);
    const bottomPad = clamp(safeH * 0.02, 14, 24);
    const titleFont = clamp(Math.min(w * 0.14, safeH * 0.09), 38, 72);
    const subFont = clamp(Math.min(w * 0.05, safeH * 0.03), 15, 24);
    const titleY = this.safeTop + topPad;
    const subY = titleY + titleFont * 1.05 + 18;
    const artTop = subY + subFont + 18;
    const statH = 126;
    const buttonW = clamp(w * 0.38, 166, 214);
    const buttonH = clamp(safeH * 0.06, 46, 56);
    const buttonGap = 14;
    const buttonsBlockH = buttonH * 2 + buttonGap;
    const footerY = this.safeBottom - bottomPad - 22;
    const buttonsTop = footerY - 16 - buttonsBlockH;
    const statY = buttonsTop - 18 - statH;
    const artMaxH = statY - 16 - artTop;
    const artBoxH = clamp(artMaxH, 132, Math.min(safeH * 0.28, 240));
    const artBoxW = Math.min(w * 0.62, 238);
    const artBoxX = (w - artBoxW) / 2;

    const heroImage = this._getHeroImage();
    const heroSrcW = heroImage && heroImage.width > 0 ? heroImage.width : HERO_FALLBACK_RATIO * 100;
    const heroSrcH = heroImage && heroImage.height > 0 ? heroImage.height : 100;
    const contain = getContainSize(heroSrcW, heroSrcH, artBoxW, artBoxH);
    const artDrawX = artBoxX + (artBoxW - contain.w) / 2;
    const artDrawY = artTop + (artBoxH - contain.h) / 2;
    const statW = Math.min(w * 0.78, 292);
    const statX = (w - statW) / 2;
    const buttonX = (w - buttonW) / 2;

    this._hit = {
      artBox: { x: artBoxX, y: artTop, w: artBoxW, h: artBoxH },
      artDraw: { x: artDrawX, y: artDrawY, w: contain.w, h: contain.h },
      stat: { x: statX, y: statY, w: statW, h: statH },
      again: { x: buttonX, y: buttonsTop, w: buttonW, h: buttonH },
      home: { x: buttonX, y: buttonsTop + buttonH + buttonGap, w: buttonW, h: buttonH },
      titleY,
      subY,
      footerY,
    };
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    this._layout();
    const hit = this._hit;
    if (!hit) return;

    const w = this.width;
    const h = this.height;
    if (!this._introStartAt) this._introStartAt = nowMs();
    const elapsed = nowMs() - this._introStartAt;
    const introUnit = INTRO_DURATION_MS / 560;
    const decoP = getStaggerProgress(elapsed, 0, 220 * introUnit);
    const titleP = getStaggerProgress(elapsed, 0, 240 * introUnit);
    const subP = getStaggerProgress(elapsed, 60 * introUnit, 220 * introUnit);
    const artP = getStaggerProgress(elapsed, 120 * introUnit, 260 * introUnit);
    const statP = getStaggerProgress(elapsed, 200 * introUnit, 240 * introUnit);
    const buttonP = getStaggerProgress(elapsed, 260 * introUnit, 260 * introUnit);

    drawFailBg(ctx, w, h);

    ctx.save();
    ctx.globalAlpha = easeOutCubic(decoP);
    drawFailDecorations(ctx, w, h, elapsed / 1000);
    ctx.restore();

    ctx.save();
    applyIntroMotion(ctx, titleP, w / 2, hit.titleY + 36, -24, 0.92);
    drawTitleText(ctx, '挑战失败', w / 2, hit.titleY, clamp(Math.min(w * 0.14, h * 0.08), 38, 72));
    ctx.restore();

    ctx.save();
    applyIntroMotion(ctx, subP, w / 2, hit.subY + 14, -16, 0.96);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.font = `bold ${clamp(Math.min(w * 0.05, h * 0.028), 15, 24)}px sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(242,245,255,0.95)';
    ctx.strokeText(
      this._outcomeType === 'draw' ? '这局打平也算失败，再换个思路试试' : '差一点就赢了，再调整一下策略',
      w / 2,
      hit.subY,
    );
    ctx.fillStyle = '#4C568E';
    ctx.fillText(
      this._outcomeType === 'draw' ? '这局打平也算失败，再换个思路试试' : '差一点就赢了，再调整一下策略',
      w / 2,
      hit.subY,
    );
    ctx.restore();

    ctx.save();
    applyIntroMotion(
      ctx,
      artP,
      hit.artBox.x + hit.artBox.w / 2,
      hit.artBox.y + hit.artBox.h / 2,
      -18,
      0.94,
    );
    const glow = ctx.createRadialGradient(
      w / 2,
      hit.artBox.y + hit.artBox.h * 0.56,
      10,
      w / 2,
      hit.artBox.y + hit.artBox.h * 0.56,
      hit.artBox.w * 0.5,
    );
    glow.addColorStop(0, 'rgba(255,255,255,0.46)');
    glow.addColorStop(0.48, 'rgba(219,226,255,0.24)');
    glow.addColorStop(1, 'rgba(219,226,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(w / 2, hit.artBox.y + hit.artBox.h * 0.6, hit.artBox.w * 0.48, hit.artBox.h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    const heroImage = this._getHeroImage();
    if (heroImage && heroImage.width > 0 && heroImage.height > 0) {
      ctx.drawImage(heroImage, hit.artDraw.x, hit.artDraw.y, hit.artDraw.w, hit.artDraw.h);
    }
    ctx.restore();

    ctx.save();
    applyIntroMotion(ctx, statP, hit.stat.x + hit.stat.w / 2, hit.stat.y + hit.stat.h / 2, 18, 0.96);
    drawStatCard(
      ctx,
      hit.stat,
      this._streak,
      this._outcomeType === 'draw' ? '本局结果：平局判负' : '本局结果：被对手击败',
    );
    ctx.restore();

    ctx.save();
    applyIntroMotion(
      ctx,
      buttonP,
      hit.again.x + hit.again.w / 2,
      (hit.again.y + hit.home.y + hit.home.h) / 2,
      24,
      0.96,
    );
    [
      { key: 'again', label: '再来一局', primary: true },
      { key: 'home', label: '返回主页', primary: false },
    ].forEach(({ key, label, primary }) => {
      const rect = hit[key];
      drawActionButton(ctx, rect, primary);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${clamp(Math.min(w * 0.06, rect.h * 0.5), 18, 24)}px sans-serif`;
      ctx.fillStyle = primary ? '#FFFFFF' : '#4F5B97';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
      ctx.restore();
    });
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('重新调整判断，继续冲击 10 连胜', w / 2, hit.footerY);
    ctx.restore();
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'again' | 'home' | null}
   */
  handleTouch(x, y) {
    this._layout();
    const hit = this._hit;
    if (!hit) return null;

    const inside = (rect) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
    if (inside(hit.again)) {
      if (this.handlers.onAgain) this.handlers.onAgain();
      return 'again';
    }
    if (inside(hit.home)) {
      if (this.handlers.onHome) this.handlers.onHome();
      return 'home';
    }
    return null;
  }
}
