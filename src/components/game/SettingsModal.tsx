import { useState } from "react";
import { RotateCcw, LogOut } from "lucide-react";
import { Modal, Toggle } from "./Modal";
import type { GameState } from "@/game/types";
import type { Action } from "@/game/engine";

export function SettingsModal({
  open,
  onClose,
  state,
  dispatch,
  onSwitchMode,
  onNewGame,
}: {
  open: boolean;
  onClose: () => void;
  state: GameState;
  dispatch: (a: Action) => void;
  onSwitchMode: () => void;
  onNewGame: () => void;
}) {
  const [names, setNames] = useState<string[]>(state.players.map((p) => p));
  const [confirmReset, setConfirmReset] = useState(false);

  const setName = (i: number, v: string) =>
    setNames((prev) => prev.map((n, idx) => (idx === i ? v : n)));

  const saveNames = () => {
    dispatch({
      type: "PATCH",
      patch: {
        players: names.map((n, i) => n.trim() || `Player ${i + 1}`),
      },
    });
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title="Settings">
        <div className="space-y-1 divide-y divide-border">
          {/* Reduced motion */}
          <Toggle
            label="Reduced animations"
            checked={state.reducedMotion}
            onChange={(v) =>
              dispatch({ type: "PATCH", patch: { reducedMotion: v } })
            }
          />

          {/* Auto turns */}
          <Toggle
            label="Alternate turns automatically"
            checked={state.autoTurns}
            onChange={(v) =>
              dispatch({ type: "PATCH", patch: { autoTurns: v } })
            }
          />
        </div>

        {/* Player names */}
        <div className="mt-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Player Names
          </p>
          {state.players.map((_, i) => (
            <label key={i} className="block">
              <span className="mb-1 block text-[11px] text-muted-foreground">
                Player {i + 1}
              </span>
              <input
                value={names[i] ?? ""}
                maxLength={20}
                onChange={(e) => setName(i, e.target.value)}
                onBlur={saveNames}
                placeholder={`Player ${i + 1}`}
                className="w-full rounded-xl border border-input bg-foreground/5 px-4 py-3 text-sm outline-none focus:border-brand"
              />
            </label>
          ))}
        </div>

        {/* Action buttons */}
        <div className="mt-6 space-y-2">
          <button
            className="btn-ghost flex w-full items-center justify-center gap-2 text-sm"
            onClick={() => {
              onClose();
              onSwitchMode();
            }}
            disabled={!!state.current}
            title={
              state.current ? "Resolve the current card first" : undefined
            }
          >
            <LogOut className="h-4 w-4" />
            Switch Mode
          </button>

          <button
            className="btn-ghost flex w-full items-center justify-center gap-2 text-sm text-destructive"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw className="h-4 w-4" />
            Start New Game
          </button>
        </div>
      </Modal>

      {/* Nested confirm dialog */}
      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Start a new game?"
      >
        <p className="text-sm text-muted-foreground">
          This will clear your entire card history. There&apos;s no undo.
        </p>
        <div className="mt-5 flex gap-3">
          <button
            className="btn-hero flex-1"
            onClick={() => {
              setConfirmReset(false);
              onClose();
              onNewGame();
            }}
          >
            YES, RESET
          </button>
          <button
            className="btn-ghost flex-1"
            onClick={() => setConfirmReset(false)}
          >
            CANCEL
          </button>
        </div>
      </Modal>
    </>
  );
}
