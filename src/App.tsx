import { AnimatePresence, motion } from "motion/react";
import { useReducer, useState, type ReactNode } from "react";
import { useGame } from "@/game/useGame";
import type { GameMode } from "@/game/types";
import { Landing } from "@/components/game/Landing";
import { Setup } from "@/components/game/Setup";
import { ModeSelect } from "@/components/game/ModeSelect";
import { GameTable } from "@/components/game/GameTable";
import { SettingsModal } from "@/components/game/SettingsModal";
import { Tutorial } from "@/components/game/Tutorial";
import { OnlineRoom } from "@/components/game/OnlineRoom";

// ── Screen state ──────────────────────────────────────────────────────────────
type Screen = "landing" | "setup" | "mode-select" | "game" | "online";

type ScreenAction =
  | { type: "OPEN_BOX" }
  | { type: "RESUME" }
  | { type: "PLAY_ONLINE" }
  | { type: "BACK_TO_LANDING" }
  | { type: "SETUP_DONE" }
  | { type: "MODE_PICKED" }
  | { type: "SWITCH_MODE" }
  | { type: "NEW_GAME" };

function screenReducer(screen: Screen, action: ScreenAction): Screen {
  switch (action.type) {
    case "OPEN_BOX":        return "setup";
    case "RESUME":          return "game";
    case "PLAY_ONLINE":     return "online";
    case "BACK_TO_LANDING": return "landing";
    case "SETUP_DONE":      return "mode-select";
    case "MODE_PICKED":     return "game";
    case "SWITCH_MODE":     return "mode-select";
    case "NEW_GAME":        return "mode-select";
    default:                return screen;
  }
}

// ── Root App ──────────────────────────────────────────────────────────────────
export function App() {
  const { state, dispatch, ready } = useGame();
  const [screen, screenDispatch] = useReducer(screenReducer, "landing");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reduced = state.reducedMotion || prefersReduced;

  const canResume =
    state.setupDone &&
    (!!state.mode || state.history.length > 0) &&
    state.playMode === "inperson";

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="relative">
      <AnimatePresence mode="wait">
        {screen === "landing" && (
          <Fade key="landing">
            <Landing
              onOpen={() => screenDispatch({ type: "OPEN_BOX" })}
              onResume={() => screenDispatch({ type: "RESUME" })}
              onPlayOnline={() => screenDispatch({ type: "PLAY_ONLINE" })}
              canResume={canResume}
              reduced={reduced}
            />
          </Fade>
        )}

        {screen === "online" && (
          <Fade key="online">
            <OnlineRoom onBack={() => screenDispatch({ type: "BACK_TO_LANDING" })} />
          </Fade>
        )}

        {screen === "setup" && (
          <Fade key="setup">
            <Setup
              state={{ ...state, playMode: "inperson" }}
              onBack={() => screenDispatch({ type: "BACK_TO_LANDING" })}
              onPlay={(players, auto) => {
                dispatch({
                  type: "PATCH",
                  patch: { players, autoTurns: auto, setupDone: true, playMode: "inperson" },
                });
                screenDispatch({ type: "SETUP_DONE" });
              }}
            />
          </Fade>
        )}

        {screen === "mode-select" && (
          <Fade key="mode-select">
            <ModeSelect
              state={state}
              onPick={(mode: GameMode) => {
                dispatch({ type: "START_MODE", mode });
                screenDispatch({ type: "MODE_PICKED" });
              }}
              onBack={() => screenDispatch({ type: "BACK_TO_LANDING" })}
            />
          </Fade>
        )}

        {screen === "game" && state.mode && (
          <Fade key="game">
            <GameTable
              state={state}
              dispatch={dispatch}
              onSwitchMode={() => screenDispatch({ type: "SWITCH_MODE" })}
              onSettings={() => setSettingsOpen(true)}
              reduced={reduced}
            />
          </Fade>
        )}
      </AnimatePresence>

      {/* Tutorial overlay — shown once on first play */}
      <AnimatePresence>
        {screen === "game" && !state.tutorialSeen && (
          <Tutorial
            onDismiss={() =>
              dispatch({ type: "PATCH", patch: { tutorialSeen: true } })
            }
          />
        )}
      </AnimatePresence>

      {/* Settings modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        dispatch={dispatch}
        onSwitchMode={() => {
          dispatch({ type: "LEAVE_MODE" });
          setSettingsOpen(false);
          screenDispatch({ type: "SWITCH_MODE" });
        }}
        onNewGame={() => {
          dispatch({ type: "RESET" });
          setSettingsOpen(false);
          screenDispatch({ type: "NEW_GAME" });
        }}
      />
    </div>
  );
}

function Fade({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}
