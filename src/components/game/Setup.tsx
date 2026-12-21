import { ArrowLeft, Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { GameState } from "@/game/types";
import { Toggle } from "./Modal";

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 15;

function defaultPlayers(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
}

export function Setup({
  state,
  onBack,
  onPlay,
}: {
  state: GameState;
  onBack: () => void;
  onPlay: (players: string[], auto: boolean) => void;
}) {
  const isOnline = state.playMode === "online";

  // For online: always 2 players. For in-person: 2–8.
  const [count, setCount] = useState(() =>
    isOnline ? 2 : Math.min(Math.max(state.players.length, MIN_PLAYERS), MAX_PLAYERS)
  );
  const [names, setNames] = useState<string[]>(() => {
    const base = state.players.slice(0, isOnline ? 2 : MAX_PLAYERS);
    const defaults = defaultPlayers(MAX_PLAYERS);
    const full = [...base, ...defaults].slice(0, isOnline ? 2 : MAX_PLAYERS);
    return full.map((n, i) => n || `Player ${i + 1}`);
  });
  const [auto, setAuto] = useState(state.autoTurns);

  const setName = (i: number, v: string) => {
    setNames((prev) => prev.map((n, idx) => (idx === i ? v : n)));
  };

  const adjustCount = (delta: number) => {
    setCount((c) => {
      const next = Math.min(Math.max(c + delta, MIN_PLAYERS), MAX_PLAYERS);
      // Ensure names array is long enough
      setNames((prev) => {
        if (prev.length < next) {
          return [...prev, ...defaultPlayers(next).slice(prev.length)];
        }
        return prev;
      });
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const activePlayers = names
      .slice(0, isOnline ? 2 : count)
      .map((n, i) => n.trim() || `Player ${i + 1}`);
    onPlay(activePlayers, auto);
  };

  const activePlayers = isOnline ? 2 : count;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <button className="icon-btn" onClick={onBack} aria-label="Back">
        <ArrowLeft className="h-5 w-5" />
      </button>

      <form className="mt-10 flex flex-1 flex-col" onSubmit={handleSubmit}>
        <h1 className="text-center font-display text-5xl">
          WHO'S <span className="text-brand">PLAYING?</span>
        </h1>

        {/* Player count selector — in-person only */}
        {!isOnline && (
          <div className="mt-8 glass rounded-2xl px-5 py-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Number of Players
            </p>
            <div className="flex items-center justify-between">
              <button
                type="button"
                className="icon-btn"
                onClick={() => adjustCount(-1)}
                disabled={count <= MIN_PLAYERS}
                aria-label="Remove player"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-display text-4xl text-brand">{count}</span>
              <button
                type="button"
                className="icon-btn"
                onClick={() => adjustCount(1)}
                disabled={count >= MAX_PLAYERS}
                aria-label="Add player"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Player name inputs */}
        <div className="mt-6 space-y-4">
          {Array.from({ length: activePlayers }, (_, i) => (
            <label key={i} className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Player {i + 1}
              </span>
              <input
                value={names[i] ?? ""}
                maxLength={20}
                onChange={(e) => setName(i, e.target.value)}
                placeholder={`Player ${i + 1}`}
                className="w-full rounded-2xl border border-input bg-foreground/5 px-5 py-4 text-lg outline-none focus:border-brand"
              />
            </label>
          ))}

          {!isOnline && (
            <div className="glass rounded-2xl px-5">
              <Toggle
                label="Alternate turns automatically"
                checked={auto}
                onChange={setAuto}
              />
            </div>
          )}
        </div>

        <button type="submit" className="btn-hero mt-10">
          LET'S PLAY
        </button>
      </form>
    </div>
  );
}
