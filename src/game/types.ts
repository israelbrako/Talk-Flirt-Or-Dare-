export type CardCategory = "talk" | "flirt" | "dare" | "intense";
export type GameMode = CardCategory | "mix";
export type PlayMode = "inperson" | "online";

export interface GameCard {
  id: string;
  category: CardCategory;
  text: string;
}

export interface HistoryEntry {
  id: string;
  by: number | null; // player index, null when turns are off
  status: "done" | "passed";
}

export interface GameState {
  version: 1;
  playMode: PlayMode;
  mode: GameMode | null;
  remaining: string[]; // ordered deck for the current mode (top = index 0)
  current: { id: string; by: number | null; revealed: boolean } | null;
  history: HistoryEntry[];
  players: string[]; // 2–8 for in-person, always [string, string] for online
  autoTurns: boolean;
  turn: number;
  sound: boolean;
  reducedMotion: boolean;
  tutorialSeen: boolean;
  setupDone: boolean;
}
