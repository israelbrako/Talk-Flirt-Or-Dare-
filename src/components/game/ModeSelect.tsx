import { motion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import type { GameMode, GameState } from "@/game/types";
import { countLeft } from "@/game/engine";
import { Emblem } from "./Icons";

const ALL_MODES: { mode: GameMode; title: string; sub: string; onlineOnly?: boolean; inPersonOnly?: boolean }[] = [
  { mode: "talk", title: "TALK", sub: "Get to know each other." },
  { mode: "flirt", title: "FLIRT", sub: "Feel the chemistry." },
  { mode: "dare", title: "DARE", sub: "Take the challenge." },
  { mode: "mix", title: "MIX IT UP", sub: "Anything could happen." },
  { mode: "intense", title: "INTENSE", sub: "No turning back.", inPersonOnly: true },
];

export function ModeSelect({
  state,
  onPick,
  onBack,
}: {
  state: GameState;
  onPick: (m: GameMode) => void;
  onBack: () => void;
}) {
  const isOnline = state.playMode === "online";
  const modes = ALL_MODES.filter((m) => !(m.inPersonOnly && isOnline));

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-6">
      <button className="icon-btn" onClick={onBack} aria-label="Back">
        <ArrowLeft className="h-5 w-5" />
      </button>

      <div className="mt-6 text-center">
        <h1 className="font-display text-5xl sm:text-6xl">
          PICK YOUR <span className="text-brand">GAME</span>
        </h1>
        <p className="mt-2 text-muted-foreground">
          Used cards stay used across every mode.
        </p>
      </div>

      <div
        className={`mt-10 grid gap-4 sm:gap-6 ${
          modes.length === 5
            ? "grid-cols-2 lg:grid-cols-5"
            : "grid-cols-2 lg:grid-cols-4"
        }`}
      >
        {modes.map((m, i) => {
          const left = countLeft(m.mode, state, state.playMode);
          const active = state.mode === m.mode;
          const isIntense = m.mode === "intense";

          return (
            <motion.button
              key={m.mode}
              disabled={left === 0}
              onClick={() => onPick(m.mode)}
              initial={{ opacity: 0, y: 30, rotate: (i - 1.5) * 3 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ delay: i * 0.08, type: "spring", damping: 18 }}
              whileHover={{ y: -8, rotate: i % 2 ? 1.5 : -1.5 }}
              whileTap={{ scale: 0.97 }}
              className={`playing-card grain text-left disabled:opacity-40 ${
                isIntense
                  ? "card-back-intense"
                  : m.mode === "flirt"
                    ? "card-back-flirt"
                    : m.mode === "mix"
                      ? "card-back-mix"
                      : "card-back"
              } ${active ? "shadow-glow" : ""}`}
            >
              <div className="flex h-full flex-col items-center justify-center gap-[6%] p-[8%] text-center">
                {m.mode === "mix" ? (
                  <div className="flex w-full justify-center gap-[4%]">
                    {(["talk", "flirt", "dare"] as const).map((c) => (
                      <Emblem key={c} category={c} className="w-[28%]" />
                    ))}
                  </div>
                ) : (
                  <Emblem category={m.mode === "intense" ? "dare" : m.mode} className="w-[50%]" />
                )}
                <div
                  className={`font-display leading-none ${
                    isIntense
                      ? "text-brand"
                      : m.mode === "flirt"
                        ? "text-primary-foreground"
                        : "text-brand"
                  }`}
                  style={{
                    fontSize: m.mode === "mix" ? "15cqw" : m.mode === "intense" ? "17cqw" : "20cqw",
                  }}
                >
                  {m.title}
                </div>
                <div
                  className={`font-medium ${
                    isIntense
                      ? "text-foreground/80"
                      : m.mode === "flirt"
                        ? "text-primary-foreground/90"
                        : "text-foreground/80"
                  }`}
                  style={{ fontSize: "6.5cqw" }}
                >
                  {m.sub}
                </div>
                <div
                  className={`rounded-full px-[6%] py-[2%] font-semibold ${
                    isIntense
                      ? "bg-foreground/10 text-foreground/80"
                      : m.mode === "flirt"
                        ? "bg-ink/25 text-primary-foreground"
                        : "bg-foreground/10 text-foreground/80"
                  }`}
                  style={{ fontSize: "5.5cqw" }}
                >
                  {left === 0 ? "All played" : `${left} cards left`}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
