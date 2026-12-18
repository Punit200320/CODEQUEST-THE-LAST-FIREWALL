/**
 * Guest mode progress persisted ONLY in localStorage. This is intentionally
 * separate from authenticated (server) progress: guest data is never uploaded or
 * overwritten without explicit user action. It lets players play immediately
 * even when the backend is unavailable.
 */

const GUEST_KEY = 'cq_guest_v1';

export interface GuestProgress {
  fragments: string[];
  endings: string[];
  bestScores: Record<string, number>;
  completedLevels: number[];
  updatedAt: number;
}

const EMPTY: GuestProgress = {
  fragments: [],
  endings: [],
  bestScores: {},
  completedLevels: [],
  updatedAt: 0,
};

function safeRead(): GuestProgress {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return { ...EMPTY, updatedAt: Date.now() };
    const parsed = JSON.parse(raw) as Partial<GuestProgress>;
    return {
      fragments: Array.isArray(parsed.fragments) ? parsed.fragments : [],
      endings: Array.isArray(parsed.endings) ? parsed.endings : [],
      bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return { ...EMPTY, updatedAt: Date.now() };
  }
}

function commit(p: GuestProgress): void {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify({ ...p, updatedAt: Date.now() }));
  } catch {
    /* storage full/blocked — ignore */
  }
}

export function loadGuestProgress(): GuestProgress {
  return safeRead();
}

export function clearGuestProgress(): void {
  try {
    localStorage.removeItem(GUEST_KEY);
  } catch {
    /* ignore */
  }
}

export function addGuestFragment(id: string): void {
  const p = safeRead();
  if (!p.fragments.includes(id)) {
    p.fragments.push(id);
    commit(p);
  }
}

export function addGuestEnding(code: string): void {
  const p = safeRead();
  if (!p.endings.includes(code)) {
    p.endings.push(code);
    commit(p);
  }
}

export function recordGuestScore(levelKey: string, score: number): boolean {
  const p = safeRead();
  const prev = p.bestScores[levelKey] ?? -1;
  if (score > prev) {
    p.bestScores[levelKey] = score;
    commit(p);
    return true;
  }
  return false;
}

export function markGuestComplete(levelIndex: number): void {
  const p = safeRead();
  if (!p.completedLevels.includes(levelIndex)) {
    p.completedLevels.push(levelIndex);
    commit(p);
  }
}

/** True when there is any guest progress that could be offered for upload. */
export function hasGuestProgress(): boolean {
  const p = safeRead();
  return p.fragments.length > 0 || p.endings.length > 0 || p.completedLevels.length > 0;
}
