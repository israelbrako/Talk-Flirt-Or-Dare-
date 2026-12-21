import { describe, expect, it } from "vitest";
import { initialState, loadState, reducer, countLeft } from "./engine";
import type { GameState } from "./types";

function play(s: GameState, n: number) {
  for (let i = 0; i < n; i++) {
    s = reducer(s, { type: "DRAW" });
    s = reducer(s, { type: "RESOLVE", status: i % 3 ? "done" : "passed" });
  }
  return s;
}

describe("no-repeat engine", () => {
  it("never repeats across mode switches, shuffles and reloads", () => {
    let s = reducer(initialState, { type: "START_MODE", mode: "talk" });
    s = play(s, 10);
    s = reducer(s, { type: "START_MODE", mode: "flirt" });
    s = play(s, 5);
    s = reducer(s, { type: "START_MODE", mode: "mix" });
    s = reducer(s, { type: "SHUFFLE" });
    expect(s.remaining.length).toBe(135);
    s = loadState(JSON.stringify(s));
    expect(s.remaining.length).toBe(135);
    s = play(s, 135);
    const ids = s.history.map((h) => h.id);
    expect(new Set(ids).size).toBe(150);
    expect(countLeft("mix", s)).toBe(0);
  });

  it("blocks switching and double draws while a card is out", () => {
    let s = reducer(initialState, { type: "START_MODE", mode: "dare" });
    s = reducer(s, { type: "DRAW" });
    const after = reducer(s, { type: "DRAW" });
    expect(after).toBe(s);
    expect(reducer(s, { type: "START_MODE", mode: "talk" })).toBe(s);
    const restored = loadState(JSON.stringify(s));
    expect(restored.current?.id).toBe(s.current?.id);
  });
});
