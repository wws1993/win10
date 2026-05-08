import { generateRoomDefinition } from './randomRoomGenerator';

/** @typedef {import('./randomRoomGenerator').LevelDef} LevelDef */

export { normalizedRows, estimateStepsFromRows } from './levelUtils';

/** @param {number} roomId 房间号（1 起），同一号地图固定不变 */
export function getLevelDefinition(roomId) {
  return generateRoomDefinition(roomId);
}
