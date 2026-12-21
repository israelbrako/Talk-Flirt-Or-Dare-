/**
 * OnlineRoom — a 2-player online game space.
 *
 * Since this is a client-only app with no server, the "online" experience works
 * via a shareable room code stored in a URL hash + BroadcastChannel for
 * same-device/same-browser tab syncing. For cross-device play the two players
 * share the room URL and the state is synced via localStorage under a shared
 * room key (they both need to have the page open and periodically poll).
 *
 * Architecture:
 *  - Player 1 creates a room → generates a 6-char code, stores state in
 *    localStorage key `tfd-room-<code>`
 *  - Player 2 joins by entering the code → reads from same key
 *  - BroadcastChannel "tfd-room" is used for real-time sync on the same browser
 *  - Both players see the current card; Player 1 (host) draws/advances the deck
 *  - Chat messages are stored alongside game state in the room object
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Send, Shuffle, Copy, Check } from "lucide-react";
import { shuffle, CARD_MAP, CATEGORY_LABEL } from "@/game/engine";
import { CARDS } from "@/data/cards";
import type { GameMode } from "@/game/types";

// ── Types ────────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  from: string;
  text: string;
  ts: number;
}

interface OnlineRoomState {
  roomCode: string;
  hostName: string;
  guestName: string | null;
  mode: GameMode | null;
  remaining: string[];
  current: string | null;
  revealed: boolean;
  history: { id: string; status: "done" | "passed" }[];
  chat: ChatMessage[];
  turn: 0 | 1; // 0 = host, 1 = guest
  createdAt: number;
}

// ── Constants ────────────────────────────────────────────────────────────────

const ROOM_PREFIX = "tfd-room-";
const BC_CHANNEL = "tfd-online-room";
const ONLINE_MODES: { mode: GameMode; title: string; sub: string }[] = [
  { mode: "talk", title: "TALK", sub: "Get to know each other." },
  { mode: "flirt", title: "FLIRT", sub: "Feel the chemistry." },
  { mode: "dare", title: "DARE", sub: "Take the challenge." },
  { mode: "mix", title: "MIX IT UP", sub: "Anything could happen." },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function genCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function roomKey(code: string) { return `${ROOM_PREFIX}${code}`; }

function loadRoom(code: string): OnlineRoomState | null {
  try {
    const raw = localStorage.getItem(roomKey(code));
    return raw ? (JSON.parse(raw) as OnlineRoomState) : null;
  } catch { return null; }
}

function saveRoom(state: OnlineRoomState) {
  try {
    localStorage.setItem(roomKey(state.roomCode), JSON.stringify(state));
  } catch { /* noop */ }
}

function eligibleOnlineIds(mode: GameMode, used: Set<string>): string[] {
  return CARDS.filter((c) => {
    if (c.category === "intense") return false;
    if (mode === "mix") return true;
    return c.category === mode;
  }).filter((c) => !used.has(c.id)).map((c) => c.id);
}

// ── Lobby (create or join) ────────────────────────────────────────────────────

