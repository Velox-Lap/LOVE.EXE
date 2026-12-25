import type { WorldProgress } from '../types';

export type WorldCoordinate = { x: number; y: number };

export function setWorldCheckpoint(current: WorldProgress): WorldProgress {
  return { ...current, checkpoint: { x: current.x, y: current.y } };
}

export function returnToWorldCheckpoint(current: WorldProgress, safeSpawn: WorldCoordinate): WorldProgress {
  const target = current.checkpoint ?? safeSpawn;
  return { ...current, x: target.x, y: target.y };
}
