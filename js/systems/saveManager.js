/** 本地进度：解锁到哪一间（1-based）；金币。 */

const STORAGE_KEY_MAX_UNLOCKED_LEVEL = 'vacuumSweep_maxUnlockedLevel';
const STORAGE_KEY_COINS = 'vacuumSweep_coins';

/** @returns {number} 默认至少解锁第 1 关。 */
export function getMaxUnlockedLevel() {
  try {
    const v = wx.getStorageSync(STORAGE_KEY_MAX_UNLOCKED_LEVEL);
    const n = typeof v === 'number' ? v : parseInt(v, 10);
    if (!Number.isFinite(n) || n < 1) return 1;
    return n;
  } catch (_e) {
    return 1;
  }
}

/** @param {number} level 刚完成的关卡号（1-based）；完成后尝试解锁下一关。 */
export function recordCompletedLevel(level) {
  const next = level + 1;
  const cur = getMaxUnlockedLevel();
  if (next > cur) wx.setStorageSync(STORAGE_KEY_MAX_UNLOCKED_LEVEL, next);
}

/** 调试用：清空关卡进度与金币。 */
export function resetProgress() {
  wx.setStorageSync(STORAGE_KEY_MAX_UNLOCKED_LEVEL, 1);
  wx.setStorageSync(STORAGE_KEY_COINS, 0);
}

/** @returns {number} 金币余额，非负数。 */
export function getCoins() {
  try {
    const v = wx.getStorageSync(STORAGE_KEY_COINS);
    const n = typeof v === 'number' ? v : parseInt(v, 10);
    if (!Number.isFinite(n)) return 0;
    return Math.min(999999999, Math.max(0, n));
  } catch (_e) {
    return 0;
  }
}

/**
 * @param {number} delta 可负；结果钳到 ≥0。
 * @returns {number} 新余额。
 */
export function addCoins(delta) {
  const d = Number(delta) | 0;
  const sum = Math.max(0, getCoins() + d);
  wx.setStorageSync(STORAGE_KEY_COINS, sum);
  return sum;
}

/**
 * 通关金币：保底 +（房间略加成）+ 剩余步数上限加成。
 *
 * @param {number} roomId
 * @param {number} movesLeft
 * @returns {number} 本关实际发放的数额
 */
export function awardVictoryCoins(roomId, movesLeft) {
  const rid = Math.max(1, roomId | 0);
  const ml = Math.max(0, movesLeft | 0);
  const base = 14 + Math.min(12, Math.floor(rid / 8));
  const bonus = Math.min(ml, 48);
  const total = base + bonus;
  addCoins(total);
  return total;
}
