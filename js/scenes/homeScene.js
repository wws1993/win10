import {
  THEME,
  detRand01,
  drawAppBackground,
  drawCoinIcon,
  drawPrimaryButton,
  drawRobot,
  drawSoftCard,
  fillRoundRect,
  nowMs,
} from '../uiTheme';
import { HOME_COIN_BAR_RIGHT_INSET, PAGE_CONTENT_TOP } from '../render';
import { getSkinById } from '../skins/skinData';

/** 开发入口：需在标题区域内连续点击次数 */
const DEV_TITLE_TAP_TARGET = 5;
/** 连续点击标题的超时间隔（毫秒），超时则从 1 重新开始计数 */
const DEV_TITLE_TAP_RESET_MS = 2000;

/** 首页头部行高：标题命中区和金币条统一底部对齐。 */
const HEADER_ROW_H = 42;

/** 判断坐标是否落入矩形。 */
function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** 将数值限制在给定区间。 */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** 首页：展示主视觉、开始入口和轻量功能入口。 */
export default class HomeScene {
  constructor({ width, height, safeTop, safeBottom, devToolsEnabled = false, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.handlers = handlers;
    this.devToolsEnabled = devToolsEnabled;
    this.startedAt = nowMs();
    this.buttons = {};
    /** 最近一次绘制的首页头部内容底边界 y，供 Hero 下移；在首帧 `_drawHeader` 前不可用。 */
    this._layoutHeaderBottomY = 0;
    /** 标题连续点击计数（开发预览入口）。 */
    this._devTitleTapCount = 0;
    /** 上一次点击标题的时间戳（毫秒）。 */
    this._devTitleLastTapAt = 0;
    this.progress = {
      currentLevel: 1,
      unlockedLevel: 1,
      coins: 0,
      settings: { lowMotionMode: false },
    };
  }

  /** 重置首页入场与待机动画。 */
  show(progress) {
    this.startedAt = nowMs();
    if (progress) this.progress = progress;
  }

  /** 标题行上边 y（与胶囊同一水平带左侧，不占胶囊下方金币行）。 */
  _titleRowTop() {
    return PAGE_CONTENT_TOP;
  }

  /** 根据屏幕比例返回首页布局分档。 */
  _getLayoutTier() {
    const aspect = this.height / Math.max(this.width, 1);
    if (this.height <= 700 || aspect < 1.72) return 'compact';
    if (this.height >= 860 || aspect > 2.05) return 'tall';
    return 'regular';
  }

  /** 计算首页关键布局（主视觉、开始按钮、底部入口）以统一比例策略。 */
  _getHomeLayout() {
    const tier = this._getLayoutTier();
    const featureSize = tier === 'compact' ? 72 : 78;
    const featureBottomInset = tier === 'tall' ? 24 : 18;
    const featureY = this.safeBottom - featureBottomInset - featureSize;

    const startH = tier === 'compact' ? 62 : 66;
    const startW = this.width - 78;
    const startX = 39;
    const startToFeatureGap = tier === 'compact' ? 14 : 20;
    const startY = featureY - startToFeatureGap - startH;

    const headerGap = tier === 'compact' ? 8 : 12;
    const headerBottom = typeof this._layoutHeaderBottomY === 'number' ? this._layoutHeaderBottomY : this._titleRowTop() + 100;
    const heroTop = Math.max(
      this.safeTop + (tier === 'compact' ? 80 : 88),
      this.height * (tier === 'tall' ? 0.145 : 0.16),
      headerBottom + headerGap,
    );
    const heroBottomGap = tier === 'compact' ? 22 : 30;
    const heroBottom = startY - heroBottomGap;
    const heroMinH = tier === 'compact' ? 170 : 196;
    const heroMaxH = this.height * (tier === 'tall' ? 0.5 : 0.47);
    const heroSpace = heroBottom - heroTop;
    const heroH = heroSpace > 0
      ? clamp(heroSpace, Math.min(heroMinH, heroSpace), heroMaxH)
      : 120;

    return {
      tier,
      hero: { y: heroTop, h: heroH },
      start: { x: startX, y: startY, w: startW, h: startH },
      feature: { y: featureY, size: featureSize },
      unlockTextGap: tier === 'compact' ? 14 : 18,
    };
  }

  /** 绘制首页。 */
  draw(ctx) {
    const w = this.width;
    const h = this.height;
    const t = this.progress.settings && this.progress.settings.lowMotionMode ? 0 : (nowMs() - this.startedAt) / 1000;
    drawAppBackground(ctx, w, h);
    this._drawHeader(ctx);
    this._drawHero(ctx, t);
    this._drawButtons(ctx);
  }

  /** 处理首页点击。 */
  handleTouchStart(x, y) {
    if (this.buttons.titleDevTap && hitRect(x, y, this.buttons.titleDevTap)) {
      return this._handleDevTitleTap();
    }
    if (hitRect(x, y, this.buttons.start)) {
      this.handlers.onStartGame();
      return 'start';
    }
    if (this.buttons.skin && hitRect(x, y, this.buttons.skin)) {
      this.handlers.onOpenSkin();
      return 'skin';
    }
    if (this.buttons.daily && hitRect(x, y, this.buttons.daily)) {
      this.handlers.onOpenDailyChallenge();
      return 'daily';
    }
    if (this.buttons.settings && hitRect(x, y, this.buttons.settings)) {
      this.handlers.onOpenSettings();
      return 'settings';
    }
    return null;
  }

  /** 连续点击标题进入开发预览；需在 main 开启 devToolsEnabled。 */
  _handleDevTitleTap() {
    if (!this.devToolsEnabled) return null;
    const now = nowMs();
    if (now - this._devTitleLastTapAt > DEV_TITLE_TAP_RESET_MS) this._devTitleTapCount = 0;
    this._devTitleLastTapAt = now;
    this._devTitleTapCount += 1;
    if (this._devTitleTapCount >= DEV_TITLE_TAP_TARGET) {
      this._devTitleTapCount = 0;
      this.handlers.onOpenLevelPreview();
      return 'levelPreview';
    }
    return 'titleDevTap';
  }

  /** 绘制标题与金币条。 */
  _drawHeader(ctx) {
    const titleTop = this._titleRowTop();
    const coinBarH = HEADER_ROW_H;
    const coinTop = titleTop;

    ctx.save();
    ctx.fillStyle = THEME.text;
    ctx.font = `bold ${Math.round(this.width * 0.096)}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText('扫扫小圆', 26, titleTop + HEADER_ROW_H / 2 + 2);
    ctx.fillText('扫扫小圆', 26, titleTop + HEADER_ROW_H / 2 + 2);

    // 隐藏开发入口判定区：命中标题区域连续点击 5 次进入预览（需 devToolsEnabled）。
    this.buttons.titleDevTap = {
      x: 10,
      y: titleTop,
      w: Math.min(Math.round(this.width * 0.55), 240),
      h: HEADER_ROW_H,
    };

    const coinW = 108;
    const coinX = this.width - HOME_COIN_BAR_RIGHT_INSET - coinW;

    drawSoftCard(ctx, coinX, coinTop, coinW, coinBarH, 21);
    drawCoinIcon(ctx, coinX + 24, coinTop + coinBarH / 2, 13);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(this.progress.coins), coinX + 46, coinTop + 22);
    ctx.restore();

    // 主视觉上移顶：避开标题与胶囊下方金币两行
    this._layoutHeaderBottomY = titleTop + HEADER_ROW_H + 12;
  }

  /** 绘制半脏半净地板和机器人主视觉。 */
  _drawHero(ctx, timeSec) {
    const layout = this._getHomeLayout();
    const margin = 22;
    const y = layout.hero.y;
    const h = layout.hero.h;
    drawSoftCard(ctx, margin, y, this.width - margin * 2, h, 28);

    ctx.save();
    ctx.beginPath();
    fillRoundRect(ctx, margin + 10, y + 10, this.width - margin * 2 - 20, h - 20, 24);
    ctx.clip();
    const half = this.width / 2;
    ctx.fillStyle = '#BFA27F';
    ctx.fillRect(margin, y, half - margin, h);
    ctx.fillStyle = THEME.wood;
    ctx.fillRect(half, y, half - margin, h);
    ctx.strokeStyle = 'rgba(154, 122, 86, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i += 1) {
      const lineY = y + 22 + i * 42;
      ctx.beginPath();
      ctx.moveTo(margin + 12, lineY);
      ctx.lineTo(this.width - margin - 12, lineY);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i += 1) {
      const x = margin + 24 + detRand01(i * 9 + 1) * (half - margin - 48);
      const dy = y + 28 + detRand01(i * 9 + 2) * (h - 70);
      ctx.fillStyle = `rgba(90,70,48,${0.18 + detRand01(i * 9 + 3) * 0.22})`;
      ctx.beginPath();
      ctx.arc(x, dy, 3 + detRand01(i * 9 + 4) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 8; i += 1) {
      const x = half + 28 + detRand01(i * 13 + 1) * (half - margin - 58);
      const dy = y + 36 + detRand01(i * 13 + 2) * (h - 86);
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath();
      ctx.moveTo(x, dy - 8);
      ctx.lineTo(x + 4, dy - 2);
      ctx.lineTo(x + 11, dy);
      ctx.lineTo(x + 4, dy + 3);
      ctx.lineTo(x, dy + 10);
      ctx.lineTo(x - 4, dy + 3);
      ctx.lineTo(x - 11, dy);
      ctx.lineTo(x - 4, dy - 2);
      ctx.closePath();
      ctx.fill();
    }
    drawRobot(
      ctx,
      this.width * 0.5,
      y + h * 0.62 + Math.sin(timeSec * 2.2) * 5,
      Math.min(64, this.width * 0.17),
      'happy',
      0,
      getSkinById(this.progress.selectedSkin),
    );
    ctx.restore();
  }

  /** 绘制开始按钮与次级入口。 */
  _drawButtons(ctx) {
    const layout = this._getHomeLayout();
    const startX = layout.start.x;
    const startW = layout.start.w;
    const startH = layout.start.h;
    const startY = layout.start.y;
    this.buttons.start = { x: startX, y: startY, w: startW, h: startH };
    const startLabel = this.progress.unlockedLevel > 1
      ? `继续第 ${this.progress.currentLevel} 关`
      : '开始打扫';
    drawPrimaryButton(ctx, startX, startY, startW, startH, startLabel);

    ctx.save();
    ctx.fillStyle = THEME.muted;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`已解锁到第 ${this.progress.unlockedLevel} 关`, this.width / 2, startY - layout.unlockTextGap);
    ctx.restore();

    const labels = ['皮肤', '每日挑战', '设置'];
    const iconTypes = ['skin', 'daily', 'settings'];
    const size = layout.feature.size;
    const gap = (this.width - size * 3) / 4;
    const y = layout.feature.y;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    labels.forEach((label, i) => {
      const x = gap + i * (size + gap);
      if (i === 0) this.buttons.skin = { x, y, w: size, h: size };
      if (i === 1) this.buttons.daily = { x, y, w: size, h: size };
      if (i === 2) this.buttons.settings = { x, y, w: size, h: size };
      drawSoftCard(ctx, x, y, size, size, 22);
      this._drawFeatureIcon(ctx, iconTypes[i], x + size / 2, y + 29, i === 0 ? THEME.mint : i === 1 ? THEME.gold : '#B9A6FF');
      ctx.fillStyle = THEME.text;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(label, x + size / 2, y + 58);
    });
    ctx.restore();
  }

  /** 绘制首页底部功能入口图标。 */
  _drawFeatureIcon(ctx, type, cx, cy, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(90, 62, 43, 0.16)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    fillRoundRect(ctx, cx - 22, cy - 18, 44, 36, 18);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (type === 'skin') {
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 2, 1.5, 0, Math.PI * 2);
      ctx.arc(cx + 4, cy - 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 5);
      ctx.quadraticCurveTo(cx, cy + 8, cx + 5, cy + 5);
      ctx.stroke();
    } else if (type === 'daily') {
      fillRoundRect(ctx, cx - 10, cy - 10, 20, 20, 5);
      ctx.fillStyle = color;
      fillRoundRect(ctx, cx - 7, cy - 3, 14, 9, 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 7, cy - 7, 14, 2);
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (let i = 0; i < 8; i += 1) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
        ctx.lineTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
