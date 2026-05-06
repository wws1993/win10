import {
  THEME,
  drawAppBackground,
  drawCoinIcon,
  drawPrimaryButton,
  drawRobot,
  drawSoftCard,
  fillRoundRect,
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

/** 成功结算页。 */
export default class SuccessScene {
  constructor({ width, height, safeTop, safeBottom, getSelectedSkin, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.getSelectedSkin = getSelectedSkin;
    this.handlers = handlers;
    this.buttons = {};
    this.result = { batteryRemain: 0, batteryTotal: 1, coins: 40, isLastLevel: false };
    this.show(this.result);
  }

  /** 显示成功页并记录结算数据。 */
  show(result = {}) {
    this.startedAt = nowMs();
    this.result = {
      batteryRemain: result.batteryRemain || 0,
      batteryTotal: result.batteryTotal || 1,
      coins: Number.isFinite(result.coins) ? result.coins : 40,
      level: result.level || 1,
      levelName: result.levelName || '直线清扫',
      isLastLevel: !!result.isLastLevel,
      isDaily: !!result.isDaily,
    };
  }

  /** 绘制成功结算页。 */
  draw(ctx) {
    const t = (nowMs() - this.startedAt) / 1000;
    this.layout = this._getLayout();
    drawAppBackground(ctx, this.width, this.height);
    this._drawTitle(ctx);
    this._drawHero(ctx, t);
    this._drawCompareCard(ctx);
    this._drawReward(ctx);
    this._drawButtons(ctx);
  }

  /** 根据屏幕比例计算成功页布局。 */
  _getLayout() {
    const aspect = this.height / Math.max(this.width, 1);
    const compact = this.height <= 740 || aspect < 1.75;
    const tall = this.height >= 860 || aspect > 2.05;
    const tier = compact ? 'compact' : (tall ? 'tall' : 'regular');
    const titleY = PAGE_CONTENT_TOP + (compact ? 22 : 28);
    const subtitleOffset = compact ? 56 : 72;
    const subtitleY = titleY + subtitleOffset;
    const smallBtnH = compact ? 44 : 46;
    const mainBtnH = compact ? 58 : 62;
    const bottomInset = compact ? 12 : 16;
    const smallY = this.safeBottom - bottomInset - smallBtnH;
    const mainY = smallY - (compact ? 10 : 12) - mainBtnH;
    const rewardH = compact ? 58 : 62;
    const rewardY = mainY - (compact ? 66 : 84);
    const contentTop = subtitleY + (compact ? 22 : 30);
    const contentBottom = rewardY - (compact ? 10 : 14);
    const heroZone = compact ? 86 : 100;
    const compareMinH = compact ? 100 : 120;
    const comparePrefH = compact ? 136 : 156;
    const compareMaxH = Math.max(compareMinH, contentBottom - contentTop - heroZone);
    const compareH = clamp(comparePrefH, compareMinH, compareMaxH);
    const compareY = contentBottom - compareH;
    const heroY = clamp(
      compareY - (compact ? 84 : 98),
      contentTop + (compact ? 16 : 20),
      compareY - (compact ? 14 : 18),
    );
    return {
      tier,
      compact,
      titleY,
      subtitleOffset,
      heroY,
      compareY,
      compareH,
      rewardY,
      rewardH,
      mainY,
      mainBtnH,
      smallY,
      smallBtnH,
    };
  }

  /** 处理按钮点击。 */
  handleTouchStart(x, y) {
    if (hitRect(x, y, this.buttons.next)) {
      this.handlers.onNext(this.result);
      return 'next';
    }
    if (hitRect(x, y, this.buttons.again)) {
      this.handlers.onAgain(this.result);
      return 'again';
    }
    if (hitRect(x, y, this.buttons.home)) {
      this.handlers.onHome();
      return 'home';
    }
    return null;
  }

  /** 绘制标题和通关信息。 */
  _drawTitle(ctx) {
    const y = this.layout.titleY;
    ctx.save();
    ctx.fillStyle = THEME.gold;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.font = `bold ${Math.round(this.width * 0.12)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('亮晶晶！', this.width / 2, y);
    ctx.fillText('亮晶晶！', this.width / 2, y);
    ctx.fillStyle = THEME.text;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.font = this.layout.compact ? 'bold 17px sans-serif' : 'bold 20px sans-serif';
    const subtitle = this.result.isDaily
      ? `每日挑战完成 · 剩余电量 ${this.result.batteryRemain}`
      : `第 ${this.result.level} 关完成 · 剩余电量 ${this.result.batteryRemain}`;
    ctx.strokeText(subtitle, this.width / 2, y + this.layout.subtitleOffset);
    ctx.fillText(subtitle, this.width / 2, y + this.layout.subtitleOffset);
    ctx.restore();
  }

  /** 绘制庆祝机器人。 */
  _drawHero(ctx, t) {
    const y = this.layout.heroY;
    const size = this.layout.compact ? Math.min(68, this.width * 0.17) : Math.min(74, this.width * 0.18);
    drawRobot(ctx, this.width / 2, y + Math.sin(t * 3) * 5, size, 'happy', t * 1.4, this.getSelectedSkin());
    ctx.save();
    for (let i = 0; i < 12; i += 1) {
      const angle = i * 0.9 + t;
      const r = 62 + (i % 4) * 12;
      ctx.fillStyle = i % 2 ? THEME.mint : THEME.gold;
      ctx.beginPath();
      ctx.arc(this.width / 2 + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** 绘制清洁前后对比卡。 */
  _drawCompareCard(ctx) {
    const x = 26;
    const y = this.layout.compareY;
    const w = this.width - 52;
    const h = this.layout.compareH;
    drawSoftCard(ctx, x, y, w, h, 24);
    ctx.save();
    ctx.fillStyle = THEME.text;
    ctx.font = this.layout.compact ? 'bold 16px sans-serif' : 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('清洁前后对比', this.width / 2, y + 28);
    const boxW = (w - 76) / 2;
    const roomY = y + (this.layout.compact ? 44 : 48);
    const roomH = this.layout.compact ? 66 : 76;
    this._drawMiniRoom(ctx, x + 22, roomY, boxW, roomH, false);
    this._drawMiniRoom(ctx, x + w - 22 - boxW, roomY, boxW, roomH, true);
    ctx.fillStyle = THEME.mintDark;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('→', this.width / 2, y + (this.layout.compact ? 86 : 94));
    ctx.fillStyle = THEME.muted;
    ctx.font = '13px sans-serif';
    ctx.fillText('清洁前', x + 22 + boxW / 2, y + h - 16);
    ctx.fillText('清洁后', x + w - 22 - boxW / 2, y + h - 16);
    ctx.restore();
  }

  /** 绘制奖励卡。 */
  _drawReward(ctx) {
    const x = 38;
    const y = this.layout.rewardY;
    const w = this.width - 76;
    drawSoftCard(ctx, x, y, w, this.layout.rewardH, 22);
    ctx.save();
    drawCoinIcon(ctx, x + 56, y + this.layout.rewardH / 2, 18);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`金币 +${this.result.coins}`, this.width / 2 + 20, y + this.layout.rewardH / 2 + 1);
    ctx.restore();
  }

  /** 绘制按钮。 */
  _drawButtons(ctx) {
    const mainY = this.layout.mainY;
    this.buttons.next = { x: 38, y: mainY, w: this.width - 76, h: this.layout.mainBtnH };
    const label = this.result.isDaily ? '回首页' : (this.result.isLastLevel ? '再玩一次' : '下一关');
    drawPrimaryButton(ctx, this.buttons.next.x, mainY, this.buttons.next.w, this.layout.mainBtnH, label);
    const y = this.layout.smallY;
    const w = (this.width - 58) / 2;
    this.buttons.again = { x: 22, y, w, h: this.layout.smallBtnH };
    this.buttons.home = { x: 36 + w, y, w, h: this.layout.smallBtnH };
    this._drawSmallButton(ctx, this.buttons.again, '重玩优化路线');
    this._drawSmallButton(ctx, this.buttons.home, '回首页');
  }

  /** 绘制对比小房间。 */
  _drawMiniRoom(ctx, x, y, w, h, clean) {
    ctx.fillStyle = clean ? '#F7DEB5' : '#BFA27F';
    fillRoundRect(ctx, x, y, w, h, 14);
    if (!clean) {
      ctx.fillStyle = 'rgba(90,70,48,0.36)';
      for (let i = 0; i < 8; i += 1) {
        ctx.beginPath();
        ctx.arc(x + 14 + i * 13, y + 16 + (i % 3) * 16, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.74)';
      ctx.beginPath();
      ctx.arc(x + w * 0.62, y + h * 0.42, 8, 0, Math.PI * 2);
      ctx.fill();
    }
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
