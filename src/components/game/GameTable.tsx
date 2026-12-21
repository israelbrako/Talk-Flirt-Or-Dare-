import { useState, useCallback } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Shuffle,
  ChevronLeft,
  History,
  Settings2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import type { GameState, GameMode, HistoryEntry, CardCategory } from "@/game/types";
import type { Action } from "@/game/engine";
import { CARD_MAP, CATEGORY_LABEL, countLeft, totalCards } from "@/game/engine";
import { sfx } from "@/game/sound";
import { CardBack, CardFace } from "./Card";
import { Modal } from "./Modal";

// ─── images ────────────────────────────────────────────────────────────────
import talkBackImg from "@/talk-back.jpg";
import flirtBackImg from "@/flirt-back.jpg";
import dareBackImg from "@/dare-back.jpg";
import intenseBackImg from "@/intense back.png";
import cardFrontImg from "@/card-front.jpg";

function backImg(mode: GameMode): string | null {
  if (mode === "flirt") return flirtBackImg;
  if (mode === "dare") return dareBackImg;
  if (mode === "intense") return intenseBackImg;
  if (mode === "talk") return talkBackImg;
  return null; // mix uses CardBack component
}

// ─── History panel ─────────────────────────────────────────────────────────
function HistoryPanel({
  history,
  players,
  autoTurns,
}: {
  history: HistoryEntry[];
  players: string[];
  autoTurns: boolean;
}) {
  if (history.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No cards played yet.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {[...history].reverse().map((h) => {
        const card = CARD_MAP.get(h.id);
        if (!card) return null;
        return (
          <li
            key={h.id}
            className="rounded-xl border border-border bg-foreground/5 p-4"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
                {CATEGORY_LABEL[card.category]}
              </span>
              <div className="flex items-center gap-1.5">
                {h.status === "done" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="text-[11px] text-muted-foreground">
                  {h.status === "done" ? "Done" : "Passed"}
                </span>
              </div>
            </div>
            <p className="text-sm leading-snug text-foreground/90">{card.text}</p>
            {autoTurns && h.by !== null && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                {players[h.by] ?? ""}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ─── Completion screen ─────────────────────────────────────────────────────
function CompletionScreen({
  state,
  onChooseMode,
  onNewGame,
}: {
  state: GameState;
  onChooseMode: () => void;
  onNewGame: () => void;
}) {
  const done = state.history.filter((h) => h.status === "done").length;
  const passed = state.history.filter((h) => h.status === "passed").length;
  const total = state.history.length;
  const grandTotal = state.playMode === "inperson" ? 200 : 150;
  const allUsed = countLeft("mix", state, state.playMode) === 0 &&
    (state.playMode === "online" || countLeft("intense", state, state.playMode) === 0);
  const byPlayer = state.players.map(
    (_, i) => state.history.filter((h) => h.by === i).length
  );

  return (
    <motion.div
      className="flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", damping: 20 }}
    >
      <motion.div
        className="text-6xl"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.15, type: "spring", damping: 12 }}
      >
        🎉
      </motion.div>
      <h1 className="mt-4 font-display text-4xl sm:text-5xl">
        {allUsed ? (
          <>
            ALL <span className="text-brand">{grandTotal}</span> CARDS PLAYED!
          </>
        ) : (
          <>
            DECK <span className="text-brand">COMPLETE!</span>
          </>
        )}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {allUsed
          ? "You've been through every single card. What a night."
          : "You've played every card in this mode."}
      </p>

      <div className="mt-8 grid w-full max-w-sm grid-cols-3 gap-3">
        {[
          { label: "Total", value: total },
          { label: "Done", value: done },
          { label: "Passed", value: passed },
        ].map((s) => (
          <div key={s.label} className="glass rounded-2xl py-4">
            <div className="font-display text-3xl text-brand">{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {state.autoTurns && (
        <div className="mt-4 grid w-full max-w-sm gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(state.players.length, 4)}, 1fr)` }}>
          {state.players.map((name, i) => (
            <div key={i} className="glass rounded-2xl py-4">
              <div className="font-display text-2xl text-brand">
                {byPlayer[i] ?? 0}
              </div>
              <div className="text-xs text-muted-foreground truncate px-2">
                {name}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 flex flex-col items-center gap-3">
        {!allUsed && (
          <button className="btn-hero" onClick={onChooseMode}>
            CHOOSE ANOTHER MODE
          </button>
        )}
        <button className="btn-ghost" onClick={onNewGame}>
          START A NEW GAME
        </button>
      </div>
    </motion.div>
  );
}

// ─── Stacked deck visual ───────────────────────────────────────────────────
function DeckStack({
  mode,
  count,
  total,
  onClick,
  disabled,
}: {
  mode: GameMode;
  count: number;
  total: number;
  onClick: () => void;
  disabled: boolean;
}) {
  const ratio = total > 0 ? count / total : 0;
  const layers = count === 0 ? 0 : Math.max(1, Math.round(ratio * 4));
  const img = mode === "mix" ? null : backImg(mode);

  return (
    <button
      onClick={onClick}
      disabled={disabled || count === 0}
      aria-label="Draw a card"
      className="group relative no-select"
      style={{ width: "min(55vw, 220px)" }}
    >
      {/* Shadow layers behind top card */}
      {Array.from({ length: layers }).map((_, i) => (
        <div
          key={i}
          className="absolute inset-0 overflow-hidden rounded-none"
          style={{
            transform: `translate(${(layers - i) * 3}px, ${(layers - i) * 3}px)`,
            zIndex: i,
          }}
        >
          {img ? (
            <img
              src={img}
              alt=""
              aria-hidden
              className="h-full w-full object-cover"
              style={{ aspectRatio: "5/7", display: "block" }}
            />
          ) : (
            <CardBack mode={mode} />
          )}
        </div>
      ))}

      {/* Top card */}
      <motion.div
        className="relative"
        style={{ zIndex: layers + 1 }}
        whileHover={disabled || count === 0 ? {} : { y: -10, scale: 1.03 }}
        whileTap={disabled || count === 0 ? {} : { scale: 0.97 }}
        transition={{ type: "spring", damping: 18 }}
      >
        {img ? (
          <img
            src={img}
            alt={`${mode} card back`}
            className="w-full rounded-none object-cover shadow-card"
            style={{ aspectRatio: "5/7", display: "block" }}
          />
        ) : (
          <CardBack mode={mode} />
        )}
        {count === 0 && (
          <div className="absolute inset-0 flex items-center justify-center rounded-none bg-ink/70">
            <span className="font-display text-sm text-muted-foreground">
              EMPTY
            </span>
          </div>
        )}
      </motion.div>

      {!disabled && count > 0 && (
        <p className="mt-2 text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Tap to draw
        </p>
      )}
    </button>
  );
}

// ─── Flippable drawn card ───────────────────────────────────────────────────
function DrawnCard({
  cardId,
  revealed,
  mode,
  onReveal,
  reduced,
}: {
  cardId: string;
  revealed: boolean;
  mode: GameMode;
  onReveal: () => void;
  reduced: boolean;
}) {
  const card = CARD_MAP.get(cardId);
  if (!card) return null;

  const flipDuration = reduced ? 0 : 0.45;
  const img = mode === "mix" ? null : backImg(mode);

  return (
    <motion.div
      role="button"
      tabIndex={revealed ? -1 : 0}
      onClick={!revealed ? onReveal : undefined}
      onKeyDown={
        !revealed ? (e) => e.key === "Enter" && onReveal() : undefined
      }
      aria-label={revealed ? undefined : "Tap to reveal card"}
      className="relative no-select"
      style={{
        width: "min(65vw, 260px)",
        cursor: revealed ? "default" : "pointer",
        perspective: 1200,
      }}
      initial={{ y: -50, opacity: 0, scale: 0.88 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      transition={{ type: "spring", damping: 20, stiffness: 280 }}
    >
      {/* flip wrapper */}
      <motion.div
        className="preserve-3d relative w-full"
        animate={{ rotateY: revealed ? 180 : 0 }}
        transition={{ duration: flipDuration, ease: [0.4, 0, 0.2, 1] }}
      >
        {/* ── Back face ── */}
        <div
          className="backface-hidden w-full"
          style={{ aspectRatio: "5/7", position: "relative" }}
        >
          {img ? (
            <img
              src={img}
              alt="Card back"
              className="w-full rounded-none object-cover shadow-card"
              style={{ aspectRatio: "5/7", display: "block" }}
            />
          ) : (
            <CardBack mode={mode} />
          )}
          {!revealed && (
            <div className="absolute inset-0 flex items-end justify-center rounded-none pb-6">
              <span className="font-display text-xs tracking-[0.25em] text-foreground/50">
                TAP TO REVEAL
              </span>
            </div>
          )}
        </div>

        {/* ── Front face ── */}
        <div
          className="backface-hidden absolute inset-0"
          style={{ transform: "rotateY(180deg)", aspectRatio: "5/7" }}
        >
          {img ? (
            <div
              className="relative w-full overflow-hidden rounded-none shadow-card"
              style={{ aspectRatio: "5/7" }}
            >
              <img
                src={cardFrontImg}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full object-cover"
              />
              {/* text overlay */}
              <div className="absolute inset-0 flex flex-col p-[9%]">
                <div className="flex flex-1 flex-col rounded-none border border-ink/30 p-[8%]">
                  <p
                    className="flex-1 overflow-hidden text-balance font-semibold leading-snug text-ink"
                    style={{
                      fontSize:
                        card.text.length > 90
                          ? "clamp(11px, 3vw, 14px)"
                          : card.text.length > 60
                            ? "clamp(13px, 3.5vw, 16px)"
                            : "clamp(14px, 4vw, 18px)",
                    }}
                  >
                    {card.text}
                  </p>
                  <div className="mt-2 font-display text-[15px] tracking-wide text-brand">
                    {CATEGORY_LABEL[card.category]}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <CardFace category={card.category} text={card.text} />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Main game table ────────────────────────────────────────────────────────
export function GameTable({
  state,
  dispatch,
  onSwitchMode,
  onSettings,
  reduced,
}: {
  state: GameState;
  dispatch: (a: Action) => void;
  onSwitchMode: () => void;
  onSettings: () => void;
  reduced: boolean;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [animating, setAnimating] = useState(false);

  const mode = state.mode!;
  const remaining = state.remaining.length;
  const totalForMode = totalCards(mode, state.playMode);
  const currentPlayer = state.autoTurns ? (state.players[state.turn] ?? null) : null;

  const handleDraw = useCallback(() => {
    if (state.current || animating || remaining === 0) return;
    sfx.draw();
    setAnimating(true);
    dispatch({ type: "DRAW" });
    setTimeout(() => setAnimating(false), 500);
  }, [state.current, animating, remaining, dispatch]);

  const handleReveal = useCallback(() => {
    sfx.flip();
    dispatch({ type: "REVEAL" });
  }, [dispatch]);

  const handleResolve = useCallback(
    (status: "done" | "passed") => {
      sfx.discard();
      if (status === "done") sfx.done();
      dispatch({ type: "RESOLVE", status });
    },
    [dispatch]
  );

  const handleShuffle = useCallback(() => {
    if (state.current) return;
    sfx.shuffle();
    dispatch({ type: "SHUFFLE" });
  }, [state.current, dispatch]);

  const isComplete = !state.current && remaining === 0;

  if (isComplete) {
    return (
      <>
        <CompletionScreen
          state={state}
          onChooseMode={onSwitchMode}
          onNewGame={() => setConfirmReset(true)}
        />
        <Modal
          open={confirmReset}
          onClose={() => setConfirmReset(false)}
          title="Start a new game?"
        >
          <p className="text-sm text-muted-foreground">
            This clears all card history. You'll start fresh from scratch.
          </p>
          <div className="mt-5 flex gap-3">
            <button
              className="btn-hero flex-1"
              onClick={() => {
                dispatch({ type: "RESET" });
                setConfirmReset(false);
                onSwitchMode();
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

  return (
    <div className="relative flex min-h-dvh flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 pt-4 pb-2">
        <button
          className="icon-btn"
          onClick={onSwitchMode}
          aria-label="Switch mode"
          disabled={!!state.current}
          title={state.current ? "Resolve the current card first" : "Switch mode"}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="font-display text-lg tracking-widest text-brand">
          {mode === "mix" ? "MIX IT UP" : CATEGORY_LABEL[mode as CardCategory]}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            className="icon-btn"
            onClick={() => setHistoryOpen(true)}
            aria-label="Card history"
          >
            <History className="h-4 w-4" />
          </button>
          <button
            className="icon-btn"
            onClick={onSettings}
            aria-label="Settings"
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Current player indicator */}
      <AnimatePresence mode="wait">
        {currentPlayer && (
          <motion.div
            key={currentPlayer + state.turn}
            className="pb-1 text-center text-xs font-semibold tracking-[0.3em] text-muted-foreground"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
          >
            {currentPlayer.toUpperCase()}&apos;S TURN
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main play area */}
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-24">
        {/* Card zone */}
        <div className="flex min-h-[320px] w-full items-center justify-center">
          <AnimatePresence mode="wait">
            {state.current ? (
              <DrawnCard
                key={state.current.id}
                cardId={state.current.id}
                revealed={state.current.revealed}
                mode={mode}
                onReveal={handleReveal}
                reduced={reduced}
              />
            ) : (
              <motion.div
                key="deck"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.88, y: -30 }}
                transition={{ type: "spring", damping: 22 }}
              >
                <DeckStack
                  mode={mode}
                  count={remaining}
                  total={totalForMode}
                  onClick={handleDraw}
                  disabled={animating}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Counters */}
        <div className="flex items-center gap-8 text-sm">
          <div className="text-center">
            <div className="font-display text-2xl text-brand">{remaining}</div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
              Remaining
            </div>
          </div>
          <div className="h-8 w-px bg-border" />
          <div className="text-center">
            <div className="font-display text-2xl">{state.history.length}</div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
              Played
            </div>
          </div>
        </div>
      </main>

      {/* Bottom controls */}
      <div className="fixed inset-x-0 bottom-0 flex flex-col items-center gap-3 px-6 pb-8 pt-4">
        <AnimatePresence mode="wait">
          {!state.current && (
            <motion.div
              key="draw-controls"
              className="flex w-full max-w-sm flex-col items-center gap-3"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ type: "spring", damping: 24 }}
            >
              <button
                className="btn-hero w-full"
                onClick={handleDraw}
                disabled={remaining === 0 || animating}
              >
                DRAW CARD
              </button>
              <button
                className="btn-ghost flex items-center gap-2"
                onClick={handleShuffle}
                disabled={remaining <= 1}
                aria-label="Shuffle remaining deck"
              >
                <Shuffle className="h-4 w-4" />
                SHUFFLE
              </button>
            </motion.div>
          )}

          {state.current && !state.current.revealed && (
            <motion.p
              key="reveal-hint"
              className="text-center text-xs text-muted-foreground"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              Tap the card above to reveal
            </motion.p>
          )}

          {state.current?.revealed && (
            <motion.div
              key="resolve-controls"
              className="flex w-full max-w-sm gap-3"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", damping: 22 }}
            >
              <button
                className="btn-hero flex-1"
                onClick={() => handleResolve("done")}
              >
                ✓&nbsp;DONE
              </button>
              <button
                className="btn-ghost flex-1"
                onClick={() => handleResolve("passed")}
              >
                PASS
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Discard pile indicator (bottom-left) */}
      {state.history.length > 0 && (
        <button
          className="absolute bottom-28 left-4 flex flex-col items-center gap-1"
          onClick={() => setHistoryOpen(true)}
          aria-label={`View ${state.history.length} played cards`}
        >
          <div className="relative h-12 w-9">
            {[...Array(Math.min(3, state.history.length))].map((_, i) => {
              const h = state.history[state.history.length - 1 - i];
              const c = CARD_MAP.get(h?.id ?? "");
              return (
                <div
                  key={i}
                  className={`absolute inset-0 rounded-md border border-foreground/10 ${
                    c?.category === "flirt" ? "bg-brand" : "bg-charcoal"
                  }`}
                  style={{
                    transform: `rotate(${(i - 1) * 9}deg) translate(${i * 2}px, ${-i * 2}px)`,
                    zIndex: 3 - i,
                  }}
                />
              );
            })}
          </div>
          <span className="text-[10px] text-muted-foreground">
            {state.history.length}
          </span>
        </button>
      )}

      {/* History modal */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Played Cards"
      >
        <HistoryPanel
          history={state.history}
          players={state.players}
          autoTurns={state.autoTurns}
        />
      </Modal>

      {/* Reset confirm modal */}
      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Start a new game?"
      >
        <p className="text-sm text-muted-foreground">
          This clears all card history. You'll start fresh from scratch.
        </p>
        <div className="mt-5 flex gap-3">
          <button
            className="btn-hero flex-1"
            onClick={() => {
              dispatch({ type: "RESET" });
              setConfirmReset(false);
              onSwitchMode();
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
    </div>
  );
}
