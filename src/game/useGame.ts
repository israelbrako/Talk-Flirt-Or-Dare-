import { useEffect, useReducer, useState } from "react";
import { initialState, loadState, reducer, STORAGE_KEY } from "./engine";
import { setSoundEnabled } from "./sound";

export function useGame() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
    const loaded = loadState(raw);
    if (raw && loaded === initialState) {
      // unreadable save: keep a backup copy rather than silently destroying it
      try { localStorage.setItem(STORAGE_KEY + "-backup", raw); } catch { /* noop */ }
    }
    dispatch({ type: "HYDRATE", state: loaded });
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* noop */ }
    setSoundEnabled(state.sound);
  }, [state, ready]);

  return { state, dispatch, ready };
}