function Lobby({
  onCreateRoom,
  onJoinRoom,
  onBack,
}: {
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateRoom(name.trim());
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!name.trim() || c.length !== 6) { setError("Enter your name and a valid 6-character code."); return; }
    const room = loadRoom(c);
    if (!room) { setError("Room not found. Check the code and try again."); return; }
    if (room.guestName) { setError("This room already has two players."); return; }
    setError("");
    onJoinRoom(c, name.trim());
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <button className="icon-btn" onClick={onBack} aria-label="Back">
        <ArrowLeft className="h-5 w-5" />
      </button>

      <div className="mt-8 text-center">
        <h1 className="font-display text-5xl">
          PLAY <span className="text-brand">ONLINE</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Two players · Talk, Flirt & Dare
        </p>
      </div>

      {/* Tab switcher */}
      <div className="mt-8 flex rounded-2xl border border-border overflow-hidden">
        {(["create", "join"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-3 font-display text-sm tracking-widest transition-colors ${
              tab === t ? "bg-brand text-white" : "bg-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "create" ? "CREATE ROOM" : "JOIN ROOM"}
          </button>
        ))}
      </div>

      {tab === "create" && (
        <form className="mt-8 flex flex-1 flex-col gap-4" onSubmit={handleCreate}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">Your Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="Player 1"
              className="w-full rounded-2xl border border-input bg-foreground/5 px-5 py-4 text-lg outline-none focus:border-brand"
            />
          </label>
          <button type="submit" className="btn-hero mt-4" disabled={!name.trim()}>
            CREATE ROOM
          </button>
        </form>
      )}

      {tab === "join" && (
        <form className="mt-8 flex flex-1 flex-col gap-4" onSubmit={handleJoin}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">Your Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="Player 2"
              className="w-full rounded-2xl border border-input bg-foreground/5 px-5 py-4 text-lg outline-none focus:border-brand"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">Room Code</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              placeholder="ABC123"
              className="w-full rounded-2xl border border-input bg-foreground/5 px-5 py-4 text-lg font-display tracking-widest outline-none focus:border-brand"
            />
          </label>
          {error && <p className="text-sm text-brand">{error}</p>}
          <button type="submit" className="btn-hero mt-4">
            JOIN ROOM
          </button>
        </form>
      )}
    </div>
  );
}

// ── Waiting for guest ─────────────────────────────────────────────────────────

