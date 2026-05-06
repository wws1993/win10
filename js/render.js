/** 创建全局 Canvas 并导出屏幕与安全区尺寸，供主循环与 UI 布局使用。 */
GameGlobal.canvas = wx.createCanvas();

const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();

canvas.width = windowInfo.screenWidth;
canvas.height = windowInfo.screenHeight;

export const SCREEN_WIDTH = windowInfo.screenWidth;
export const SCREEN_HEIGHT = windowInfo.screenHeight;

const sa = windowInfo.safeArea;
/** 安全区上边界（距屏顶，适配刘海/状态栏） */
export const SAFE_AREA_TOP = sa && typeof sa.top === 'number' ? sa.top : 0;
/**
 * 安全区下边界的 y 坐标（Canvas 自上而下）；脚注与底部按钮应在此线之上留白。
 */
export const SAFE_AREA_BOTTOM = sa && typeof sa.bottom === 'number' ? sa.bottom : SCREEN_HEIGHT;

const CAPSULE_GAP_X = 10;
/** 胶囊菜单下缘到首页金币条的间距 */
const COIN_ROW_GAP_BELOW_MENU = 8;
/** 金币条距离屏幕右侧的最小留白 */
const COIN_BAR_RIGHT_SCREEN_INSET = 14;

/**
 * 根据微信胶囊菜单计算首页顶部布局：避让胶囊占位、读取菜单条下缘供金币第二行对齐。
 */
function computeCapsuleLayout() {
  let rightMargin = 96;
  let menuBottomY = SAFE_AREA_TOP > 0 ? SAFE_AREA_TOP + 44 : 52;
  try {
    if (typeof wx.getMenuButtonBoundingClientRect !== 'function') {
      return { rightMargin, menuBottomY };
    }
    const mb = wx.getMenuButtonBoundingClientRect();
    if (!mb || typeof mb.left !== 'number') return { rightMargin, menuBottomY };
    const computed = SCREEN_WIDTH - mb.left + CAPSULE_GAP_X;
    if (computed >= 56 && computed <= SCREEN_WIDTH - 48) rightMargin = computed;
    if (typeof mb.bottom === 'number') menuBottomY = mb.bottom;
  } catch (err) {
    // 非微信环境或未开放 API 时使用默认留白
  }
  return { rightMargin, menuBottomY };
}

const capsuleLayout = computeCapsuleLayout();

/** 与同排胶囊占位横向避让时的右侧留白参考（金币已改为第二行，保留供其他 UI 参考）。 */
export const CONTENT_RIGHT_MARGIN_TOP = capsuleLayout.rightMargin;

/** 微信胶囊菜单下边界 y（Canvas 坐标，取不到时使用安全区估算）。 */
export const MENU_BUTTON_BOTTOM_Y = capsuleLayout.menuBottomY;

/** 首页金币胶囊条上边 y：置于胶囊正下方一档。 */
export const HOME_COIN_BAR_TOP = capsuleLayout.menuBottomY + COIN_ROW_GAP_BELOW_MENU;

/** 首页金币条右对齐时距屏幕右边的留白。 */
export const HOME_COIN_BAR_RIGHT_INSET = COIN_BAR_RIGHT_SCREEN_INSET;

/** 所有页面首个主要内容的推荐顶部 y，确保完整落在微信胶囊菜单下方。 */
export const PAGE_CONTENT_TOP = capsuleLayout.menuBottomY + 14;