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