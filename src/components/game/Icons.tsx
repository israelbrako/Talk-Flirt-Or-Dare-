import type { CardCategory } from "@/game/types";

export function BubbleIcon({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d="M50 22c-22 0-38 11-38 26 0 9 6 17 16 22 4 2 10 4 18 4l14 12-2-13c17-3 30-13 30-25 0-15-16-26-38-26z" fill="currentColor" />
      <circle cx="34" cy="48" r="5" className="fill-card" />
      <circle cx="50" cy="48" r="5" className="fill-card" />
      <circle cx="66" cy="48" r="5" className="fill-card" />
    </svg>
  );
}

export function HeartIcon({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d="M50 84 16 50C6 40 8 22 22 18c10-3 20 2 28 12 8-10 18-15 28-12 14 4 16 22 6 32z" fill="currentColor" className="stroke-ink" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

export function ChiliIcon({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d="M72 30c-6 18-16 34-32 44-8 5-18 7-22 4-3-3 4-6 10-11 16-12 24-26 28-40z" fill="currentColor" className="stroke-ink" strokeWidth="4" strokeLinejoin="round" />
      <path d="M60 30c4-6 10-8 14-6M70 26c2-8 8-12 12-10" className="stroke-leaf" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M52 42c-3 10-9 18-15 23" className="stroke-card" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

export function CategoryIcon({ category, className }: { category: CardCategory; className?: string }) {
  if (category === "talk") return <BubbleIcon className={className} />;
  if (category === "flirt") return <HeartIcon className={className} />;
  return <ChiliIcon className={className} />;
}

/** Red ring + white disc emblem from the physical cards */
export function Emblem({ category, className = "" }: { category: CardCategory; className?: string }) {
  return (
    <div className={`emblem ${className}`}>
      <CategoryIcon category={category} className="h-[62%] w-[62%] text-brand" />
    </div>
  );
}
