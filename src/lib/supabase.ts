import { createClient } from "@supabase/supabase-js";

const url = import.meta.env["VITE_SUPABASE_URL"] as string;
const key = import.meta.env["VITE_SUPABASE_ANON_KEY"] as string;

export const supabase = createClient(url, key);

// ── Database row type ──────────────────────────────────────────────────────
export interface ChatMessage {
  id: string;
  from: string;
  text: string;
  ts: number;
}

export interface RoomRow {
  code: string;
  host_name: string;
  guest_name: string | null;
  mode: string | null;
  remaining: string[];
  current_card: string | null;
  revealed: boolean;
  history: { id: string; status: "done" | "passed" }[];
  chat: ChatMessage[];
  turn: 0 | 1;
  // seen_by: array of message IDs the other player has seen
  seen_by: string[];
  // presence: { host: number | null, guest: number | null } — unix ms heartbeat
  presence: { host: number | null; guest: number | null };
  // typing: { host: number | null, guest: number | null } — unix ms last keystroke
  typing: { host: number | null; guest: number | null };
  created_at: string;
  updated_at: string;
}
