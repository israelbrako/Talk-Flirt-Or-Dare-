import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X, ChevronRight } from "lucide-react";
import { BubbleIcon, HeartIcon, ChiliIcon } from "./Icons";

const STEPS = [
  {
    icon: <BubbleIcon className="h-12 w-12 text-brand" />,
    title: "Pick your game",
    body: "Choose TALK, FLIRT, DARE, or MIX IT UP. Cards you've already played stay played across every mode.",
  },
  {
    icon: (
      <div className="flex gap-2">
        <BubbleIcon className="h-8 w-8 text-brand" />
        <HeartIcon className="h-8 w-8 text-brand" />
        <ChiliIcon className="h-8 w-8 text-brand" />
      </div>
    ),
    title: "Shuffle the deck",
    body: "Hit SHUFFLE before you start — or any time you like. Only the remaining cards get shuffled.",
  },
  {
    icon: (
      <div className="relative h-16 w-12">
        {[2, 1, 0].map((i) => (
          <div
            key={i}
            className="absolute inset-0 rounded-lg bg-charcoal border border-foreground/10"
            style={{
              transform: `rotate(${(i - 1) * 6}deg)`,
              zIndex: 3 - i,
            }}
          />
        ))}
      </div>
    ),
    title: "Draw a card",
    body: "Tap the deck to draw the top card. It slides out face-down — the question is hidden until you're ready.",
  },
  {
    icon: (
      <div className="relative h-16 w-12">
        <div className="absolute inset-0 rounded-lg bg-paper border border-foreground/20" />
        <div className="absolute inset-2 flex items-center justify-center">
          <span className="text-[10px] font-bold text-ink text-center leading-tight">
            Tap to flip!
          </span>
        </div>
      </div>
    ),
    title: "Tap to reveal",
    body: "Tap the card to flip it over and see the question or dare. The 3D flip keeps things suspenseful.",
  },
  {
    icon: (
      <div className="flex gap-3">
        <div className="rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white">
          ✓ DONE
        </div>
        <div className="rounded-full border border-foreground/20 px-3 py-1.5 text-xs font-bold text-foreground/70">
          PASS
        </div>
      </div>
    ),
    title: "Done or pass",
    body: "Completed the challenge? Hit DONE. Want to skip it? Hit PASS. Either way the card goes to the discard pile and won't come back.",
  },
];

export function Tutorial({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  const [step, setStep] = useState(0);
  const isLast = step === STEPS.length - 1;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 p-0 sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="glass flex w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: "spring", damping: 26, stiffness: 300 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">
            How to play
          </p>
          <button
            className="icon-btn"
            onClick={onDismiss}
            aria-label="Skip tutorial"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step content */}
        <div className="overflow-hidden px-6 pb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              className="flex flex-col items-center text-center"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ type: "spring", damping: 26 }}
            >
              <div className="mb-6 mt-2 flex h-20 items-center justify-center">
                {STEPS[step]?.icon}
              </div>
              <h2 className="font-display text-3xl">{STEPS[step]?.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {STEPS[step]?.body}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Progress dots */}
          <div className="mt-6 flex items-center justify-center gap-2">
            {STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                aria-label={`Step ${i + 1}`}
                className={`h-2 rounded-full transition-all ${
                  i === step ? "w-6 bg-brand" : "w-2 bg-foreground/20"
                }`}
              />
            ))}
          </div>

          {/* Navigation */}
          <div className="mt-6 flex gap-3">
            {isLast ? (
              <button className="btn-hero flex-1" onClick={onDismiss}>
                LET&apos;S PLAY
              </button>
            ) : (
              <>
                <button className="btn-ghost flex-1 text-sm" onClick={onDismiss}>
                  Skip
                </button>
                <button
                  className="btn-hero flex flex-1 items-center justify-center gap-1"
                  onClick={() => setStep((s) => s + 1)}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
