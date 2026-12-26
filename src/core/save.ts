import { GameState } from './types';

const SAVE_KEY = 'dungeon_memories_save_v22';

export function saveGame(state: GameState): void {
  try {
    if (!state.alive) {
      clearSave();
      return;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors cleanly
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || parsed.version !== 22 || !parsed.alive || !parsed.hero?.equipment || !parsed.floor || !parsed.potionTable || !parsed.potionShapes || !parsed.activePotionColors) {
      clearSave();
      return null;
    }
    return parsed;
  } catch {
    clearSave();
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}
