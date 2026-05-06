import { LEVELS } from './levelData';

const DAILY_REWARD_COINS = 80;

/** @returns {string} 本地日期键，格式 YYYY-MM-DD。 */
export function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** @param {string} dateKey */
function hashDateKey(dateKey) {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  return hash;
}

/** @param {unknown} value */
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/** 根据当天日期生成固定每日挑战。 */
export function getDailyChallenge(dateKey = getTodayKey()) {
  const candidates = LEVELS.slice(4);
  const hash = hashDateKey(dateKey);
  const template = candidates[hash % candidates.length] || LEVELS[0];
  const level = clone(template);
  level.id = 1000 + template.id;
  level.sourceLevelId = template.id;
  level.isDaily = true;
  level.dailyDate = dateKey;
  level.dailyRewardCoins = DAILY_REWARD_COINS;
  level.name = `每日挑战 ${dateKey.slice(5)}`;
  level.goal = `今日主题：${template.name}`;
  level.hint = `${template.hint} 通关可领取 ${DAILY_REWARD_COINS} 金币。`;
  return level;
}
