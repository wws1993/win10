/** @typedef {{ id: string; displayName: string; slogan: string; hudGuide: string; successLine: string; failLine: string }} GameBrandProfile */

/**
 * 游戏内固定展示名与配套说明；微信后台真名仍以 `project` 配置为准。
 *
 * @type {GameBrandProfile}
 */
export const GAME_BRAND = {
  id: 'happy-deep-clean',
  displayName: '快乐大扫除',
  slogan: '划条线、清灰尘，一间一间亮堂堂',
  hudGuide: '划线走位 · 一步一格 · 撞墙停住不扣步 · 剩步越多金币加成越高',
  successLine: '清扫达成，好心情 +1',
  failLine: '步数别急，拐弯短线往往更能翻盘',
};

/** @returns {GameBrandProfile} */
export function getActiveGameBrand() {
  return GAME_BRAND;
}

/** @returns {string} HUD 玩法说明一行 */
export function hudGuideLine() {
  return GAME_BRAND.hudGuide;
}
