/**
 * OnlineRoom — Supabase-backed 2-player game.
 * - Back arrow in chat goes to game view, NOT leave room
 * - Sent / Seen receipts on messages
 * - Online / Offline presence indicators
 */
import { useEffect, useRef, useState, useCallback } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Send, Shuffle, Copy, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { RoomRow, ChatMessage } from "@/lib/supabase";
import { shuffle, CARD_MAP, CATEGORY_LABEL } from "@/game/engine";
import { CARDS } from "@/data/cards";
import type { GameMode } from "@/game/types";

const PRESENCE_INTERVAL = 4000;   // heartbeat every 4 s
const OFFLINE_THRESHOLD = 12000;  // offline after 12 s no heartbeat
const SESSION_KEY = "tfd-online-session"; // for rejoin on refresh

function genCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function eligibleOnlineIds(mode: GameMode, used: Set<string>): string[] {
  return CARDS
    .filter((c) => c.category !== "intense" && (mode === "mix" || c.category === mode))
    .filter((c) => !used.has(c.id))
    .map((c) => c.id);
}

async function fetchRoom(code: string): Promise<RoomRow | null> {
  const { data, error } = await supabase.from("rooms").select("*").eq("code", code).single();
  if (error || !data) return null;
  return data as RoomRow;
}

async function updateRoom(code: string, patch: Partial<RoomRow>): Promise<RoomRow | null> {
  const { data, error } = await supabase
    .from("rooms")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("code", code).select().single();
  if (error || !data) return null;
  return data as RoomRow;
}

function isOnline(ts: number | null | undefined): boolean {
  if (!ts) return false;
  return Date.now() - ts < OFFLINE_THRESHOLD;
}

function PresenceDot({ online }: { online: boolean }) {
  return (
    <span className={`inline-block h-2 w-2 rounded-full flex-shrink-0 ${online ? "bg-green-400" : "bg-muted-foreground/40"}`} />
  );
}

type RoomPhase = "lobby" | "waiting" | "mode-select" | "playing";

const ONLINE_MODES: { mode: GameMode; title: string; sub: string }[] = [
  { mode: "talk",  title: "TALK",      sub: "Get to know each other." },
  { mode: "flirt", title: "FLIRT",     sub: "Feel the chemistry."     },
  { mode: "dare",  title: "DARE",      sub: "Take the challenge."     },
  { mode: "mix",   title: "MIX IT UP", sub: "Anything could happen."  },
];