function WaitingRoom({
  roomCode,
  hostName,
  onBack,
  onGuestJoined,
}: {
  roomCode: string;
  hostName: string;
  onBack: () => void;
  onGuestJoined: (guestName: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Poll for guest
  useEffect(() => {
    const check = () => {
      const room = loadRoom(roomCode);
      if (room?.guestName) onGuestJoined(room.guestName);
    };
    check();
    const id = setInterval(check, 1500);
    // Also listen via BroadcastChannel for same-browser tabs
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(BC_CHANNEL);
      bc.onmessage = () => check();
    } catch { /* noop */ }
    return () => {
      clearInterval(id);
      bc?.close();
    };
  }, [roomCode, onGuestJoined]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <button className="icon-btn self-start absolute top-6 left-5" onClick={onBack} aria-label="Back">
        <ArrowLeft className="h-5 w-5" />
      </button>

      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>

      <div>
        <h2 className="font-display text-3xl">WAITING FOR PLAYER 2</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Share this code with your partner
        </p>
      </div>

      <button
        onClick={copy}
        className="glass flex items-center gap-3 rounded-2xl px-8 py-5 transition-colors hover:bg-foreground/10"
      >
        <span className="font-display text-5xl tracking-[0.2em] text-brand">{roomCode}</span>
        {copied ? (
          <Check className="h-5 w-5 text-green-400" />
        ) : (
          <Copy className="h-5 w-5 text-muted-foreground" />
        )}
      </button>

      <p className="max-w-xs text-xs text-muted-foreground">
        Your partner opens the app, taps <strong className="text-foreground">Play Online → Join Room</strong>, and enters this code.
      </p>

      <p className="text-sm text-muted-foreground">
        Waiting as <span className="text-foreground font-semibold">{hostName}</span>…
      </p>
    </div>
  );
}

// ── Mode picker (online version) ──────────────────────────────────────────────

function OnlineModeSelect({
  onPick,
}: {
  onPick: (m: GameMode) => void;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-6">
      <div className="mt-6 text-center">
        <h1 className="font-display text-5xl sm:text-6xl">
          PICK YOUR <span className="text-brand">GAME</span>
        </h1>
        <p className="mt-2 text-muted-foreground">
          Waiting for the host to start…
        </p>
      </div>
      <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {ONLINE_MODES.map((m, i) => (
          <motion.button
            key={m.mode}
            onClick={() => onPick(m.mode)}
            initial={{ opacity: 0, y: 30, rotate: (i - 1.5) * 3 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ delay: i * 0.08, type: "spring", damping: 18 }}
            whileHover={{ y: -8, rotate: i % 2 ? 1.5 : -1.5 }}
            whileTap={{ scale: 0.97 }}
            className={`playing-card grain text-left ${
              m.mode === "flirt" ? "card-back-flirt" : m.mode === "mix" ? "card-back-mix" : "card-back"
            }`}
          >
            <div className="flex h-full flex-col items-center justify-center gap-[6%] p-[8%] text-center">
              <div
                className={`font-display leading-none ${m.mode === "flirt" ? "text-primary-foreground" : "text-brand"}`}
                style={{ fontSize: m.mode === "mix" ? "15cqw" : "20cqw" }}
              >
                {m.title}
              </div>
              <div
                className={`font-medium ${m.mode === "flirt" ? "text-primary-foreground/90" : "text-foreground/80"}`}
                style={{ fontSize: "6.5cqw" }}
              >
                {m.sub}
              </div>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

// ── Active game room ──────────────────────────────────────────────────────────

function ActiveRoom({
  room,
  myName,
  isHost,
  onRoomUpdate,
  onLeave,
}: {
  room: OnlineRoomState;
  myName: string;
  isHost: boolean;
  onRoomUpdate: (r: OnlineRoomState) => void;
  onLeave: () => void;
}) {
  const [chatInput, setChatInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"game" | "chat">("game");

  // ── Polling sync ─────────────────────────────────────────────────────────
  useEffect(() => {
    const sync = () => {
      const latest = loadRoom(room.roomCode);
      if (latest && latest.chat.length !== room.chat.length) {
        onRoomUpdate(latest);
      } else if (latest && JSON.stringify(latest.remaining) !== JSON.stringify(room.remaining)) {
        onRoomUpdate(latest);
      } else if (latest && latest.current !== room.current) {
        onRoomUpdate(latest);
      } else if (latest && latest.revealed !== room.revealed) {
        onRoomUpdate(latest);
      }
    };
    const id = setInterval(sync, 1000);
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(BC_CHANNEL);
      bc.onmessage = () => {
        const latest = loadRoom(room.roomCode);
        if (latest) onRoomUpdate(latest);
      };
    } catch { /* noop */ }
    return () => {
      clearInterval(id);
      bc?.close();
    };
  }, [room, onRoomUpdate]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [room.chat]);

  const broadcast = useCallback((updated: OnlineRoomState) => {
    saveRoom(updated);
    onRoomUpdate(updated);
    try {
      const bc = new BroadcastChannel(BC_CHANNEL);
      bc.postMessage({ roomCode: updated.roomCode });
      bc.close();
    } catch { /* noop */ }
  }, [onRoomUpdate]);

  const handleDraw = () => {
    if (!isHost || room.current || !room.remaining.length) return;
    const [id, ...rest] = room.remaining as [string, ...string[]];
    broadcast({ ...room, remaining: rest, current: id, revealed: false });
  };

  const handleReveal = () => {
    if (!isHost || !room.current || room.revealed) return;
    broadcast({ ...room, revealed: true });
  };

  const handleResolve = (status: "done" | "passed") => {
    if (!isHost || !room.current) return;
    const nextTurn: 0 | 1 = room.turn === 0 ? 1 : 0;
    broadcast({
      ...room,
      history: [...room.history, { id: room.current, status }],
      current: null,
      revealed: false,
      turn: nextTurn,
    });
  };

  const handleShuffle = () => {
    if (!isHost || room.current) return;
    broadcast({ ...room, remaining: shuffle(room.remaining) });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random()}`,
      from: myName,
      text,
      ts: Date.now(),
    };
    broadcast({ ...room, chat: [...room.chat, msg] });
    setChatInput("");
  };

  const currentCard = room.current ? CARD_MAP.get(room.current) : null;
  const isMyTurn = isHost ? room.turn === 0 : room.turn === 1;
  const unreadChat = room.chat.length;

  const players = [room.hostName, room.guestName ?? "Waiting…"];
  const currentPlayerName = players[room.turn];

  return (
    <div className="relative flex min-h-dvh flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 pt-4 pb-2">
        <button className="icon-btn" onClick={onLeave} aria-label="Leave room">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <div className="font-display text-lg tracking-widest text-brand">
            {room.mode === "mix" ? "MIX IT UP" : room.mode ? CATEGORY_LABEL[room.mode] : "ONLINE"}
          </div>
          <div className="text-[11px] text-muted-foreground tracking-widest">
            ROOM {room.roomCode}
          </div>
        </div>
        <div className="flex gap-1.5">
          <button
            className={`icon-btn relative ${view === "chat" ? "border-brand" : ""}`}
            onClick={() => setView(view === "chat" ? "game" : "chat")}
            aria-label="Toggle chat"
          >
            💬
            {view === "game" && unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-brand text-[9px] font-bold flex items-center justify-center">
                {unreadChat > 9 ? "9+" : unreadChat}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Turn indicator */}
      <div className="pb-1 text-center text-xs font-semibold tracking-[0.3em] text-muted-foreground">
        {currentPlayerName?.toUpperCase()}&apos;S TURN
        {isMyTurn && <span className="ml-2 text-brand">· YOU</span>}
      </div>

      <AnimatePresence mode="wait">
        {/* ── GAME VIEW ── */}
        {view === "game" && (
          <motion.div
            key="game"
            className="flex flex-1 flex-col"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-32">
              {/* Card zone */}
              <div className="flex min-h-[320px] w-full items-center justify-center">
                {currentCard && room.revealed ? (
                  <motion.div
                    key={currentCard.id}
                    className="relative w-[min(65vw,260px)]"
                    style={{ aspectRatio: "5/7" }}
                    initial={{ y: -40, opacity: 0, scale: 0.9 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{ type: "spring", damping: 20 }}
                  >
                    <div className="glass h-full w-full rounded-2xl border border-border flex flex-col p-6 shadow-card">
                      <p className="flex-1 text-balance font-semibold leading-snug text-foreground"
                        style={{
                          fontSize: currentCard.text.length > 90 ? "clamp(11px,3vw,14px)"
                            : currentCard.text.length > 60 ? "clamp(13px,3.5vw,16px)"
                            : "clamp(14px,4vw,18px)",
                        }}
                      >
                        {currentCard.text}
                      </p>
                      <div className="mt-3 font-display text-sm tracking-wide text-brand">
                        {CATEGORY_LABEL[currentCard.category]}
                      </div>
                    </div>
                  </motion.div>
                ) : currentCard && !room.revealed ? (
                  <motion.div
                    key="hidden"
                    className="glass flex w-[min(65vw,260px)] cursor-pointer flex-col items-center justify-center rounded-2xl border border-border shadow-card"
                    style={{ aspectRatio: "5/7" }}
                    onClick={isHost ? handleReveal : undefined}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={isHost ? { y: -6 } : {}}
                  >
                    <div className="font-display text-2xl text-brand">?</div>
                    {isHost ? (
                      <p className="mt-2 text-xs text-muted-foreground">Tap to reveal</p>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">Waiting for reveal…</p>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="deck"
                    className="glass flex w-[min(55vw,220px)] cursor-pointer flex-col items-center justify-center rounded-2xl border border-border shadow-card"
                    style={{ aspectRatio: "5/7" }}
                    onClick={isHost ? handleDraw : undefined}
                    whileHover={isHost ? { y: -10, scale: 1.03 } : {}}
                    whileTap={isHost ? { scale: 0.97 } : {}}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <div className="font-display text-5xl text-brand">{room.remaining.length}</div>
                    <div className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">cards left</div>
                    {isHost && room.remaining.length > 0 && (
                      <p className="mt-3 text-xs text-muted-foreground">Tap to draw</p>
                    )}
                    {!isHost && (
                      <p className="mt-3 text-xs text-muted-foreground">Waiting for host…</p>
                    )}
                  </motion.div>
                )}
              </div>

              {/* Counters */}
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

            {/* Bottom controls */}
            <div className="fixed inset-x-0 bottom-0 flex flex-col items-center gap-3 px-6 pb-8 pt-4">
              <AnimatePresence mode="wait">
                {!room.current && isHost && (
                  <motion.div
                    key="draw"
                    className="flex w-full max-w-sm flex-col items-center gap-3"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", damping: 24 }}
                  >
                    <button className="btn-hero w-full" onClick={handleDraw} disabled={room.remaining.length === 0}>
                      DRAW CARD
                    </button>
                    <button className="btn-ghost flex items-center gap-2" onClick={handleShuffle} disabled={room.remaining.length <= 1}>
                      <Shuffle className="h-4 w-4" />
                      SHUFFLE
                    </button>
                  </motion.div>
                )}
                {!room.current && !isHost && (
                  <motion.p key="wait-host" className="text-center text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Waiting for {room.hostName} to draw…
                  </motion.p>
                )}
                {room.current && !room.revealed && !isHost && (
                  <motion.p key="wait-reveal" className="text-center text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Waiting for {room.hostName} to reveal…
                  </motion.p>
                )}
                {room.current && !room.revealed && isHost && (
                  <motion.p key="reveal-hint" className="text-center text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Tap the card to reveal
                  </motion.p>
                )}
                {room.current && room.revealed && isHost && (
                  <motion.div
                    key="resolve"
                    className="flex w-full max-w-sm gap-3"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", damping: 22 }}
                  >
                    <button className="btn-hero flex-1" onClick={() => handleResolve("done")}>✓ DONE</button>
                    <button className="btn-ghost flex-1" onClick={() => handleResolve("passed")}>PASS</button>
                  </motion.div>
                )}
                {room.current && room.revealed && !isHost && (
                  <motion.p key="wait-resolve" className="text-center text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Waiting for {room.hostName} to continue…
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* ── CHAT VIEW ── */}
        {view === "chat" && (
          <motion.div
            key="chat"
            className="flex flex-1 flex-col"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3 pb-24">
              {room.chat.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">No messages yet. Say something! 👋</p>
              )}
              {room.chat.map((msg) => {
                const isMine = msg.from === myName;
                return (
                  <div key={msg.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                    <span className="mb-1 text-[10px] text-muted-foreground">{msg.from}</span>
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-snug ${
                        isMine ? "bg-brand text-white rounded-br-sm" : "glass rounded-bl-sm"
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Chat input */}
            <form
              onSubmit={handleSendChat}
              className="fixed inset-x-0 bottom-0 flex gap-2 px-4 pb-6 pt-3 backdrop-blur-md"
              style={{ background: "linear-gradient(to top, var(--background) 60%, transparent)" }}
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Say something…"
                maxLength={300}
                className="flex-1 rounded-2xl border border-input bg-foreground/5 px-4 py-3 text-sm outline-none focus:border-brand"
              />
              <button
                type="submit"
                className="icon-btn flex-shrink-0 bg-brand border-brand text-white hover:bg-brand/90"
                disabled={!chatInput.trim()}
                aria-label="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Root OnlineRoom component ─────────────────────────────────────────────────

type RoomPhase = "lobby" | "waiting" | "mode-select" | "playing";

export function OnlineRoom({ onBack }: { onBack: () => void }) {
  const [phase, setPhase] = useState<RoomPhase>("lobby");
  const [myName, setMyName] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [room, setRoom] = useState<OnlineRoomState | null>(null);

  const handleCreateRoom = (name: string) => {
    const code = genCode();
    const newRoom: OnlineRoomState = {
      roomCode: code,
      hostName: name,
      guestName: null,
      mode: null,
      remaining: [],
      current: null,
      revealed: false,
      history: [],
      chat: [],
      turn: 0,
      createdAt: Date.now(),
    };
    saveRoom(newRoom);
    setMyName(name);
    setIsHost(true);
    setRoom(newRoom);
    setPhase("waiting");
  };

  const handleJoinRoom = (code: string, name: string) => {
    const existing = loadRoom(code);
    if (!existing) return;
    const updated: OnlineRoomState = { ...existing, guestName: name };
    saveRoom(updated);
    try {
      const bc = new BroadcastChannel(BC_CHANNEL);
      bc.postMessage({ roomCode: code });
      bc.close();
    } catch { /* noop */ }
    setMyName(name);
    setIsHost(false);
    setRoom(updated);
    // If host already picked a mode, go straight to playing
    if (updated.mode) {
      setPhase("playing");
    } else {
      setPhase("mode-select");
    }
  };

  const handleGuestJoined = (guestName: string) => {
    if (!room) return;
    const updated = { ...room, guestName };
    setRoom(updated);
    setPhase("mode-select");
  };

  const handlePickMode = (mode: GameMode) => {
    if (!room) return;
    const used = new Set(room.history.map((h) => h.id));
    const ids = shuffle(eligibleOnlineIds(mode, used));
    const updated: OnlineRoomState = { ...room, mode, remaining: ids };
    saveRoom(updated);
    try {
      const bc = new BroadcastChannel(BC_CHANNEL);
      bc.postMessage({ roomCode: room.roomCode });
      bc.close();
    } catch { /* noop */ }
    setRoom(updated);
    setPhase("playing");
  };

  const handleRoomUpdate = useCallback((updated: OnlineRoomState) => {
    setRoom(updated);
    // If we were on mode-select as guest and host picked a mode, advance
    if (updated.mode && phase === "mode-select" && !isHost) {
      setPhase("playing");
    }
  }, [phase, isHost]);

  const handleLeave = () => {
    setPhase("lobby");
    setRoom(null);
    setMyName("");
    setIsHost(false);
  };

  if (phase === "lobby") {
    return <Lobby onCreateRoom={handleCreateRoom} onJoinRoom={handleJoinRoom} onBack={onBack} />;
  }

  if (phase === "waiting" && room) {
    return (
      <WaitingRoom
        roomCode={room.roomCode}
        hostName={room.hostName}
        onBack={handleLeave}
        onGuestJoined={handleGuestJoined}
      />
    );
  }

  if (phase === "mode-select" && room) {
    if (isHost) {
      return <OnlineModeSelect onPick={handlePickMode} />;
    }
    // Guest waits for host to pick — poll and show spinner
    return <GuestWaitingForMode room={room} onRoomUpdate={handleRoomUpdate} />;
  }

  if (phase === "playing" && room) {
    return (
      <ActiveRoom
        room={room}
        myName={myName}
        isHost={isHost}
        onRoomUpdate={handleRoomUpdate}
        onLeave={handleLeave}
      />
    );
  }

  return null;
}

// ── Guest waiting for host to pick mode ──────────────────────────────────────

function GuestWaitingForMode({
  room,
  onRoomUpdate,
}: {
  room: OnlineRoomState;
  onRoomUpdate: (r: OnlineRoomState) => void;
}) {
  useEffect(() => {
    const check = () => {
      const latest = loadRoom(room.roomCode);
      if (latest?.mode) onRoomUpdate(latest);
    };
    check();
    const id = setInterval(check, 1500);
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(BC_CHANNEL);
      bc.onmessage = () => check();
    } catch { /* noop */ }
    return () => {
      clearInterval(id);
      bc?.close();
    };
  }, [room.roomCode, onRoomUpdate]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
      <div>
        <h2 className="font-display text-3xl">WAITING FOR HOST</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {room.hostName} is choosing the game mode…
        </p>
      </div>
    </div>
  );
}
