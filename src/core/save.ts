import { EnemyKind, GameState, TipId, TrialTipId } from './types';

const SAVE_KEY = 'dungeon_memories_save_v23';
const RECORDS_KEY = 'dungeon_memories_records_v1';
const TIPS_KEY = 'dungeon_memories_tips_v1';

export interface PlayerRecords {
  deepestFloor: number;
  bestHitDmg: number;
  victories: number;
}

export function loadRecords(): PlayerRecords {
  try {
    if (typeof localStorage === 'undefined') return { deepestFloor: 1, bestHitDmg: 0, victories: 0 };
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return { deepestFloor: 1, bestHitDmg: 0, victories: 0 };
    const p = JSON.parse(raw) as Partial<PlayerRecords>;
    return {
      deepestFloor: Math.max(1, Number(p.deepestFloor ?? 1)),
      bestHitDmg: Math.max(0, Number(p.bestHitDmg ?? 0)),
      victories: Math.max(0, Number(p.victories ?? 0)),
    };
  } catch {
    return { deepestFloor: 1, bestHitDmg: 0, victories: 0 };
  }
}

export function updateRecords(patch: { depth?: number; hitDmg?: number; victory?: boolean }): PlayerRecords {
  const cur = loadRecords();
  let changed = false;
  if (patch.depth !== undefined && patch.depth > cur.deepestFloor) {
    cur.deepestFloor = patch.depth;
    changed = true;
  }
  if (patch.hitDmg !== undefined && patch.hitDmg > cur.bestHitDmg) {
    cur.bestHitDmg = patch.hitDmg;
    changed = true;
  }
  if (patch.victory) {
    cur.victories++;
    changed = true;
  }
  if (changed) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(RECORDS_KEY, JSON.stringify(cur));
    } catch { /* ignore */ }
  }
  return cur;
}

/** Öğretici kartlar. ask: açık, yeni oyunda yine sorulur · on: ayardan açıldı · off: kapalı, bir daha sorulmaz */
export type TutorialMode = 'ask' | 'on' | 'off';
const TUTORIAL_KEY = 'dungeon_memories_tutorial_v1';

export function tutorialMode(): TutorialMode {
  try {
    const raw = localStorage.getItem(TUTORIAL_KEY);
    return raw === 'on' || raw === 'off' ? raw : 'ask';
  } catch {
    return 'ask';
  }
}

/** Açılınca kartlar baştan gösterilir; yoksa hepsini görmüş oyuncu için hiçbir şey değişmezdi. */
export function setTutorial(mode: TutorialMode): void {
  try {
    localStorage.setItem(TUTORIAL_KEY, mode);
    if (mode !== 'off') localStorage.removeItem(TIPS_KEY);
  } catch { /* ignore */ }
}

/** Kart bir daha gösterilmeyecek mi: görülmüş ya da öğretici kapalı */
export function hasSeenTip(tip: TipId | TrialTipId | `kind_${EnemyKind}`): boolean {
  return tutorialMode() === 'off' || isTipMarked(tip);
}

export function isTipMarked(tip: TipId | TrialTipId | `kind_${EnemyKind}`): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(TIPS_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw) as string[];
    return Array.isArray(list) && list.includes(tip);
  } catch {
    return false;
  }
}

export function markTipSeen(tip: TipId | TrialTipId | `kind_${EnemyKind}`): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(TIPS_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(tip)) {
      list.push(tip);
      localStorage.setItem(TIPS_KEY, JSON.stringify(list));
    }
  } catch { /* ignore */ }
}

export function hasSavedGame(): boolean {
  return loadGame() !== null;
}

export function saveGame(state: GameState): void {
  try {
    if (!state.alive || state.victory) {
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
    if (!parsed || parsed.version !== 23 || !parsed.alive || parsed.victory || !parsed.hero?.equipment || !parsed.floor || !parsed.potionTable || !parsed.potionShapes || !parsed.activePotionColors) {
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
