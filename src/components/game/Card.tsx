import type { CardCategory, GameMode } from "@/game/types";
import { CATEGORY_LABEL } from "@/game/engine";
import { Emblem } from "./Icons";
import intenseBackImg from "@/intense back.png";

const CATS: CardCategory[] = ["talk", "flirt", "dare"];

export function CardBack({ mode, className = "" }: { mode: GameMode; className?: string }) {
  if (mode === "intense") {
    return (
      <div className={`playing-card card-back-intense ${className}`}>
        <img
          src={intenseBackImg}
          alt="Intense card back"
          className="absolute inset-0 h-full w-full object-cover"
          aria-hidden
        />
        <div className="relative flex h-full flex-col items-center justify-center gap-[7%] z-10">
          <div className="font-display leading-none text-brand" style={{ fontSize: "22cqw" }}>
            {CATEGORY_LABEL["intense"]}
          </div>
        </div>
      </div>
    );
  }
  if (mode === "mix") {
    return (
      <div className={`playing-card card-back-mix ${className}`}>
        <div className="flex h-full flex-col items-center justify-center gap-[6%] p-[8%]">
          <div className="flex w-full justify-center gap-[6%]">
            {CATS.map((c) => <Emblem key={c} category={c} className="w-[26%]" />)}
          </div>
          <div className="font-display text-center leading-none text-brand" style={{ fontSize: "min(2.6em, 14cqw)" }}>
            TALK<span className="text-foreground/40"> • </span>FLIRT<span className="text-foreground/40"> • </span>DARE
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={`playing-card ${mode === "flirt" ? "card-back-flirt" : "card-back"} ${className}`}>
      <div className="flex h-full flex-col items-center justify-center gap-[7%]">
        <Emblem category={mode} className="w-[58%]" />
        <div className={`font-display leading-none ${mode === "flirt" ? "text-primary-foreground" : "text-brand"}`} style={{ fontSize: "22cqw" }}>
          {CATEGORY_LABEL[mode]}
        </div>
      </div>
    </div>
  );
}

export function CardFace({ category, text, className = "" }: { category: CardCategory; text: string; className?: string }) {
  const size = text.length > 90 ? "8cqw" : text.length > 60 ? "9cqw" : "10.5cqw";
  return (
    <div className={`playing-card card-face ${className}`}>
      <div className="card-face-frame">
        <p className="flex-1 overflow-hidden text-balance font-semibold leading-[1.22] text-ink" style={{ fontSize: size }}>
          {text}
        </p>
        <div className="flex items-center gap-[4%]">
          <Emblem category={category} className="w-[14%]" />
          <span className="font-display tracking-wide text-brand" style={{ fontSize: "9cqw" }}>{CATEGORY_LABEL[category]}</span>
        </div>
      </div>
    </div>
  );
}
