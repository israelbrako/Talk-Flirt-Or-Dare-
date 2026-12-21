import { createClient } from "@supabase/supabase-js";

const url = import.meta.env["VITE_SUPABASE_URL"] as string;
const key = import.meta.env["VITE_SUPABASE_ANON_KEY"] as string;

export const supabase = createClient(url, key);

// ── Database row type ──────────────────────────────────────────────────────
export interface RoomRow {
  code: string;
  host_name: string;
  guest_name: string | null;
  mode: string | null;
  remaining: string[];
  current_card: string | null;
  revealed: boolean;
  history: { id: string; status: "done" | "passed" }[];
  chat: { id: string; from: string; text: string; ts: number }[];
  turn: 0 | 1;
  created_at: string;
  updated_at: string;
}
