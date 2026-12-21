import { CARDS } from "@/data/cards";
import type { CardCategory, GameMode, GameState, HistoryEntry, PlayMode } from "./types";

export const CARD_MAP = new Map(CARDS.map((c) => [c.id, c]));
export const STORAGE_KEY = "tfd-session-v1";

export function shuffle<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i] as T; a[i] = a[j] as T; a[j] = t;
  }
  return a;
}

export function usedIds(s: Pick<GameState, "history" | "current">): Set<string> {
  const set = new Set(s.history.map((h) => h.id));
  if (s.current) set.add(s.current.id);
  return set;
}

/** For online mode we exclude intense cards. */
export function eligibleIds(mode: GameMode, used: Set<string>, playMode: PlayMode = "inperson"): string[] {
  return CARDS.filter((c) => {
    if (playMode === "online" && c.category === "intense") return false;
    if (mode === "mix") return c.category !== "intense"; // mix never includes intense
    return c.category === mode;
  }).filter((c) => !used.has(c.id)).map((c) => c.id);
}

export function countLeft(mode: GameMode, s: Pick<GameState, "history" | "current">, playMode: PlayMode = "inperson") {
  return eligibleIds(mode, usedIds(s), playMode).length;
}

export const initialState: GameState = {
  version: 1,
  playMode: "inperson",
  mode: null,
  remaining: [],
  current: null,
  history: [],
  players: ["Player 1", "Player 2"],
  autoTurns: true,
  turn: 0,
  sound: true,
  reducedMotion: false,
  tutorialSeen: false,
  setupDone: false,
};

export type Action =
  | { type: "START_MODE"; mode: GameMode }
  | { type: "SHUFFLE" }
  | { type: "DRAW" }
  | { type: "REVEAL" }
  | { type: "RESOLVE"; status: HistoryEntry["status"] }
  | { type: "LEAVE_MODE" }
  | { type: "RESET" }
  | { type: "HYDRATE"; state: GameState }
  | { type: "PATCH"; patch: Partial<Pick<GameState, "players" | "autoTurns" | "sound" | "reducedMotion" | "tutorialSeen" | "setupDone" | "playMode">> };

export function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case "START_MODE": {
      if (s.current) return s;
      if (s.mode === a.mode && s.remaining.length) return s;
      return { ...s, mode: a.mode, remaining: shuffle(eligibleIds(a.mode, usedIds(s), s.playMode)) };
    }
    case "SHUFFLE":
      return { ...s, remaining: shuffle(s.remaining) };
    case "DRAW": {
      if (s.current || !s.remaining.length) return s;
      const [id, ...rest] = s.remaining as [string, ...string[]];
      return { ...s, remaining: rest, current: { id, by: s.autoTurns ? s.turn : null, revealed: false } };
    }
    case "REVEAL":
      return s.current ? { ...s, current: { ...s.current, revealed: true } } : s;
    case "RESOLVE": {
      if (!s.current) return s;
      const nextTurn = s.autoTurns
        ? ((s.turn + 1) % s.players.length)
        : s.turn;
      return {
        ...s,
        history: [...s.history, { id: s.current.id, by: s.current.by, status: a.status }],
        current: null,
        turn: nextTurn,
      };
    }
    case "LEAVE_MODE":
      return s.current ? s : { ...s, mode: null, remaining: [] };
    case "RESET":
      return { ...s, mode: null, remaining: [], current: null, history: [], turn: 0 };
    case "HYDRATE":
      return a.state;
    case "PATCH":
      return { ...s, ...a.patch };
  }
}

/** Load & repair saved state without discarding valid progress. */
export function loadState(raw: string | null): GameState {
  if (!raw) return initialState;
  try {
    const p = JSON.parse(raw) as Partial<GameState>;
    const seen = new Set<string>();
    const history: HistoryEntry[] = (Array.isArray(p.history) ? p.history : []).filter((h) => {
      if (!h || !CARD_MAP.has(h.id) || seen.has(h.id)) return false;
      seen.add(h.id);
      return true;
    });
    let current = p.current && CARD_MAP.has(p.current.id) && !seen.has(p.current.id) ? p.current : null;
    if (current) seen.add(current.id);
    const validModes = ["talk", "flirt", "dare", "intense", "mix"] as const;
    const mode = validModes.includes(p.mode as GameMode) ? (p.mode as GameMode) : null;
    const playMode: PlayMode = p.playMode === "online" ? "online" : "inperson";
    let remaining = (Array.isArray(p.remaining) ? p.remaining : []).filter((id) => {
      const c = CARD_MAP.get(id);
      if (!c || seen.has(id) || (mode && mode !== "mix" && c.category !== mode)) return false;
      seen.add(id);
      return true;
    });
    if (!mode) { remaining = []; current = current ?? null; }
    const rawPlayers = Array.isArray(p.players) ? p.players.map(String) : initialState.players;
    const players = rawPlayers.length >= 2 ? rawPlayers : initialState.players;
    return {
      ...initialState,
      ...p,
      version: 1,
      playMode,
      mode,
      history,
      current,
      remaining,
      players,
      turn: typeof p.turn === "number" && p.turn >= 0 ? p.turn % Math.max(players.length, 2) : 0,
    } as GameState;
  } catch {
    return initialState;
  }
}

export const CATEGORY_LABEL: Record<CardCategory, string> = {
  talk: "TALK",
  flirt: "FLIRT",
  dare: "DARE",
  intense: "INTENSE",
};

/** Total cards available for a given mode/playMode combo */
export function totalCards(mode: GameMode, playMode: PlayMode = "inperson"): number {
  if (mode === "intense") return playMode === "inperson" ? 50 : 0;
  if (mode === "mix") return playMode === "inperson" ? 200 : 150;
  return 50; // talk/flirt/dare same in both modes
}
