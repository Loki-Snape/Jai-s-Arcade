# Jai's Arcade

A small arcade of canvas games.

Jai's Arcade is a public site of 20 canvas games, made as a gift for my younger brother Jai and built by Mridul Jha.

## Game status

| ID | Title | Status |
| --- | --- | --- |
| `game1-felix` | Wreck-It Ralph / Fix-It Felix | Ready |
| `game2-sweeper` | Spectral Sweeper | Ready |
| `game3-minotaur` | Labyrinth of the Minotaur | Ready |
| `game4-frequency-tuner` | Frequency Tuner | Ready |
| `game5-astro-miner` | Astro-Miner | Coming soon |
| `game6-evp-catcher` | EVP Catcher | Coming soon |
| `game7-block-builder` | Block Builder's Quest | Coming soon |
| `game8-crypto-hacker` | Crypto-Hacker | Coming soon |
| `game9-yokai-tower` | Yokai Tower | Coming soon |
| `game10-neon-drift` | Neon Drift | Coming soon |
| `game11-phantom-defense` | Phantom Defense | Coming soon |
| `game12-relic-hunter` | Relic Hunter | Coming soon |
| `game13-glitch-runner` | Glitch Runner | Coming soon |
| `game14-galactic-delivery` | Galactic Delivery | Coming soon |
| `game15-poltergeist-ping` | Poltergeist Ping | Coming soon |
| `game16-chrono-sniper` | Chrono-Sniper | Coming soon |
| `game17-slime-survivor` | Slime Survivor | Coming soon |
| `game18-mythic-descent` | Mythic Descent | Coming soon |
| `game19-shadow-jumper` | Shadow Jumper | Coming soon |
| `game20-alchemists-cauldron` | Alchemist's Cauldron | Coming soon |

## Features

- Four playable canvas games.
- Accounts with username or email login and JWT authentication.
- Per-game top-10 leaderboards. Felix has separate Fix It and Wreck It boards.
- A Leaderboard page with "Your scores", including best score and best rank.
- Responsive game lobby and a lobby music toggle.

## Tech stack

- React 18, Vite, and React Router
- Express and `pg`
- JWT authentication
- Supabase Postgres, using a session pooler connection string
- Planned deployment: Vercel for the client and Render for the server

## Getting started

### Prerequisites

- Node.js and npm
- Git
- A Supabase Postgres database and its session pooler connection string

Supabase's direct database host can be IPv6-only. Use the session pooler connection string for local development and deployment.

### Clone and install

```sh
git clone https://github.com/Loki-Snape/Jai-s-Arcade.git
cd Jai-s-Arcade
cd client
npm install
cp .env.example .env
cd ../server
npm install
cp .env.example .env
```

In `client/.env`, set `VITE_API_BASE_URL`. In `server/.env`, set `DATABASE_URL` and `JWT_SECRET`. The server example also lists `JWT_EXPIRES_IN`, `PORT`, and `DB_SSL`.

### Initialize the database

Run these commands from `server/`, in this order:

```sh
npm run db:init
npm run db:migrate
npm run db:migrate:002
npm run db:migrate:003
npm run db:seed
```

The `db:migrate` script replaces the games and scores tables, so it deletes their existing data. Do not rerun it if you need to keep those records.

### Start the apps

In one terminal, from `server/`:

```sh
npm run dev
```

In another terminal, from `client/`:

```sh
npm run dev
```

The local client is at `http://localhost:5173`; the API is at `http://localhost:5000`.

## Project structure

```text
client/
  src/
    api/                 API clients
    components/          Shared interface components
    data/games.js        The 20-game catalog and readiness status
    games/               Game pages, engines, and rules
    hooks/               Shared React hooks
    pages/               Lobby, account, and leaderboard pages
server/
  config/                Database configuration
  controllers/           API handlers
  data/                  Game data
  migrations/            Database migrations
  routes/                API routes
  scripts/               Database and maintenance scripts
  schema.sql             Fresh database schema
```

## Game engine contract

Game engines expose `createEngine(canvas, { onStateUpdate, onGameOver })` and return `{ restart, dispose }`. Where a game has a `rules.js`, it contains pure game logic separate from rendering and browser APIs. `ArcadeCabinet` provides the shared cabinet layout, and `EndOverlay` renders the shared menu and end-of-run interface. The `useScoreSubmit` hook submits completed scores for authenticated users.

## Roadmap

- Phase 1: games 1–4 (current playable set).
- Phase 2: games 5–8.
- Phase 3: games 9–12.
- Phase 4: games 13–16.
- Phase 5: games 17–20.
- Planned fix rounds: email verification, deployment hardening, Felix art replacement, touch controls, global mute and volume controls, and accessibility improvements.

## Third-party content notice

Game 1 (Wreck-It Ralph / Fix-It Felix) uses characters, names, and sprites that belong to their respective owners (Disney). These materials are not covered by this project's licence; they are used temporarily and are planned to be replaced with original artwork and a generic name. Jai's Arcade is not affiliated with or endorsed by Disney. Any other third-party assets are also excluded from the licence unless stated otherwise.

## Licence

The MIT licence applies to the source code only. Assets, music, and artwork are excluded. See [LICENSE](./LICENSE).
