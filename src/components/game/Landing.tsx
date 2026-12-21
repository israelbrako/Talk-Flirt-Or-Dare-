import { motion } from "motion/react";
import { useState } from "react";
import { Emblem } from "./Icons";
import { sfx } from "@/game/sound";

const PETALS = Array.from({ length: 10 }, (_, i) => ({
  left: (i * 37) % 100, delay: (i * 1.7) % 12, dur: 11 + (i % 4) * 3, size: 10 + (i % 3) * 6,
}));

export function Landing({
  onOpen,
  onResume,
  onPlayOnline,
  canResume,
  reduced,
}: {
  onOpen: () => void;
  onResume: () => void;
  onPlayOnline: () => void;
  canResume: boolean;
  reduced: boolean;
}) {
  const [opening, setOpening] = useState(false);

  const open = () => {
    if (opening) return;
    sfx.box();
    if (reduced) return onOpen();
    setOpening(true);
    setTimeout(onOpen, 1500);
  };

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-10">
      {!reduced && PETALS.map((p, i) => (
        <svg key={i} viewBox="0 0 20 20" className="petal pointer-events-none absolute top-0 text-brand/70"
          style={{ left: `${p.left}%`, width: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} aria-hidden>
          <path d="M10 0C16 4 18 12 10 20 2 12 4 4 10 0z" fill="currentColor" />
        </svg>
      ))}

      <p className="mb-8 text-xs font-semibold uppercase tracking-[0.4em] text-muted-foreground">The Digital Deck</p>

      {/* Game box */}
      <div className="relative w-[min(78vw,340px)]" style={{ perspective: 1200 }}>
        {/* Cards rising */}
        {(["talk", "flirt", "dare"] as const).map((c, i) => (
          <motion.div key={c} className="absolute inset-x-[12%] top-[8%] aspect-[5/7] rounded-xl card-back flex items-center justify-center"
            initial={false}
            animate={opening ? { y: -160 - i * 10, x: (i - 1) * 70, rotate: (i - 1) * 12, opacity: 1 } : { y: 0, opacity: 0 }}
            transition={{ delay: 0.45 + i * 0.1, type: "spring", damping: 16 }}>
            <Emblem category={c} className="w-1/2" />
          </motion.div>
        ))}
        <div className="relative aspect-square">
          {/* base */}
          <div className="absolute inset-0 rounded-2xl bg-ink shadow-card grain border border-foreground/10" />
          {/* lid */}
          <motion.div className="absolute inset-0 origin-top rounded-2xl preserve-3d"
            animate={opening ? { rotateX: 115, y: -20 } : { rotateX: 0 }}
            transition={{ duration: 0.7, ease: [0.6, 0, 0.2, 1] }}>
            <div className="grain absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-2xl border border-foreground/10 bg-ink shadow-card backface-hidden">
              <div className="flex gap-3">
                {(["talk", "flirt", "dare"] as const).map((c) => <Emblem key={c} category={c} className="w-14 sm:w-16" />)}
              </div>
              <div className="text-center font-display leading-[0.9] text-brand">
                <div className="text-5xl sm:text-6xl">TALK</div>
                <div className="text-5xl sm:text-6xl text-foreground">FLIRT</div>
                <div className="text-5xl sm:text-6xl">DARE</div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <motion.p className="mt-10 text-center font-display text-2xl tracking-wide sm:text-3xl"
        animate={{ opacity: opening ? 0 : 1 }}>
        Three games. <span className="text-brand">One unforgettable night.</span>
      </motion.p>

      <motion.div className="mt-8 flex flex-col items-center gap-3" animate={{ opacity: opening ? 0 : 1 }}>
        <button className="btn-hero" onClick={open}>OPEN THE BOX</button>
        <button className="btn-ghost" onClick={onPlayOnline}>PLAY ONLINE</button>
        {canResume && <button className="btn-ghost" onClick={onResume}>RESUME GAME</button>}
      </motion.div>
      {opening && (
        <button className="absolute bottom-6 text-xs uppercase tracking-widest text-muted-foreground" onClick={onOpen}>Skip</button>
      )}
    </div>
  );
}
