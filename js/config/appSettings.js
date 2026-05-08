/** 开发与启动用全局配置：修改后需重新构建/刷新小游戏以生效。 */

/** @typedef {'home' | 'game' | 'success' | 'fail'} AppInitialScene */

/**
 * @type {{
 *   initialScene: AppInitialScene;
 *   initialGameLevel: number;
 *   initialSuccessLevel: number;
 *   initialSuccessCoinsEarned: number;
 *   initialFailLevel: number;
 * }}
 */
export const appSettings = {
  /** 冷启动时进入的首屏场景 */
  initialScene: 'home',
  /** initialScene 为 game 时使用的关卡序号 */
  initialGameLevel: 1,
  /** initialScene 为 success 时展示的「第 N 间」；进入该页会按现有逻辑写入通关进度 */
  initialSuccessLevel: 1,
  /** 同上：金币展示占位（不真实写入存档扣加，仅用 UI 预览） */
  initialSuccessCoinsEarned: 20,
  /** initialScene 为 fail 时展示的关卡序号 */
  initialFailLevel: 1,
};

/** @returns {{ name: string; payload: object }} router.goto 的首参 */
export function getInitialRoute() {
  switch (appSettings.initialScene) {
    case 'game':
      return { name: 'game', payload: { level: appSettings.initialGameLevel } };
    case 'success':
      return {
        name: 'success',
        payload: {
          level: appSettings.initialSuccessLevel,
          coinsEarned: appSettings.initialSuccessCoinsEarned,
        },
      };
    case 'fail':
      return { name: 'fail', payload: { level: appSettings.initialFailLevel } };
    case 'home':
    default:
      return { name: 'home', payload: {} };
  }
}
