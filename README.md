# Talk • Flirt • Dare — The Digital Deck

A premium, fully functional digital card game for two players. Three modes — Talk, Flirt, and Dare — plus a Mix It Up mode that shuffles all 150 cards together.

## Features

- 150 cards across three categories (Talk, Flirt, Dare)
- Four game modes including Mix It Up
- 3D card flip animations
- No-repeat card engine — cards never repeat within a session
- Session persistence via localStorage — resume exactly where you left off after a refresh
- Player name setup with automatic turn alternation
- Card history panel
- Fully responsive — mobile and desktop
- Works offline after first load

## Tech Stack

- React 18 + TypeScript
- Vite
- Tailwind CSS v4
- Motion (Framer Motion)
- Lucide React

## Running locally

Requires Node.js 18+.

```sh
git clone <repo-url>
cd talk-flirt-dare
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173).

## Building for production

```sh
pnpm build
pnpm preview
```

## Deploying to Vercel

The project includes a `vercel.json` that handles SPA routing. Just connect the repository in Vercel — no extra configuration needed.

- Framework preset: **Vite**
- Build command: `pnpm build`
- Output directory: `dist`
