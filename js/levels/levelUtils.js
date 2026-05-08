/**
 * 将所有行补足到最长列数，空缺列用墙填充。
 *
 * @param {string[]} rows
 * @returns {string[]}
 */
export function normalizedRows(rows) {
  const maxLen = rows.reduce((m, r) => Math.max(m, r.length), 0);
  return rows.map((r) => (r.length >= maxLen ? r : r + '#'.repeat(maxLen - r.length)));
}

/** @param {string[]} rows */
export function estimateStepsFromRows(rows) {
  let floors = 0;
  rows.forEach((row) => {
    for (let i = 0; i < row.length; i += 1) {
      if (row[i] !== '#') floors += 1;
    }
  });
  const guess = Math.floor(floors * 1.35) + 4;
  return Math.max(guess, 8);
}
