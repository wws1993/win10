import {
  THEME,
  drawAppBackground,
  drawPrimaryButton,
  drawRobot,
  drawSoftCard,
  fillRoundRect,
} from '../uiTheme';
import { PAGE_CONTENT_TOP } from '../render';
import { getSkinById } from '../skins/skinData';

/** 判断坐标是否落入矩形。 */
function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** 将值限制在区间内。 */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** 设置页：管理音效、震动反馈和低动效模式。 */
export default class SettingsScene {
  constructor({ width, height, safeTop, safeBottom, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.handlers = handlers;
    this.buttons = {};
    this.progress = {
      selectedSkin: 'default',
      soundEnabled: true,
      settings: {
        hapticEnabled: true,
        lowMotionMode: false,
      },
    };
    this.message = '设置会自动保存到本地。';
  }

  /** 刷新设置页展示状态。 */
  show(progress) {
    if (progress) this.progress = progress;
    this.message = '设置会自动保存到本地。';
  }

  /** 绘制设置页。 */
  draw(ctx) {
    this.buttons = { rows: [] };
    this.layout = this._getLayout();
    drawAppBackground(ctx, this.width, this.height);
    this._drawHeader(ctx);
    this._drawPanel(ctx);
    this._drawFooter(ctx);
  }

  /** 计算设置页布局，兼容短屏与长屏。 */
  _getLayout() {
    const aspect = this.height / Math.max(this.width, 1);
    const compact = this.height <= 740 || aspect < 1.75;
    const footerButtonH = 52;
    const footerGap = compact ? 14 : 18;
    const footerButtonY = this.safeBottom - 78;
    const panelY = PAGE_CONTENT_TOP + 82;
    const panelBottom = footerButtonY - footerGap;
    const panelH = clamp(panelBottom - panelY, compact ? 286 : 312, compact ? 338 : 390);
    const rowH = 56;
    const rowGap = compact ? 8 : 12;
    const robotY = panelY + (compact ? 60 : 68);
    const rowsStartY = panelY + (compact ? 112 : 128);
    return { compact, footerButtonH, footerButtonY, panelY, panelH, rowH, rowGap, robotY, rowsStartY };
  }

  /** 处理设置页点击。 */
  handleTouchStart(x, y) {
    if (hitRect(x, y, this.buttons.back)) {
      this.handlers.onHome();
      return 'back';
    }
    for (const row of this.buttons.rows) {
      if (!hitRect(x, y, row.rect)) continue;
      this._toggle(row.key);
      return row.key;
    }
    return null;
  }

  /** 绘制顶部栏。 */
  _drawHeader(ctx) {
    const top = PAGE_CONTENT_TOP;
    drawSoftCard(ctx, 16, top, this.width - 32, 58, 20);
    this.buttons.back = { x: 28, y: top + 11, w: 58, h: 36 };
    ctx.save();
    ctx.fillStyle = 'rgba(90, 62, 43, 0.10)';
    fillRoundRect(ctx, this.buttons.back.x, this.buttons.back.y, this.buttons.back.w, this.buttons.back.h, 18);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('返回', this.buttons.back.x + this.buttons.back.w / 2, this.buttons.back.y + 18);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('设置', this.width / 2, top + 22);
    ctx.fillStyle = THEME.muted;
    ctx.font = '12px sans-serif';
    ctx.fillText('让小圆按你的节奏打扫', this.width / 2, top + 43);
    ctx.restore();
  }

  /** 绘制设置卡片。 */
  _drawPanel(ctx) {
    const x = 22;
    const y = this.layout.panelY;
    const w = this.width - 44;
    const h = this.layout.panelH;
    drawSoftCard(ctx, x, y, w, h, 26);
    drawRobot(
      ctx,
      this.width / 2,
      this.layout.robotY,
      this.layout.compact ? Math.min(46, this.width * 0.12) : Math.min(50, this.width * 0.13),
      'happy',
      0,
      getSkinById(this.progress.selectedSkin),
    );
    const rowX = x + 18;
    const rowW = w - 36;
    this._drawRow(ctx, rowX, this.layout.rowsStartY, rowW, 'soundEnabled', '音效', '按钮、结算与背景音乐', this.progress.soundEnabled);
    this._drawRow(
      ctx,
      rowX,
      this.layout.rowsStartY + this.layout.rowH + this.layout.rowGap,
      rowW,
      'hapticEnabled',
      '触感震动',
      '点击按钮时轻微震动反馈',
      this.progress.settings.hapticEnabled,
    );
    this._drawRow(
      ctx,
      rowX,
      this.layout.rowsStartY + (this.layout.rowH + this.layout.rowGap) * 2,
      rowW,
      'lowMotionMode',
      '低动效模式',
      '减少首页待机动画幅度',
      this.progress.settings.lowMotionMode,
    );
  }

  /** 绘制底部提示。 */
  _drawFooter(ctx) {
    const buttonY = this.layout.footerButtonY;
    drawPrimaryButton(ctx, 38, buttonY, this.width - 76, this.layout.footerButtonH, '保存并返回');
    this.buttons.backBottom = { x: 38, y: buttonY, w: this.width - 76, h: this.layout.footerButtonH };
    this.buttons.rows.push({ key: 'backBottom', rect: this.buttons.backBottom });

    ctx.save();
    ctx.fillStyle = THEME.muted;
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.message, this.width / 2, buttonY - 18);
    ctx.fillStyle = 'rgba(155, 128, 101, 0.72)';
    ctx.fillText('版本：扫扫小圆 MVP', this.width / 2, this.safeBottom - 10);
    ctx.restore();
  }

  /** 绘制一行设置。 */
  _drawRow(ctx, x, y, w, key, title, desc, enabled) {
    const h = 56;
    this.buttons.rows.push({ key, rect: { x, y, w, h } });
    ctx.save();
    ctx.fillStyle = 'rgba(255, 248, 234, 0.72)';
    fillRoundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 16, y + 19);
    ctx.fillStyle = THEME.muted;
    ctx.font = '12px sans-serif';
    ctx.fillText(desc, x + 16, y + 39);
    this._drawSwitch(ctx, x + w - 74, y + 13, enabled);
    ctx.restore();
  }

  /** 绘制开关。 */
  _drawSwitch(ctx, x, y, enabled) {
    ctx.fillStyle = enabled ? THEME.mint : 'rgba(155, 128, 101, 0.24)';
    fillRoundRect(ctx, x, y, 54, 30, 15);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x + (enabled ? 39 : 15), y + 15, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  /** 切换设置项并立即保存。 */
  _toggle(key) {
    if (key === 'backBottom') {
      this.handlers.onHome();
      return;
    }
    if (key === 'soundEnabled') {
      const soundEnabled = !this.progress.soundEnabled;
      this.progress.soundEnabled = soundEnabled;
      this.handlers.onToggleSound(soundEnabled);
      this.message = soundEnabled ? '音效已开启。' : '音效已关闭。';
      return;
    }
    const nextSettings = {
      ...this.progress.settings,
      [key]: !this.progress.settings[key],
    };
    this.progress.settings = this.handlers.onUpdateSettings(nextSettings);
    this.message = key === 'hapticEnabled'
      ? (this.progress.settings.hapticEnabled ? '触感震动已开启。' : '触感震动已关闭。')
      : (this.progress.settings.lowMotionMode ? '低动效模式已开启。' : '低动效模式已关闭。');
  }
}
