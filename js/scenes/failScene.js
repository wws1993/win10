import {
  THEME,
  drawAppBackground,
  drawPrimaryButton,
  drawProgressBar,
  drawRobot,
  drawSoftCard,
  nowMs,
} from '../uiTheme';
import { PAGE_CONTENT_TOP } from '../render';

/** 判断坐标是否落入矩形。 */
function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** 将值限制在区间内。 */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** 失败页：强调差一点、重试和提示。 */
export default class FailScene {
  constructor({ width, height, safeTop, safeBottom, getSelectedSkin, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.getSelectedSkin = getSelectedSkin;
    this.handlers = handlers;
    this.buttons = {};
    this.result = { cleanRate: 0, remainingDirt: 0 };
    this.show(this.result);
  }

  /** 显示失败页并记录失败数据。 */
  show(result = {}) {
    this.startedAt = nowMs();
    this.result = {
      cleanRate: result.cleanRate || 0,
      remainingDirt: result.remainingDirt || 0,
      isDaily: !!result.isDaily,
    };
  }

  /** 绘制失败页。 */
  draw(ctx) {
    const t = (nowMs() - this.startedAt) / 1000;
    this.layout = this._getLayout();
    drawAppBackground(ctx, this.width, this.height);
    this._drawTitle(ctx);
    drawRobot(
      ctx,
      this.width / 2,
      this.layout.heroY + Math.sin(t * 2) * 4,
      this.layout.compact ? Math.min(66, this.width * 0.17) : Math.min(72, this.width * 0.18),
      'sad',
      0,
      this.getSelectedSkin(),
    );
    this._drawInfoCard(ctx);
    this._drawButtons(ctx);
  }

  /** 根据屏幕比例计算失败页布局。 */
  _getLayout() {
    const aspect = this.height / Math.max(this.width, 1);
    const compact = this.height <= 740 || aspect < 1.75;
    const smallBtnH = compact ? 44 : 46;
    const mainBtnH = compact ? 58 : 62;
    const smallBottomInset = compact ? 12 : 16;
    const smallY = this.safeBottom - smallBottomInset - smallBtnH;
    const mainY = smallY - (compact ? 10 : 12) - mainBtnH;
    const infoH = compact ? 152 : 168;
    const infoY = clamp(
      Math.max(this.height * 0.41, PAGE_CONTENT_TOP + 198),
      PAGE_CONTENT_TOP + 180,
      mainY - infoH - (compact ? 12 : 16),
    );
    const heroY = clamp(infoY - (compact ? 66 : 82), PAGE_CONTENT_TOP + 120, infoY - 52);
    return { compact, titleY: PAGE_CONTENT_TOP + (compact ? 30 : 36), heroY, infoY, infoH, mainY, mainBtnH, smallY, smallBtnH };
  }

  /** 处理失败页点击。 */
  handleTouchStart(x, y) {
    if (hitRect(x, y, this.buttons.again)) {
      this.handlers.onAgain(this.result);
      return 'again';
    }
    if (hitRect(x, y, this.buttons.home)) {
      this.handlers.onHome();
      return 'home';
    }
    if (hitRect(x, y, this.buttons.hint)) {
      this.handlers.onAgain(this.result);
      return 'hint';
    }
    return null;
  }

  /** 绘制标题。 */
  _drawTitle(ctx) {
    const y = this.layout.titleY;
    ctx.save();
    ctx.fillStyle = THEME.text;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    ctx.font = `bold ${Math.round(this.width * 0.095)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('差一点就扫完', this.width / 2, y);
    ctx.fillText('差一点就扫完', this.width / 2, y);
    ctx.restore();
  }

  /** 绘制失败信息卡。 */
  _drawInfoCard(ctx) {
    const x = 28;
    const y = this.layout.infoY;
    const w = this.width - 56;
    drawSoftCard(ctx, x, y, w, this.layout.infoH, 24);
    ctx.save();
    const percent = Math.round(this.result.cleanRate * 100);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`清洁度 ${percent}%`, this.width / 2, y + (this.layout.compact ? 38 : 42));
    drawProgressBar(ctx, x + 34, y + (this.layout.compact ? 56 : 62), w - 68, 16, this.result.cleanRate, THEME.blue);
    ctx.fillStyle = THEME.muted;
    ctx.font = '16px sans-serif';
    ctx.fillText(`还剩 ${this.result.remainingDirt} 处污渍`, this.width / 2, y + (this.layout.compact ? 96 : 104));
    ctx.fillText(percent >= 70 ? '路线已经很接近了，再试一次就能亮晶晶！' : '先规划短路线，绕开家具会更稳。', this.width / 2, y + (this.layout.compact ? 124 : 134));
    ctx.restore();
  }

  /** 绘制操作按钮。 */
  _drawButtons(ctx) {
    const mainY = this.layout.mainY;
    this.buttons.again = { x: 38, y: mainY, w: this.width - 76, h: this.layout.mainBtnH };
    drawPrimaryButton(ctx, this.buttons.again.x, mainY, this.buttons.again.w, this.layout.mainBtnH, '重新打扫');
    const y = this.layout.smallY;
    const w = (this.width - 58) / 2;
    this.buttons.hint = { x: 22, y, w, h: this.layout.smallBtnH };
    this.buttons.home = { x: 36 + w, y, w, h: this.layout.smallBtnH };
    this._drawSmallButton(ctx, this.buttons.hint, '路线提示');
    this._drawSmallButton(ctx, this.buttons.home, '回首页');
  }

  /** 绘制次级按钮。 */
  _drawSmallButton(ctx, rect, label) {
    drawSoftCard(ctx, rect.x, rect.y, rect.w, rect.h, 18);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
  }
}
