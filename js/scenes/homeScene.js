import { createGameImage } from '../imageAssets';
import { THEME, drawUnifiedPaperBg, detRand01, fillRoundRect, strokeRoundRect } from '../uiTheme';
/** 背景拳头水印个数 */
const FIST_WATERMARK_COUNT = 32;
/** 单枚水印最大边相对屏短边的比例（图本身偏淡，可略大） */
const FIST_WATERMARK_MAX_SIDE_FRAC = 0.11;
/** 主页入场动画总时长。 */
const HOME_INTRO_DURATION_MS = 620;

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

/** 缓出三次曲线：用于透明度与位移动画。 */
function easeOutCubic(t) {
  const p = clamp(t, 0, 1);
  return 1 - (1 - p) ** 3;
}

/** 回弹缓出：用于标题和主视觉轻微弹入。 */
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

/** 正弦摆动：用于静态页面中的轻量浮动感。 */
function oscillate(timeSec, speed, phase, amplitude) {
  return Math.sin(timeSec * speed + phase) * amplitude;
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

/** 绘制带高光与厚底的胶囊按钮，统一首页主次按钮质感。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r 圆角半径，胶囊按钮取 h/2
 * @param {{
 *   fill: string;
 *   stroke: string;
 *   lineWidth: number;
 *   shadowDy: number;
 *   shadowAlpha: number;
 *   fillTop?: string;
 *   fillBottom?: string;
 *   baseFill?: string;
 *   innerStroke?: string;
 *   glossAlpha?: number;
 * }} style
 */
function drawPillButton(ctx, x, y, w, h, r, style) {
  const rr = Math.min(r, h / 2, w / 2);
  ctx.save();
  ctx.fillStyle = style.baseFill || `rgba(138, 84, 41, ${0.16 + style.shadowAlpha * 0.4})`;
  fillRoundRect(ctx, x, y + style.shadowDy, w, h, rr);
  const bg = style.fillTop && style.fillBottom
    ? ctx.createLinearGradient(x, y, x, y + h)
    : null;
  if (bg) {
    bg.addColorStop(0, style.fillTop);
    bg.addColorStop(1, style.fillBottom);
    ctx.fillStyle = bg;
  } else {
    ctx.fillStyle = style.fill;
  }
  fillRoundRect(ctx, x, y, w, h, rr);
  ctx.fillStyle = `rgba(255,255,255,${style.glossAlpha || 0.2})`;
  fillRoundRect(ctx, x + 4, y + 4, w - 8, Math.max(12, h * 0.42), Math.max(10, rr - 4));
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = style.lineWidth;
  strokeRoundRect(ctx, x, y, w, h, rr);
  if (style.innerStroke) {
    ctx.strokeStyle = style.innerStroke;
    ctx.lineWidth = Math.max(1.5, style.lineWidth * 0.45);
    strokeRoundRect(ctx, x + 3, y + 3, w - 6, h - 8, Math.max(8, rr - 4));
  }
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @param {string} color
 */
function drawSpark(ctx, x, y, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.15);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
  ctx.restore();
}

/** 绘制活动感更强的短速度线，强化标题与主视觉周围的动势。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} len
 * @param {number} angle
 * @param {string} color
 */
function drawSpeedLine(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, len * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 0);
  ctx.lineTo(len * 0.5, 0);
  ctx.stroke();
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} lineHeight
 * @returns {string[]}
 */