// ── Lobby ─────────────────────────────────────────────────────────────────────
function Lobby({ onCreateRoom, onJoinRoom, onBack }: {
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  onBack: () => void;
}) {
  const [tab, setTab]     = useState<"create" | "join">("create");
  const [name, setName]   = useState("");
  const [code, setCode]   = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateRoom(name.trim());
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!name.trim() || c.length !== 6) { setError("Enter your name and a valid 6-character code."); return; }
    setLoading(true); setError("");
    const room = await fetchRoom(c);
    setLoading(false);
    if (!room) { setError("Room not found. Check the code and try again."); return; }
    if (room.guest_name) { setError("This room already has two players."); return; }
    onJoinRoom(c, name.trim());
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <button className="icon-btn" onClick={onBack} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
      <div className="mt-8 text-center">
        <h1 className="font-display text-5xl">PLAY <span className="text-brand">ONLINE</span></h1>
        <p className="mt-2 text-sm text-muted-foreground">Two players · Talk, Flirt & Dare</p>
      </div>
      <div className="mt-8 flex rounded-2xl border border-border overflow-hidden">
        {(["create", "join"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex-1 py-3 font-display text-sm tracking-widest transition-colors ${tab === t ? "bg-brand text-white" : "bg-transparent text-muted-foreground hover:text-foreground"}`}>
            {t === "create" ? "CREATE ROOM" : "JOIN ROOM"}
          </button>
        ))}
      </div>
      {tab === "create" && (
        <form className="mt-8 flex flex-1 flex-col gap-4" onSubmit={handleCreate}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">Your Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Player 1"
              className="w-full rounded-2xl border border-input bg-foreground/5 px-5 py-4 text-lg outline-none focus:border-brand" />
          </label>
          <button type="submit" className="btn-hero mt-4" disabled={!name.trim()}>CREATE ROOM</button>
        </form>
      )}
      {tab === "join" && (
        <form className="mt-8 flex flex-1 flex-col gap-4" onSubmit={handleJoin}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">Your Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Player 2"
              className="w-full rounded-2xl border border-input bg-foreground/5 px-5 py-4 text-lg outline-none focus:border-brand" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">Room Code</span>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123"
              className="w-full rounded-2xl border border-input bg-foreground/5 px-5 py-4 text-lg font-display tracking-widest outline-none focus:border-brand" />
          </label>
          {error && <p className="text-sm text-brand">{error}</p>}
          <button type="submit" className="btn-hero mt-4" disabled={loading}>{loading ? "CHECKING…" : "JOIN ROOM"}</button>
        </form>
      )}
    </div>
  );
}

// ── Waiting room ──────────────────────────────────────────────────────────────
function WaitingRoom({ roomCode, hostName, onBack, onGuestJoined }: {
  roomCode: string; hostName: string; onBack: () => void; onGuestJoined: (g: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const cbRef = useRef(onGuestJoined);
  useEffect(() => { cbRef.current = onGuestJoined; }, [onGuestJoined]);

  useEffect(() => {
    let gone = false;
    const check = async () => {
      const r = await fetchRoom(roomCode);
      if (!gone && r?.guest_name) { gone = true; cbRef.current(r.guest_name); }
    };
    const ch = supabase.channel("wait-" + roomCode)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: "code=eq." + roomCode },
        (p) => { const r = p.new as RoomRow; if (!gone && r.guest_name) { gone = true; cbRef.current(r.guest_name); } })
      .subscribe();
    check();
    const iv = setInterval(check, 2000);
    return () => { gone = true; clearInterval(iv); supabase.removeChannel(ch); };
  }, [roomCode]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <button className="icon-btn absolute top-6 left-5" onClick={onBack} aria-label="Back">
        <ArrowLeft className="h-5 w-5" />
      </button>
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
      <div>
        <h2 className="font-display text-3xl">WAITING FOR PLAYER 2</h2>
        <p className="mt-2 text-sm text-muted-foreground">Share this code with your partner</p>
      </div>
      <button onClick={() => { navigator.clipboard.writeText(roomCode).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}
        className="glass flex items-center gap-3 rounded-2xl px-8 py-5 transition-colors hover:bg-foreground/10">
        <span className="font-display text-5xl tracking-[0.2em] text-brand">{roomCode}</span>
        {copied ? <Check className="h-5 w-5 text-green-400" /> : <Copy className="h-5 w-5 text-muted-foreground" />}
      </button>
      <p className="max-w-xs text-xs text-muted-foreground">
        Your partner opens the app, taps <strong className="text-foreground">Play Online → Join Room</strong>, and enters this code.
      </p>
      <p className="text-sm text-muted-foreground">Waiting as <span className="text-foreground font-semibold">{hostName}</span>…</p>
    </div>
  );
}

// ── Mode select ───────────────────────────────────────────────────────────────
function OnlineModeSelect({ onPick }: { onPick: (m: GameMode) => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-6">
      <div className="mt-6 text-center">
        <h1 className="font-display text-5xl sm:text-6xl">PICK YOUR <span className="text-brand">GAME</span></h1>
      </div>
      <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {ONLINE_MODES.map((m, i) => (
          <motion.button key={m.mode} onClick={() => onPick(m.mode)}
            initial={{ opacity: 0, y: 30, rotate: (i - 1.5) * 3 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ delay: i * 0.08, type: "spring", damping: 18 }}
            whileHover={{ y: -8, rotate: i % 2 ? 1.5 : -1.5 }} whileTap={{ scale: 0.97 }}
            className={`playing-card grain text-left ${m.mode === "flirt" ? "card-back-flirt" : m.mode === "mix" ? "card-back-mix" : "card-back"}`}>
            <div className="flex h-full flex-col items-center justify-center gap-[6%] p-[8%] text-center">
              <div className={`font-display leading-none ${m.mode === "flirt" ? "text-primary-foreground" : "text-brand"}`}
                style={{ fontSize: m.mode === "mix" ? "15cqw" : "20cqw" }}>{m.title}</div>
              <div className={`font-medium ${m.mode === "flirt" ? "text-primary-foreground/90" : "text-foreground/80"}`}
                style={{ fontSize: "6.5cqw" }}>{m.sub}</div>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

// ── Guest waiting for mode ────────────────────────────────────────────────────
function GuestWaitingForMode({ roomCode, onRoomUpdate }: { roomCode: string; onRoomUpdate: (r: RoomRow) => void }) {
  const cbRef = useRef(onRoomUpdate);
  useEffect(() => { cbRef.current = onRoomUpdate; }, [onRoomUpdate]);
  useEffect(() => {
    let gone = false;
    const check = async () => { const r = await fetchRoom(roomCode); if (!gone && r?.mode) { gone = true; cbRef.current(r); } };
    const ch = supabase.channel("gmode-" + roomCode)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: "code=eq." + roomCode },
        (p) => { const r = p.new as RoomRow; if (!gone && r.mode) { gone = true; cbRef.current(r); } })
      .subscribe();
    check();
    const iv = setInterval(check, 2000);
    return () => { gone = true; clearInterval(iv); supabase.removeChannel(ch); };
  }, [roomCode]);
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="relative h-16 w-16"><div className="absolute inset-0 rounded-full border-2 border-brand border-t-transparent animate-spin" /></div>
      <h2 className="font-display text-3xl">WAITING FOR HOST</h2>
      <p className="mt-2 text-sm text-muted-foreground">Host is choosing the game mode…</p>
    </div>
  );
}

// ── Active game room ──────────────────────────────────────────────────────────
function ActiveRoom({ initialRoom, myName, isHost, onLeave }: {
  initialRoom: RoomRow; myName: string; isHost: boolean; onLeave: () => void;
}) {
  const [room, setRoom]       = useState<RoomRow>(initialRoom);
  const [chatInput, setChatInput] = useState("");
  // "game" | "chat" — back arrow in chat goes back to "game", NOT leaving the room
  const [view, setView]       = useState<"game" | "chat">("game");
  const chatEndRef            = useRef<HTMLDivElement>(null);
  const roomRef               = useRef(room);
  useEffect(() => { roomRef.current = room; }, [room]);
  const typingTimerRef        = useRef<ReturnType<typeof setTimeout> | null>(null);

  const myRole: "host" | "guest"    = isHost ? "host" : "guest";
  const otherRole: "host" | "guest" = isHost ? "guest" : "host";

  // ── Trap Escape key — prevent browser from collapsing the page ──────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        // In chat: go back to game. In game: do nothing (don't leave).
        if (view === "chat") setView("game");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);
  useEffect(() => {
    const ch = supabase.channel("play-" + room.code)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: "code=eq." + room.code },
        (p) => setRoom(p.new as RoomRow))
      .subscribe();
    const iv = setInterval(async () => {
      const r = await fetchRoom(roomRef.current.code);
      if (r) setRoom(r);
    }, 2000);
    return () => { clearInterval(iv); supabase.removeChannel(ch); };
  }, [room.code]);

  // ── Presence heartbeat ────────────────────────────────────────────────────
  useEffect(() => {
    const beat = async () => {
      const cur = roomRef.current;
      const presence = { host: cur.presence?.host ?? null, guest: cur.presence?.guest ?? null, [myRole]: Date.now() };
      await updateRoom(cur.code, { presence });
    };
    beat();
    const iv = setInterval(beat, PRESENCE_INTERVAL);
    return () => {
      clearInterval(iv);
      const cur = roomRef.current;
      updateRoom(cur.code, { presence: { host: cur.presence?.host ?? null, guest: cur.presence?.guest ?? null, [myRole]: null } });
    };
  }, [myRole]);

  // ── Mark messages seen when chat is open ──────────────────────────────────
  useEffect(() => {
    if (view !== "chat") return;
    const unseenIds = room.chat
      .filter((m) => m.from !== myName && !(room.seen_by ?? []).includes(m.id))
      .map((m) => m.id);
    if (unseenIds.length === 0) return;
    const newSeen = [...new Set([...(room.seen_by ?? []), ...unseenIds])];
    updateRoom(room.code, { seen_by: newSeen });
  }, [view, room.chat, room.seen_by, room.code, myName]);

  // ── Auto-scroll chat ──────────────────────────────────────────────────────
  useEffect(() => {
    if (view === "chat") chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [room.chat.length, view]);

  // ── Typing indicator — update DB when user types, clear after 3s ─────────
  const handleChatInputChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    setChatInput(e.target.value);
    // Set typing timestamp
    const cur = roomRef.current;
    const typing = { host: cur.typing?.host ?? null, guest: cur.typing?.guest ?? null, [myRole]: Date.now() };
    await updateRoom(cur.code, { typing });
    // Clear typing after 3 seconds of inactivity
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(async () => {
      const c = roomRef.current;
      await updateRoom(c.code, { typing: { host: c.typing?.host ?? null, guest: c.typing?.guest ?? null, [myRole]: null } });
    }, 3000);
  }, [myRole]);

  // ── Game actions ──────────────────────────────────────────────────────────
  const handleDraw = useCallback(async () => {
    if (!isHost || room.current_card || !room.remaining.length) return;
    const [id, ...rest] = room.remaining as [string, ...string[]];
    await updateRoom(room.code, { remaining: rest, current_card: id, revealed: false });
  }, [isHost, room]);

  const handleReveal = useCallback(async () => {
    if (!room.current_card || room.revealed) return;
    await updateRoom(room.code, { revealed: true });
  }, [room]);

  const handleResolve = useCallback(async (status: "done" | "passed") => {
    if (!isHost || !room.current_card) return;
    const nextTurn: 0 | 1 = room.turn === 0 ? 1 : 0;
    await updateRoom(room.code, {
      history: [...room.history, { id: room.current_card, status }],
      current_card: null, revealed: false, turn: nextTurn,
    });
  }, [isHost, room]);

  const handleShuffle = useCallback(async () => {
    if (!isHost || room.current_card) return;
    await updateRoom(room.code, { remaining: shuffle(room.remaining) });
  }, [isHost, room]);

  const handleSendChat = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    const msg: ChatMessage = { id: `${Date.now()}-${Math.random()}`, from: myName, text, ts: Date.now() };
    await updateRoom(room.code, { chat: [...room.chat, msg] });
    setChatInput("");
  }, [chatInput, myName, room]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const currentCard       = room.current_card ? CARD_MAP.get(room.current_card) : null;
  const isMyTurn          = isHost ? room.turn === 0 : room.turn === 1;
  const players           = [room.host_name, room.guest_name ?? "Waiting…"];
  const currentPlayerName = players[room.turn];
  const presence          = room.presence ?? { host: null, guest: null };
  const otherName         = isHost ? (room.guest_name ?? "Player 2") : room.host_name;
  const otherOnline       = isOnline(presence[otherRole]);
  const myOnline          = isOnline(presence[myRole]);
  const seenBy            = room.seen_by ?? [];

  // Unread count = messages from other person not yet seen
  const unreadCount = view === "game"
    ? room.chat.filter((m) => m.from !== myName && !seenBy.includes(m.id)).length
    : 0;

  return (
    <div className="relative flex min-h-dvh flex-col">
      {/* ── Header ── */}
      <header className="flex items-center justify-between px-4 pt-4 pb-1">
        {view === "chat" ? (
          // In chat: back arrow returns to GAME VIEW (not leaving the room)
          <button className="icon-btn" onClick={() => setView("game")} aria-label="Back to game">
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : (
          // In game: back arrow LEAVES the room
          <button className="icon-btn" onClick={onLeave} aria-label="Leave room">
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="text-center">
          <div className="font-display text-lg tracking-widest text-brand">
            {room.mode === "mix" ? "MIX IT UP" : room.mode ? CATEGORY_LABEL[room.mode as keyof typeof CATEGORY_LABEL] : "ONLINE"}
          </div>
          <div className="text-[11px] text-muted-foreground tracking-widest">ROOM {room.code}</div>
        </div>
        <button
          className={`icon-btn relative ${view === "chat" ? "border-brand" : ""}`}
          onClick={() => setView(view === "chat" ? "game" : "chat")}
          aria-label="Toggle chat"
        >
          💬
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-brand text-[9px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </header>

      {/* ── Presence bar ── */}
      <div className="flex items-center justify-center gap-4 pb-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <PresenceDot online={myOnline} />
          <span>{myName} <span className="opacity-50">(you)</span></span>
        </span>
        <span className="opacity-30">·</span>
        <span className="flex items-center gap-1.5">
          <PresenceDot online={otherOnline} />
          <span>{otherName} <span className={otherOnline ? "text-green-400" : "opacity-60"}>{otherOnline ? "online" : "offline"}</span></span>
        </span>
      </div>

      {/* ── Turn indicator ── */}
      <div className="pb-1 text-center text-xs font-semibold tracking-[0.3em] text-muted-foreground">
        {currentPlayerName?.toUpperCase()}&apos;S TURN
        {isMyTurn && <span className="ml-2 text-brand">· YOU</span>}
      </div>

      <AnimatePresence mode="wait">
        {/* ════ GAME VIEW ════ */}
        {view === "game" && (
          <motion.div key="game" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-32">
              <div className="flex min-h-[320px] w-full items-center justify-center">
                {currentCard && room.revealed ? (
                  <motion.div key={currentCard.id}
                    className="glass w-[min(65vw,260px)] rounded-2xl border border-border flex flex-col p-6 shadow-card"
                    style={{ aspectRatio: "5/7" }}
                    initial={{ y: -40, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{ type: "spring", damping: 20 }}>
                    <p className="flex-1 text-balance font-semibold leading-snug text-foreground"
                      style={{ fontSize: currentCard.text.length > 90 ? "clamp(11px,3vw,14px)" : currentCard.text.length > 60 ? "clamp(13px,3.5vw,16px)" : "clamp(14px,4vw,18px)" }}>
                      {currentCard.text}
                    </p>
                    <div className="mt-3 font-display text-sm tracking-wide text-brand">
                      {CATEGORY_LABEL[currentCard.category]}
                    </div>
                  </motion.div>
                ) : currentCard && !room.revealed ? (
                  <motion.div key="hidden"
                    className="glass flex w-[min(65vw,260px)] cursor-pointer flex-col items-center justify-center rounded-2xl border border-border shadow-card"
                    style={{ aspectRatio: "5/7" }}
                    onClick={handleReveal}
                    initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ y: -6 }}>
                    <div className="font-display text-2xl text-brand">?</div>
                    <p className="mt-2 text-xs text-muted-foreground">Tap to reveal</p>
                  </motion.div>
                ) : (
                  <motion.div key="deck"
                    className="glass flex w-[min(55vw,220px)] flex-col items-center justify-center rounded-2xl border border-border shadow-card"
                    style={{ aspectRatio: "5/7", cursor: isHost && room.remaining.length > 0 ? "pointer" : "default" }}
                    onClick={isHost ? handleDraw : undefined}
                    whileHover={isHost && room.remaining.length > 0 ? { y: -10, scale: 1.03 } : {}}
                    whileTap={isHost && room.remaining.length > 0 ? { scale: 0.97 } : {}}
                    initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
                    <div className="font-display text-5xl text-brand">{room.remaining.length}</div>
                    <div className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">cards left</div>
                    {isHost && room.remaining.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Tap to draw</p>}
                    {!isHost && <p className="mt-3 text-xs text-muted-foreground">Waiting for host…</p>}
                  </motion.div>
                )}
              </div>
              <div className="flex items-center gap-8 text-sm">
                <div className="text-center">
                  <div className="font-display text-2xl text-brand">{room.remaining.length}</div>
                  <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Remaining</div>
                </div>
                <div className="h-8 w-px bg-border" />
                <div className="text-center">
                  <div className="font-display text-2xl">{room.history.length}</div>
                  <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Played</div>
                </div>
              </div>
            </main>
            <div className="fixed inset-x-0 bottom-0 flex flex-col items-center gap-3 px-6 pb-8 pt-4">
              <AnimatePresence mode="wait">
                {!room.current_card && isHost && (
                  <motion.div key="draw" className="flex w-full max-w-sm flex-col items-center gap-3"
                    initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    transition={{ type: "spring", damping: 24 }}>
                    <button className="btn-hero w-full" onClick={handleDraw} disabled={room.remaining.length === 0}>DRAW CARD</button>
                    <button className="btn-ghost flex items-center gap-2" onClick={handleShuffle} disabled={room.remaining.length <= 1}>
                      <Shuffle className="h-4 w-4" /> SHUFFLE
                    </button>
                  </motion.div>
                )}
                {!room.current_card && !isHost && (
                  <motion.p key="wait-host" className="text-center text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Waiting for {room.host_name} to draw…
                  </motion.p>
                )}
                {room.current_card && !room.revealed && (
                  <motion.p key="reveal-hint" className="text-center text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Tap the card to reveal
                  </motion.p>
                )}
                {room.current_card && room.revealed && isHost && (
                  <motion.div key="resolve" className="flex w-full max-w-sm gap-3"
                    initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    transition={{ type: "spring", damping: 22 }}>
                    <button className="btn-hero flex-1" onClick={() => handleResolve("done")}>✓ DONE</button>
                    <button className="btn-ghost flex-1" onClick={() => handleResolve("passed")}>PASS</button>
                  </motion.div>
                )}
                {room.current_card && room.revealed && !isHost && (
                  <motion.p key="wait-resolve" className="text-center text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Waiting for {room.host_name} to continue…
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* ════ CHAT VIEW ════ */}
        {view === "chat" && (
          <motion.div key="chat" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3 pb-24">
              {room.chat.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">No messages yet. Say something! 👋</p>
              )}
              {room.chat.map((msg) => {
                const isMine = msg.from === myName;
                // A message is "seen" if the OTHER person has it in their seen_by
                // For sender (isMine): seen = recipient's seen_by contains this id
                // We approximate: if the other person's presence is online & seenBy includes it → Seen, else → Sent
                const isSeen = seenBy.includes(msg.id);
                const isLastMine = isMine && room.chat.filter((m) => m.from === myName).at(-1)?.id === msg.id;
                return (
                  <div key={msg.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                    {!isMine && <span className="mb-1 text-[10px] text-muted-foreground">{msg.from}</span>}
                    <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-snug ${isMine ? "bg-brand text-white rounded-br-sm" : "glass rounded-bl-sm"}`}>
                      {msg.text}
                    </div>
                    {/* Receipt — only show on the last sent message */}
                    {isMine && isLastMine && (
                      <span className="mt-0.5 text-[10px] text-muted-foreground flex items-center gap-1">
                        {isSeen ? (
                          <><span className="text-brand">✓✓</span> Seen</>
                        ) : (
                          <><span>✓</span> Sent</>
                        )}
                      </span>
                    )}
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>
            {/* Typing indicator */}
            {(() => {
              const t = room.typing ?? { host: null, guest: null };
              const otherTyping = t[otherRole] && (Date.now() - (t[otherRole] as number)) < 4000;
              return otherTyping ? (
                <div className="px-4 pb-1 text-[11px] text-muted-foreground italic">
                  {otherName} is typing…
                </div>
              ) : null;
            })()}
            <form onSubmit={handleSendChat}
              className="fixed inset-x-0 bottom-0 flex gap-2 px-4 pb-6 pt-3 backdrop-blur-md"
              style={{ background: "linear-gradient(to top, var(--background) 60%, transparent)" }}>
              <input value={chatInput} onChange={handleChatInputChange}
                placeholder="Say something…" maxLength={300}
                className="flex-1 rounded-2xl border border-input bg-foreground/5 px-4 py-3 text-sm outline-none focus:border-brand" />
              <button type="submit" disabled={!chatInput.trim()}
                className="icon-btn flex-shrink-0 bg-brand border-brand text-white hover:bg-brand/90" aria-label="Send">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────
export function OnlineRoom({ onBack }: { onBack: () => void }) {
  const [phase, setPhase]   = useState<RoomPhase>("lobby");
  const [myName, setMyName] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [room, setRoom]     = useState<RoomRow | null>(null);

  // ── Auto-rejoin on mount if session exists ────────────────────────────────
  useEffect(() => {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (!saved) return;
    try {
      const { code, name, host } = JSON.parse(saved) as { code: string; name: string; host: boolean };
      fetchRoom(code).then((r) => {
        if (!r) { sessionStorage.removeItem(SESSION_KEY); return; }
        setMyName(name);
        setIsHost(host);
        setRoom(r);
        setPhase(r.mode ? "playing" : host ? "mode-select" : "mode-select");
      });
    } catch { sessionStorage.removeItem(SESSION_KEY); }
  }, []);

  // Save session whenever we enter a room
  const saveSession = (code: string, name: string, host: boolean) => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, name, host }));
  };

  const handleCreateRoom = async (name: string) => {
    const code = genCode();
    const { data, error } = await supabase.from("rooms").insert({
      code, host_name: name, guest_name: null, mode: null,
      remaining: [], current_card: null, revealed: false,
      history: [], chat: [], turn: 0,
      seen_by: [], presence: { host: null, guest: null },
      typing: { host: null, guest: null },
    }).select().single();
    if (error || !data) return;
    saveSession(code, name, true);
    setMyName(name); setIsHost(true); setRoom(data as RoomRow); setPhase("waiting");
  };

  const handleJoinRoom = async (code: string, name: string) => {
    const updated = await updateRoom(code, { guest_name: name });
    if (!updated) return;
    saveSession(code, name, false);
    setMyName(name); setIsHost(false); setRoom(updated);
    setPhase(updated.mode ? "playing" : "mode-select");
  };

  const handleGuestJoined = useCallback((guestName: string) => {
    setRoom((r) => r ? { ...r, guest_name: guestName } : r);
    setPhase("mode-select");
  }, []);

  const handlePickMode = async (mode: GameMode) => {
    if (!room) return;
    const used = new Set(room.history.map((h) => h.id));
    const ids = shuffle(eligibleOnlineIds(mode, used));
    const updated = await updateRoom(room.code, { mode, remaining: ids });
    if (!updated) return;
    setRoom(updated); setPhase("playing");
  };

  const handleRoomUpdate = useCallback((updated: RoomRow) => {
    setRoom(updated);
    // Guest advances to playing when host picks a mode
    if (updated.mode) setPhase("playing");
  }, []);

  const handleLeave = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setPhase("lobby"); setRoom(null); setMyName(""); setIsHost(false);
  };

  if (phase === "lobby")
    return <Lobby onCreateRoom={handleCreateRoom} onJoinRoom={handleJoinRoom} onBack={onBack} />;
  if (phase === "waiting" && room)
    return <WaitingRoom roomCode={room.code} hostName={room.host_name} onBack={handleLeave} onGuestJoined={handleGuestJoined} />;
  if (phase === "mode-select" && room) {
    if (isHost) return <OnlineModeSelect onPick={handlePickMode} />;
    return <GuestWaitingForMode roomCode={room.code} onRoomUpdate={handleRoomUpdate} />;
  }
  if (phase === "playing" && room)
    return <ActiveRoom initialRoom={room} myName={myName} isHost={isHost} onLeave={handleLeave} />;
  return null;
}
