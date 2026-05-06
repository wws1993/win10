import { SKINS } from '../skins/skinData';
import {
  THEME,
  drawAppBackground,
  drawCoinIcon,
  drawPrimaryButton,
  drawRobot,
  drawSoftCard,
  fillRoundRect,
  strokeRoundRect,
} from '../uiTheme';
import { PAGE_CONTENT_TOP } from '../render';

/** 判断坐标是否落入矩形。 */
function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** 皮肤页：展示、购买并选择扫地机器人外观。 */
export default class SkinScene {
  constructor({ width, height, safeTop, safeBottom, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.handlers = handlers;
    this.buttons = {};
    this.progress = { coins: 0, ownedSkins: ['default'], selectedSkin: 'default' };
    this.selectedSkinId = 'default';
    this.message = '皮肤只改变外观，不影响关卡公平。';
  }

  /** 显示皮肤页并刷新存档快照。 */
  show(progress) {
    if (progress) this.progress = progress;
    this.selectedSkinId = this.progress.selectedSkin || 'default';
    this.message = '皮肤只改变外观，不影响关卡公平。';
  }

  /** 绘制皮肤页。 */
  draw(ctx) {
    this.buttons = { cards: [] };
    drawAppBackground(ctx, this.width, this.height);
    this._drawHeader(ctx);
    this._drawCards(ctx);
    this._drawAction(ctx);
  }

  /** 处理皮肤页点击。 */
  handleTouchStart(x, y) {
    if (hitRect(x, y, this.buttons.back)) {
      this.handlers.onHome();
      return 'back';
    }
    if (hitRect(x, y, this.buttons.action)) {
      const skin = SKINS.find((item) => item.id === this.selectedSkinId);
      if (!skin) return null;
      const result = this.handlers.onUseSkin(skin);
      this.progress = result.progress;
      this.message = result.message;
      return 'skinAction';
    }
    for (const item of this.buttons.cards) {
      if (hitRect(x, y, item.rect)) {
        this.selectedSkinId = item.skinId;
        return 'skinSelect';
      }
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
    ctx.fillText('小圆皮肤', this.width / 2, top + 22);
    drawCoinIcon(ctx, this.width - 88, top + 29, 13);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(this.progress.coins), this.width - 68, top + 30);
    ctx.restore();
  }

  /** 绘制皮肤卡片。 */
  _drawCards(ctx) {
    const headerTop = PAGE_CONTENT_TOP;
    const startY = headerTop + 82;
    const cardW = this.width - 44;
    const bottomReserved = Math.max(this.height - this.safeBottom, 18) + 126;
    const availableH = this.safeBottom - bottomReserved - startY;
    const gap = 12;
    const cardH = Math.max(82, Math.min(96, (availableH - gap * (SKINS.length - 1)) / SKINS.length));
    ctx.save();
    SKINS.forEach((skin, index) => {
      const x = 22;
      const y = startY + index * (cardH + gap);
      const owned = this.progress.ownedSkins.includes(skin.id);
      const selected = this.selectedSkinId === skin.id;
      this.buttons.cards.push({ skinId: skin.id, rect: { x, y, w: cardW, h: cardH } });
      drawSoftCard(ctx, x, y, cardW, cardH, 24);
      if (selected) {
        ctx.fillStyle = 'rgba(85, 175, 255, 0.10)';
        fillRoundRect(ctx, x + 5, y + 5, cardW - 10, cardH - 10, 20);
        ctx.strokeStyle = 'rgba(85, 175, 255, 0.82)';
        ctx.lineWidth = 3;
        strokeRoundRect(ctx, x + 5, y + 5, cardW - 10, cardH - 10, 20);
      }
      drawRobot(ctx, x + 54, y + cardH / 2, Math.min(30, cardH * 0.32), 'happy', 0, skin);
      ctx.fillStyle = THEME.text;
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(skin.name, x + 98, y + cardH * 0.28);
      ctx.fillStyle = THEME.muted;
      ctx.font = '13px sans-serif';
      ctx.fillText(skin.desc, x + 98, y + cardH * 0.52);
      ctx.fillStyle = owned ? THEME.mintDark : THEME.gold;
      ctx.font = 'bold 14px sans-serif';
      const tag = owned ? (this.progress.selectedSkin === skin.id ? '使用中' : '已拥有') : `${skin.price} 金币`;
      ctx.fillText(tag, x + 98, y + cardH * 0.76);
      if (selected) this._drawSelectedBadge(ctx, x + cardW - 72, y + 14);
    });
    ctx.restore();
  }

  /** 绘制底部操作按钮和提示。 */
  _drawAction(ctx) {
    const skin = SKINS.find((item) => item.id === this.selectedSkinId) || SKINS[0];
    const owned = this.progress.ownedSkins.includes(skin.id);
    const selected = this.progress.selectedSkin === skin.id;
    const label = selected ? '正在使用' : owned ? '使用皮肤' : `购买 ${skin.price} 金币`;
    const safeGap = Math.max(this.height - this.safeBottom, 18);
    const y = this.safeBottom - safeGap - 70;
    this.buttons.action = { x: 36, y, w: this.width - 72, h: 52 };
    drawPrimaryButton(ctx, this.buttons.action.x, y, this.buttons.action.w, 52, label);
    ctx.save();
    ctx.fillStyle = THEME.muted;
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.message, this.width / 2, y - 18);
    ctx.restore();
  }

  /** 绘制选中状态标签。 */
  _drawSelectedBadge(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = THEME.blue;
    fillRoundRect(ctx, x, y, 52, 24, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('已选', x + 26, y + 12);
    ctx.restore();
  }
}