function wrapTextLines(ctx, text, maxWidth, lineHeight) {
  const lines = [];
  let line = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 游戏启动主场景：按设计稿还原标题区、立绘、标语、胶囊按钮与规则弹窗；触摸区与纵向居中块随安全区计算。 */
export default class HomeScene {
  /**
   * @param {object} opts
   * @param {number} opts.width
   * @param {number} opts.height
   * @param {number} opts.safeTop
   * @param {number} opts.safeBottom
   * @param {boolean} [opts.initialSoundEnabled]
   * @param {object} [opts.handlers]
   * @param {() => void} [opts.handlers.onStartChallenge]
   * @param {(enabled: boolean) => void} [opts.handlers.onToggleSound]
   */
  constructor(opts) {
    this.width = opts.width;
    this.height = opts.height;
    this.safeTop = opts.safeTop;
    this.safeBottom = opts.safeBottom;
    this.handlers = opts.handlers || {};
    /** 是否显示游戏规则弹窗 */
    this.rulesModalOpen = false;
    /** 全局音效开关（后续可与音频管理对接） */
    this.soundEnabled = opts.initialSoundEnabled !== false;
    /** @type {{ start: { x: number; y: number; w: number; h: number }; rules: { x: number; y: number; w: number; h: number }; sound: { x: number; y: number; w: number; h: number }; modalOk?: { x: number; y: number; w: number; h: number } } | null} */
    this._hit = null;
    /** 缓存纵向布局：主内容区顶边、狐狸绘制参数与标语 y */
    this._layoutY = {
      contentTop: 0,
      foxTop: 0,
      foxDrawW: 0,
      foxDrawH: 0,
      sloganY: 0,
    };
    /** 主页入场动画起始时间戳。 */
    this._introStartAt = 0;
    /** 主页标题艺术字抠图 */
    this._imgTitle = createGameImage('images/home-title.png');
    /** 标题行两侧石头/剪刀装饰抠图（右侧水平翻转作剪刀侧） */
    this._imgHand = createGameImage('images/home-hand.png');
    /** 主页中央 NPC 狐狸立绘抠图 */
    this._imgFox = createGameImage('images/home-fox.png');
    this.show();
  }

  /** 重置主页入场动画，供首次进入或返回主页时重新播放。 */
  show() {
    this._introStartAt = 0;
    this.rulesModalOpen = false;
  }

  /**
   * @param {boolean} enabled
   */
  setSoundEnabled(enabled) {
    this.soundEnabled = !!enabled;
  }

  /**
   * @param {number} w
   * @param {number} h
   * @param {number} titleTop
   * @returns {number} 标题区下边界 y（含与狐狸之间的留白起点）
   */
  _measureTitleBlockEnd(w, h, titleTop) {
    const imgT = this._imgTitle;
    if (imgT && imgT.width > 0 && imgT.height > 0) {
      const maxW = w * 0.92;
      const maxH = h * 0.22;
      const scale = Math.min(maxW / imgT.width, maxH / imgT.height, 1);
      const dh = imgT.height * scale;
      return titleTop + dh + 10;
    }
    const titleHeight = Math.min(w * 0.09, 34);
    return titleTop + titleHeight + 8;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {number} titleTop
   * @returns {{ dw: number; dh: number }} 标题图绘制尺寸
   */
  _titleDrawSize(w, h) {
    const imgT = this._imgTitle;
    if (!imgT || imgT.width <= 0 || imgT.height <= 0) return { dw: 0, dh: 0 };
    const maxW = w * 0.92;
    const maxH = h * 0.22;
    const scale = Math.min(maxW / imgT.width, maxH / imgT.height, 1);
    return { dw: imgT.width * scale, dh: imgT.height * scale };
  }

  /**
   * 标题主图居中；手势装饰贴在首行文字中线左右（设计稿石头在「连胜」左、剪刀在「！」右）。
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {number} titleTop
   * @param {number} [timeSec]
   */
  _drawTitleBlock(ctx, w, h, titleTop, timeSec = 0) {
    const imgT = this._imgTitle;
    if (imgT && imgT.width > 0 && imgT.height > 0) {
      const { dw, dh } = this._titleDrawSize(w, h);
      const tx = (w - dw) / 2;
      const glow = ctx.createRadialGradient(w / 2, titleTop + dh * 0.5, 8, w / 2, titleTop + dh * 0.5, Math.max(dw * 0.46, dh));
      glow.addColorStop(0, 'rgba(255,248,219,0.82)');
      glow.addColorStop(1, 'rgba(255,248,219,0)');
      ctx.save();
      ctx.fillStyle = glow;
      ctx.fillRect(tx - 20, titleTop - 16, dw + 40, dh + 32);
      ctx.restore();
      ctx.drawImage(imgT, tx, titleTop, dw, dh);
      const imgH = this._imgHand;
      if (imgH && imgH.width > 0 && imgH.height > 0) {
        const firstLineRatio = 0.26;
        const cy = titleTop + dh * firstLineRatio + dh * .96;
        const lineH = dh * 0.38;
        const hs = Math.min(lineH / imgH.height, (w * 0.11) / imgH.width, 1.02);
        const hw = imgH.width * hs;
        const hh = imgH.height * hs;
        const ly = cy - hh / 2;
        const leftCx = tx + dw * 0.12;
        const rightCx = tx + dw * 0.9;
        ctx.drawImage(imgH, leftCx - hw / 2, ly, hw, hh);
        ctx.save();
        ctx.translate(rightCx, cy);
        ctx.scale(-1, 1);
        ctx.drawImage(imgH, -hw / 2, -hh / 2, hw, hh);
        ctx.restore();
      }
      drawSpark(
        ctx,
        tx + dw * 0.08 + oscillate(timeSec, 1.8, 0.3, 3),
        titleTop + dh * 0.2 + oscillate(timeSec, 2.4, 0.8, 2),
        8,
        'rgba(255, 181, 57, 0.95)',
      );
      drawSpark(
        ctx,
        tx + dw * 0.92 + oscillate(timeSec, 2.2, 1.1, 2.5),
        titleTop + dh * 0.3 + oscillate(timeSec, 2.8, 0.1, 2),
        7,
        'rgba(255, 151, 88, 0.9)',
      );
      drawSpeedLine(
        ctx,
        tx + dw * 0.11,
        titleTop + dh * 0.66 + oscillate(timeSec, 2.1, 0.4, 2),
        12,
        -0.45,
        'rgba(247, 136, 66, 0.62)',
      );
      drawSpeedLine(
        ctx,
        tx + dw * 0.9,
        titleTop + dh * 0.62 + oscillate(timeSec, 2.4, 1.4, 2),
        12,
        0.42,
        'rgba(247, 136, 66, 0.62)',
      );
      return;
    }
    ctx.fillStyle = THEME.btnPrimaryFill;
    ctx.font = `bold ${Math.min(w * 0.065, 26)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('连胜10局！', w / 2, titleTop);
    ctx.fillText('猜拳谎言大挑战', w / 2, titleTop + 30);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} foxTop
   * @param {number} dw
   * @param {number} dh
   */
  _drawFoxCutout(ctx, w, foxTop, dw, dh) {
    const img = this._imgFox;
    if (!img || img.width <= 0 || img.height <= 0 || dw <= 0) return;
    ctx.drawImage(img, (w - dw) / 2, foxTop, dw, dh);
  }

  /**
   * 设计稿背景：纯色 + `home-hand.png` 固定种子散布水印（与标题装饰同源素材）。
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {number} [timeSec]
   * @param {number} [introProgress]
   */
  _drawBackground(ctx, w, h, timeSec = 0, introProgress = 1) {
    ctx.fillStyle = '#fdf7de';
    ctx.fillRect(0, 0, w, h);
    drawUnifiedPaperBg(ctx, w, h);
    ctx.fillStyle = 'rgba(253, 247, 222, 0.58)';
    ctx.fillRect(0, 0, w, h);
    const heroGlow = ctx.createRadialGradient(w / 2, h * 0.38, 20, w / 2, h * 0.38, Math.min(w, h) * 0.46);
    heroGlow.addColorStop(0, 'rgba(255, 242, 212, 0.95)');
    heroGlow.addColorStop(0.42, 'rgba(255, 238, 209, 0.45)');
    heroGlow.addColorStop(1, 'rgba(255, 238, 209, 0)');
    ctx.fillStyle = heroGlow;
    ctx.fillRect(0, 0, w, h);
    const stageGlow = ctx.createRadialGradient(w / 2, h * 0.5, 20, w / 2, h * 0.5, Math.min(w, h) * 0.42);
    stageGlow.addColorStop(0, 'rgba(255, 232, 190, 0.42)');
    stageGlow.addColorStop(0.42, 'rgba(255, 232, 190, 0.18)');
    stageGlow.addColorStop(1, 'rgba(255, 232, 190, 0)');
    ctx.fillStyle = stageGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha *= 0.52 + introProgress * 0.48;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(
      w * 0.16,
      h * 0.12 + oscillate(timeSec, 0.8, 0.2, h * 0.006),
      w * 0.16,
      h * 0.04,
      -0.18,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(
      w * 0.84,
      h * 0.15 + oscillate(timeSec, 0.7, 1.3, h * 0.007),
      w * 0.2,
      h * 0.046,
      0.22,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 165, 0.16)';
    ctx.beginPath();
    ctx.ellipse(
      w * 0.22,
      h * 0.66 + oscillate(timeSec, 0.9, 2.1, h * 0.008),
      w * 0.16,
      h * 0.052,
      -0.25,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(
      w * 0.8,
      h * 0.6 + oscillate(timeSec, 0.95, 0.7, h * 0.007),
      w * 0.14,
      h * 0.05,
      0.28,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
    const img = this._imgHand;
    if (img && img.width > 0 && img.height > 0) {
      const iw = img.width;
      const ih = img.height;
      const shortSide = Math.min(w, h);
      const maxSide = shortSide * FIST_WATERMARK_MAX_SIDE_FRAC;
      ctx.save();
      for (let i = 0; i < FIST_WATERMARK_COUNT; i += 1) {
        const k = i * 9973;
        const nx = 0.02 + detRand01(k + 1) * 0.96;
        const ny = 0.015 + detRand01(k + 3) * 0.97;
        const rot = detRand01(k + 5) * Math.PI * 2;
        const sizeT = 0.78 + detRand01(k + 7) * 0.52;
        const side = maxSide * sizeT;
        const scale = side / Math.max(iw, ih);
        const dw = iw * scale;
        const dh = ih * scale;
        const alphaJitter = (0.09 + detRand01(k + 11) * 0.13) * (0.72 + introProgress * 0.28);
        ctx.save();
        ctx.globalAlpha = Math.min(1, alphaJitter);
        ctx.translate(nx * w, ny * h);
        ctx.rotate(rot);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
      ctx.restore();
    }
    for (let i = 0; i < 12; i += 1) {
      const k = i * 5147;
      drawSpark(
        ctx,
        detRand01(k + 1) * w + oscillate(timeSec, 0.9 + detRand01(k + 9) * 0.8, k, w * 0.004),
        detRand01(k + 3) * h + oscillate(timeSec, 1.2 + detRand01(k + 11) * 0.9, k * 0.7, h * 0.005),
        4 + detRand01(k + 5) * 6,
        `rgba(255,255,255,${(0.2 + detRand01(k + 7) * 0.32) * (0.58 + introProgress * 0.42)})`,
      );
    }
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.86, w * 0.44, h * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(215, 181, 142, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.86, Math.min(w * 0.34, h * 0.16), Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 226, 184, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.82, w * 0.24, h * 0.03, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** 根据画布与安全区计算主内容垂直居中、狐狸可用高度与三枚按钮命中区。 */
  _layout() {
    const w = this.width;
    const h = this.height;
    const padX = w * 0.1;
    const innerTop = this.safeTop;
    const innerBot = this.safeBottom;
    const innerH = innerBot - innerTop;

    const sloganH = 30;

    const btnGap = Math.min(14, innerH * 0.02);
    const pillH = Math.min(50, innerH * 0.078);
    const btnW = w - padX * 2;
    const btnStackH = pillH * 3 + btnGap * 2;

    const footerTextH = 66;
    const footerBottomPad = 18;
    const titleTopProbe = innerTop + 4;
    const titleBlockEndProbe = this._measureTitleBlockEnd(w, h, titleTopProbe);
    const titleImgH = titleBlockEndProbe - titleTopProbe - 10;

    const gapTitleFox = Math.min(12, innerH * 0.018);
    const gapFoxSlogan = Math.min(12, innerH * 0.017);
    const gapSloganBtns = Math.min(20, innerH * 0.026);

    const reservedBottom = footerTextH + footerBottomPad + 6;
    const flexFoxMax = innerH - titleImgH - gapTitleFox - gapFoxSlogan - sloganH - gapSloganBtns - btnStackH - reservedBottom - 16;
    const foxCap = Math.max(100, Math.min(h * 0.47, flexFoxMax));

    const imgF = this._imgFox;
    let foxDh = foxCap;
    let foxDw = w * 0.92;
    if (imgF && imgF.width > 0 && imgF.height > 0) {
      const s = Math.min(foxCap / imgF.height, (w * 0.92) / imgF.width, 1);
      foxDh = imgF.height * s;
      foxDw = imgF.width * s;
    }

    const mainBlockH = titleImgH + gapTitleFox + foxDh + gapFoxSlogan + sloganH + gapSloganBtns + btnStackH;
    const contentTop = innerTop + Math.max(6, (innerH - mainBlockH - reservedBottom) * 0.5);

    const titleTop = contentTop;
    const titleBlockEnd = this._measureTitleBlockEnd(w, h, titleTop);
    const foxTop = titleBlockEnd + gapTitleFox;
    const foxBottom = foxTop + foxDh;
    const sloganY = foxBottom + gapFoxSlogan;
    let btnY = sloganY + sloganH + gapSloganBtns;

    const start = { x: padX, y: btnY, w: btnW, h: pillH };
    btnY += pillH + btnGap;
    const rules = { x: padX, y: btnY, w: btnW, h: pillH };
    btnY += pillH + btnGap;
    const sound = { x: padX, y: btnY, w: btnW, h: pillH };

    let modalOk = null;
    if (this.rulesModalOpen) {
      const mw = w * 0.86;
      const mh = Math.min(h * 0.52, 420);
      const mx = (w - mw) / 2;
      const my = (h - mh) / 2;
      const okH = 44;
      modalOk = { x: mx + mw * 0.15, y: my + mh - okH - 24, w: mw * 0.7, h: okH };
    }

    this._hit = { start, rules, sound, modalOk };
    this._layoutY = {
      contentTop,
      foxTop,
      foxDrawW: foxDw,
      foxDrawH: foxDh,
      sloganY,
    };
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    this._layout();
    const w = this.width;
    const h = this.height;
    const now = nowMs();
    if (!this._introStartAt) this._introStartAt = now;
    const elapsed = now - this._introStartAt;
    const timeSec = elapsed / 1000;
    const introUnit = HOME_INTRO_DURATION_MS / 620;
    const decoP = getStaggerProgress(elapsed, 0, 220 * introUnit);
    const titleP = getStaggerProgress(elapsed, 0, 260 * introUnit);
    const foxP = getStaggerProgress(elapsed, 90 * introUnit, 280 * introUnit);
    const sloganP = getStaggerProgress(elapsed, 180 * introUnit, 220 * introUnit);
    const buttonP = getStaggerProgress(elapsed, 240 * introUnit, 280 * introUnit);
    const footerP = getStaggerProgress(elapsed, 340 * introUnit, 220 * introUnit);

    this._drawBackground(ctx, w, h, timeSec, easeOutCubic(decoP));

    const hit = this._hit;
    if (!hit) return;

    const ly = this._layoutY;
    const titleTop = ly.contentTop;

    ctx.save();
    applyIntroMotion(ctx, titleP, w / 2, titleTop + Math.min(h * 0.08, 44), -24, 0.92);
    this._drawTitleBlock(ctx, w, h, titleTop, timeSec);
    ctx.restore();

    const foxFloat = oscillate(timeSec, 1.8, 0.4, Math.min(6, h * 0.008));
    const foxTop = ly.foxTop + foxFloat;
    ctx.save();
    applyIntroMotion(ctx, foxP, w / 2, ly.foxTop + ly.foxDrawH * 0.48, -18, 0.94);
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255, 244, 224, 0.72)';
    ctx.arc(w / 2, foxTop + ly.foxDrawH * 0.42, Math.max(58, ly.foxDrawW * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255, 219, 174, 0.22)';
    ctx.arc(w / 2, foxTop + ly.foxDrawH * 0.45, Math.max(44, ly.foxDrawW * 0.22), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255, 235, 207, 0.36)';
    ctx.ellipse(w / 2, foxTop + ly.foxDrawH * 0.54, ly.foxDrawW * 0.36, ly.foxDrawH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255, 228, 200, 0.54)';
    ctx.ellipse(w / 2, foxTop + ly.foxDrawH - 6, ly.foxDrawW * 0.31, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    drawSpark(
      ctx,
      w * 0.22 + oscillate(timeSec, 2.2, 0.6, 6),
      foxTop + ly.foxDrawH * 0.24 + oscillate(timeSec, 2.8, 1.2, 4),
      6,
      'rgba(255, 182, 73, 0.88)',
    );
    drawSpark(
      ctx,
      w * 0.78 + oscillate(timeSec, 2.5, 1.4, 6),
      foxTop + ly.foxDrawH * 0.18 + oscillate(timeSec, 2.3, 0.3, 4),
      5,
      'rgba(255, 200, 117, 0.82)',
    );
    ctx.restore();
    ctx.save();
    applyIntroMotion(ctx, foxP, w / 2, ly.foxTop + ly.foxDrawH * 0.48, -18, 0.94);
    drawSpeedLine(ctx, w * 0.16, foxTop + ly.foxDrawH * 0.38, 20, -0.32, 'rgba(255, 164, 73, 0.78)');
    drawSpeedLine(ctx, w * 0.15, foxTop + ly.foxDrawH * 0.44, 13, -0.24, 'rgba(255, 164, 73, 0.55)');
    drawSpeedLine(ctx, w * 0.84, foxTop + ly.foxDrawH * 0.4, 16, 0.28, 'rgba(255, 164, 73, 0.62)');
    this._drawFoxCutout(ctx, w, foxTop, ly.foxDrawW, ly.foxDrawH);
    ctx.restore();

    const sloganW = Math.min(w * 0.74, 290);
    const sloganH = 38;
    const sloganX = (w - sloganW) / 2;
    const sloganTop = ly.sloganY - 7;
    ctx.save();
    applyIntroMotion(ctx, sloganP, w / 2, sloganTop + sloganH / 2, -14, 0.96);
    const sloganGrad = ctx.createLinearGradient(sloganX, sloganTop, sloganX, sloganTop + sloganH);
    sloganGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
    sloganGrad.addColorStop(1, 'rgba(255,248,238,0.96)');
    ctx.fillStyle = 'rgba(210, 164, 120, 0.14)';
    fillRoundRect(ctx, sloganX, sloganTop + 5, sloganW, sloganH, 19);
    ctx.fillStyle = sloganGrad;
    fillRoundRect(ctx, sloganX, sloganTop, sloganW, sloganH, 19);
    ctx.strokeStyle = THEME.strokeCream;
    ctx.lineWidth = 2;
    strokeRoundRect(ctx, sloganX, sloganTop, sloganW, sloganH, 19);
    drawSpark(
      ctx,
      sloganX + 18 + oscillate(timeSec, 2.1, 0.2, 2),
      sloganTop + sloganH / 2,
      5,
      'rgba(255, 170, 90, 0.88)',
    );
    drawSpark(
      ctx,
      sloganX + sloganW - 18 + oscillate(timeSec, 2.4, 1.1, 2),
      sloganTop + sloganH / 2,
      5,
      'rgba(255, 170, 90, 0.88)',
    );
    ctx.fillStyle = THEME.textBrown;
    ctx.font = `600 ${Math.min(w * 0.042, 17)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('出拳要快，猜拳更嗨', w / 2, sloganTop + sloganH / 2 + 1);
    ctx.restore();

    const pillR = hit.start.h / 2;
    const primaryBtnStyle = {
      fill: THEME.btnPrimaryFill,
      stroke: THEME.btnPrimaryStroke,
      lineWidth: Math.max(2.5, w * 0.012),
      shadowDy: 6,
      shadowAlpha: 0.18,
      fillTop: '#F79B52',
      fillBottom: '#E86F3A',
      baseFill: 'rgba(154, 82, 42, 0.34)',
      innerStroke: 'rgba(255, 243, 220, 0.68)',
      glossAlpha: 0.28,
    };
    const secondaryBtnStyle = {
      fill: THEME.btnSecondaryFill,
      stroke: THEME.btnSecondaryStroke,
      lineWidth: Math.max(2.5, w * 0.012),
      shadowDy: 4,
      shadowAlpha: 0.12,
      fillTop: '#FFFDF8',
      fillBottom: '#F9EFE2',
      baseFill: 'rgba(167, 123, 87, 0.2)',
      innerStroke: 'rgba(255, 255, 255, 0.95)',
      glossAlpha: 0.18,
    };
    const panelX = hit.start.x - 8;
    const panelY = hit.start.y - 14;
    const panelW = hit.start.w + 16;
    const panelH = hit.sound.y + hit.sound.h - hit.start.y + 30;
    ctx.save();
    applyIntroMotion(
      ctx,
      buttonP,
      hit.start.x + hit.start.w / 2,
      (hit.start.y + hit.sound.y + hit.sound.h) / 2,
      24,
      0.96,
    );
    ctx.fillStyle = 'rgba(220, 187, 150, 0.22)';
    fillRoundRect(ctx, panelX, panelY + 6, panelW, panelH, 28);
    const panelGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
    panelGrad.addColorStop(0, 'rgba(255, 253, 247, 0.96)');
    panelGrad.addColorStop(1, 'rgba(255, 247, 238, 0.92)');
    ctx.fillStyle = panelGrad;
    fillRoundRect(ctx, panelX, panelY, panelW, panelH, 28);
    ctx.strokeStyle = THEME.strokeWarm;
    ctx.lineWidth = 2;
    strokeRoundRect(ctx, panelX, panelY, panelW, panelH, 28);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.5;
    strokeRoundRect(ctx, panelX + 3, panelY + 3, panelW - 6, panelH - 6, 24);
    const panelBadgeW = Math.min(panelW * 0.46, 148);
    const panelBadgeH = 24;
    const panelBadgeX = panelX + (panelW - panelBadgeW) / 2;
    const panelBadgeY = panelY - 10;
    ctx.fillStyle = 'rgba(214, 147, 88, 0.18)';
    fillRoundRect(ctx, panelBadgeX, panelBadgeY + 3, panelBadgeW, panelBadgeH, panelBadgeH / 2);
    ctx.fillStyle = 'rgba(255, 252, 245, 0.96)';
    fillRoundRect(ctx, panelBadgeX, panelBadgeY, panelBadgeW, panelBadgeH, panelBadgeH / 2);
    ctx.strokeStyle = 'rgba(224, 171, 117, 0.88)';
    ctx.lineWidth = 1.25;
    strokeRoundRect(ctx, panelBadgeX, panelBadgeY, panelBadgeW, panelBadgeH, panelBadgeH / 2);
    ctx.fillStyle = '#A15D2D';
    ctx.font = `bold ${Math.min(w * 0.032, 12)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('选择你的开局姿势', w / 2, panelBadgeY + panelBadgeH / 2 + 1);

    drawPillButton(ctx, hit.start.x, hit.start.y, hit.start.w, hit.start.h, pillR, primaryBtnStyle);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.min(w * 0.044, 18)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('开始挑战', hit.start.x + hit.start.w / 2, hit.start.y + hit.start.h / 2);

    drawPillButton(ctx, hit.rules.x, hit.rules.y, hit.rules.w, hit.rules.h, pillR, secondaryBtnStyle);
    ctx.fillStyle = THEME.textBrown;
    ctx.font = `bold ${Math.min(w * 0.042, 17)}px sans-serif`;
    ctx.fillText('游戏规则', hit.rules.x + hit.rules.w / 2, hit.rules.y + hit.rules.h / 2);

    drawPillButton(ctx, hit.sound.x, hit.sound.y, hit.sound.w, hit.sound.h, pillR, secondaryBtnStyle);
    ctx.fillStyle = THEME.textBrown;
    ctx.font = `bold ${Math.min(w * 0.04, 16)}px sans-serif`;
    ctx.fillText(
      `音效：${this.soundEnabled ? '开' : '关'}`,
      hit.sound.x + hit.sound.w / 2,
      hit.sound.y + hit.sound.h / 2,
    );
    ctx.restore();

    const footBase = Math.min(h, this.safeBottom) - footerBottomPadFrom(h, w);
    const footerW = Math.min(w * 0.82, 306);
    const footerH = 42;
    const footerX = (w - footerW) / 2;
    const footerY = footBase - footerH - 6;
    ctx.save();
    applyIntroMotion(ctx, footerP, w / 2, footerY + footerH / 2, 16, 0.98);
    const footerGrad = ctx.createLinearGradient(footerX, footerY, footerX, footerY + footerH);
    footerGrad.addColorStop(0, 'rgba(255, 252, 243, 0.94)');
    footerGrad.addColorStop(1, 'rgba(255, 248, 233, 0.88)');
    ctx.fillStyle = footerGrad;
    fillRoundRect(ctx, footerX, footerY, footerW, footerH, 19);
    ctx.strokeStyle = 'rgba(204, 166, 101, 0.92)';
    ctx.lineWidth = 1.25;
    strokeRoundRect(ctx, footerX, footerY, footerW, footerH, 19);
    ctx.strokeStyle = 'rgba(255, 251, 238, 0.9)';
    ctx.lineWidth = 1;
    strokeRoundRect(ctx, footerX + 2, footerY + 2, footerW - 4, footerH - 4, 16);

    const healthText = '健康游戏忠告：抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(125, 98, 72, 0.7)';
    const footerFontSize = Math.min(w * 0.022, 9);
    ctx.font = `${footerFontSize}px sans-serif`;
    const healthLines = wrapTextLines(ctx, healthText, footerW - 24, 10).slice(0, 2);
    let healthY = footerY + 12;
    healthLines.forEach((line) => {
      ctx.fillText(line, w / 2, healthY);
      healthY += 10;
    });
    ctx.fillStyle = 'rgba(205, 172, 112, 0.68)';
    ctx.fillRect(footerX + 26, footerY + 24, footerW - 52, 1);
    ctx.fillStyle = 'rgba(128, 99, 70, 0.8)';
    ctx.font = `${footerFontSize}px sans-serif`;
    ctx.fillText('© moretime_2023', w / 2, footerY + 35);
    ctx.restore();
    ctx.restore();


    if (this.rulesModalOpen) {
      ctx.fillStyle = THEME.overlayDim;
      ctx.fillRect(0, 0, w, h);

      const mw = w * 0.86;
      const mh = Math.min(h * 0.52, 420);
      const mx = (w - mw) / 2;
      const my = (h - mh) / 2;

      ctx.fillStyle = 'rgba(255, 252, 246, 0.98)';
      fillRoundRect(ctx, mx, my, mw, mh, 20);
      ctx.fillStyle = 'rgba(82, 168, 184, 0.08)';
      fillRoundRect(ctx, mx + 10, my + 10, mw - 20, 72, 14);
      ctx.strokeStyle = THEME.strokeWarm;
      ctx.lineWidth = 2.5;
      strokeRoundRect(ctx, mx, my, mw, mh, 20);

      ctx.fillStyle = THEME.btnPrimaryFill;
      ctx.font = `bold ${Math.min(w * 0.045, 18)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('游戏规则', mx + mw / 2, my + 18);

      const ruleBody =
        '1. 与 NPC 进行石头剪刀布对战，需连续赢 10 局即可通关。\n' +
        '2. 中途输局或平局均视为挑战失败，需重新开始。\n' +
        '3. NPC 每局赛前会预告自己的出拳，但真假不定，全凭你的判断。\n' +
        `4. 当前音效状态：${this.soundEnabled ? '开启' : '关闭'}。`;
      ctx.fillStyle = THEME.text;
      ctx.font = `${Math.min(w * 0.035, 14)}px sans-serif`;
      ctx.textAlign = 'left';
      const textLeft = mx + 20;
      const textTop = my + 52;
      const textMaxW = mw - 40;
      const paragraphs = ruleBody.split('\n');
      let ty = textTop;
      paragraphs.forEach((p) => {
        const lines = wrapTextLines(ctx, p, textMaxW, 22);
        lines.forEach((line) => {
          ctx.fillText(line, textLeft, ty);
          ty += 22;
        });
        ty += 6;
      });

      if (hit.modalOk) {
        ctx.fillStyle = THEME.btnPrimaryFill;
        fillRoundRect(ctx, hit.modalOk.x, hit.modalOk.y, hit.modalOk.w, hit.modalOk.h, 12);
        ctx.strokeStyle = THEME.btnPrimaryStroke;
        ctx.lineWidth = 2;
        strokeRoundRect(ctx, hit.modalOk.x, hit.modalOk.y, hit.modalOk.w, hit.modalOk.h, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `bold ${Math.min(w * 0.04, 16)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('知道了', hit.modalOk.x + hit.modalOk.w / 2, hit.modalOk.y + hit.modalOk.h / 2);
      }
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'start' | 'rules' | 'sound' | 'close_rules' | null}
   */
  handleTouch(x, y) {
    this._layout();
    const hit = this._hit;
    if (!hit) return null;

    const inside = (r) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

    if (this.rulesModalOpen) {
      if (hit.modalOk && inside(hit.modalOk)) {
        this.rulesModalOpen = false;
        return 'close_rules';
      }
      return null;
    }

    if (inside(hit.start)) {
      if (this.handlers.onStartChallenge) this.handlers.onStartChallenge();
      return 'start';
    }
    if (inside(hit.rules)) {
      this.rulesModalOpen = true;
      return 'rules';
    }
    if (inside(hit.sound)) {
      this.soundEnabled = !this.soundEnabled;
      if (this.handlers.onToggleSound) this.handlers.onToggleSound(this.soundEnabled);
      return 'sound';
    }
    return null;
  }
}

/**
 * 页脚文字距安全区底边的留白，随屏宽下限钳制。
 * @param {number} h
 * @param {number} w
 * @returns {number}
 */
function footerBottomPadFrom(h, w) {
  return Math.max(6, Math.min(12, w * 0.02));
}
