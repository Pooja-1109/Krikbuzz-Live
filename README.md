# Krikbuzz Live

A full-stack cricket broadcast and match coverage web application built with **JavaScript (ES Modules)** as a clean monorepo foundation for a Full Stack Developer competition.

> **Current Stage:** Stage 1 — Project Foundation, UI Preview & Backend Skeleton.  
> Authentication, PostgreSQL/Prisma persistence, live cricket simulation, interactive predictions, realtime fan chat, and Gemini AI Q&A are **not yet implemented**.

---

## 1. Project Overview

**Krikbuzz Live** combines modern sports-broadcast scoreboards with clean, editorial match coverage. Stage 1 establishes:

- A responsive React + Vite + Tailwind CSS frontend with real, locally stored and licensed cricket photographs.
- An Express.js + Socket.IO backend foundation with environment validation (`Zod`), CORS, request logging, centralized error handling, and a working health endpoint.
- Clear separation between working infrastructure, static UI previews, and future backend-driven features.

## 2. Project Vision

Build a fast, reliable, real-time cricket platform where fans can follow ball-by-ball commentary, test match instincts with over-by-over predictions, climb live leaderboards, chat with other supporters, and query match context using AI — all with clean, understandable JavaScript architecture.

## 3. Main Features Currently Implemented

### Implemented and Tested
- Monorepo setup using npm workspaces (`frontend/` and `backend/`) running together with `concurrently`.
- Express 5 server with `GET /api/health` returning `{"status":"ok"}`.
- Zod-validated environment configuration (`PORT`, `NODE_ENV`, `CORS_ORIGIN`).
- Request logging, configurable CORS, 404 handler, and centralized error handler.
- Socket.IO server attached to the HTTP server (accepts connections and logs connect/disconnect events; no match rooms or custom events yet).
- React Router navigation between Home (`/`), Match Centre (`/matches/:matchId`), and 404 fallback.
- Frontend live check against `GET /api/health` displayed in the navbar and footer.
- Client-side match listing filter (`All`, `Upcoming`, `Recent`) on the Home page.
- Client-side Match Centre tab switcher (`Commentary`, `Predictions`, `Leaderboard`, `Fan Chat`, `Ask the Match`).
- Client-side commentary filter tabs (`All`, `Boundaries`, `Wickets`).
- Local optimized **WebP** cricket photographs with `object-cover` sizing and automatic image fallback (`SafeImage`).
- Mobile drawer navigation and bottom navigation bar (`Home`, `Centre`, `Matches`).

### Static UI Previews (Not Connected to Backend)
- Featured match score (`IND vs AUS` 3rd T20I demo snapshot).
- Upcoming fixtures and recent results cards.
- Match Centre scoreboard, batter/bowler crease line, and last six balls.
- Ball-by-ball commentary entries.
- Predictions panel with sample percentages (no voting/submission).
- Leaderboard panel with sample player rows.
- Fan Chat preview thread (input disabled).
- Ask the Match panel with sample prompts (input disabled).

### Not Yet Implemented (Planned for Future Stages)
- PostgreSQL database and Prisma ORM schema/migrations.
- User authentication and authorization (JWT + bcrypt).
- Live/simulated cricket scoring engine and realtime Socket.IO events.
- Interactive prediction submission and scoring engine.
- Realtime persistent fan chat rooms.
- Gemini API integration for **Ask the Match** Q&A.

## 4. Technology Stack Actually Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, JavaScript (ES Modules), Tailwind CSS 4 (`@tailwindcss/vite`), React Router 7, Lucide React |
| **Backend** | Node.js (v24), Express 5, JavaScript (ES Modules), Socket.IO 4, Zod 3, cors, dotenv |
| **Tooling** | npm workspaces, `concurrently` (dev script), `node --watch` (backend reload) |
| **Language** | JavaScript only (no TypeScript) |

> Planned for later stages (not installed yet): PostgreSQL, Prisma, JWT, bcrypt, Gemini API.

## 5. Project Folder Structure

```text
krikbuzz-live/
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── package.json
├── package-lock.json
├── README.md
├── backend/
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/
│       │   └── env.js
│       ├── controllers/
│       │   └── healthController.js
│       ├── middleware/
│       │   ├── errorHandler.js
│       │   ├── notFound.js
│       │   └── requestLogger.js
│       ├── routes/
│       │   ├── healthRoutes.js
│       │   └── index.js
│       ├── services/
│       │   └── .gitkeep
│       ├── socket/
│       │   └── index.js
│       └── utils/
│           └── .gitkeep
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── assets/
        │   └── images/
        │       ├── cricket-ball.webp
        │       ├── hero-stadium.webp
        │       ├── match-wankhede.webp
        │       └── stadium-mcg.webp
        ├── components/
        │   ├── BrandMark.jsx
        │   ├── Footer.jsx
        │   ├── MatchCard.jsx
        │   ├── MobileBottomNav.jsx
        │   ├── Navbar.jsx
        │   ├── SafeImage.jsx
        │   ├── TeamCrest.jsx
        │   └── match/
        │       ├── AskMatchPanel.jsx
        │       ├── CommentaryPanel.jsx
        │       ├── FanChatPanel.jsx
        │       ├── LeaderboardPanel.jsx
        │       ├── PredictionsPanel.jsx
        │       └── ScoreboardHeader.jsx
        ├── hooks/
        │   └── useBackendHealth.js
        ├── layouts/
        │   └── MainLayout.jsx
        ├── pages/
        │   ├── HomePage.jsx
        │   ├── MatchCentrePage.jsx
        │   └── NotFoundPage.jsx
        ├── services/
        │   ├── api.js
        │   └── previewMatches.js
        └── styles/
            └── index.css
```

## 6. Screens and UI Details

- **Palette:** Warm cream (`#F7F5EF`), white surfaces (`#FFFFFF`), cricket green (`#153D32` / `#0D2922`), electric lime (`#B7E34A`), coral (`#FF713D`) for wickets, amber (`#F2B544`) for equations/fixtures, and navy (`#192C46`) for Ask the Match.
- **Typography:** `Barlow Condensed` (scores/headings), `Plus Jakarta Sans` (body/UI), `JetBrains Mono` (overs, rates, tabular metrics).
- **Home Page (`/`):**
  - Full-width hero featuring a real Lord's Cricket Ground photograph.
  - Featured demo match card (`IND vs AUS` 3rd T20I) paired with a Wankhede Stadium night photo.
  - Filterable match preview grid (`All`, `Upcoming`, `Recent`).
  - Minimal footer with live API health indicator and photo attributions.
- **Match Centre (`/matches/:matchId`):**
  - Compact match switcher across all preview fixtures.
  - Cricket-green scoreboard header (teams, runs/wickets, overs, CRR/RRR, target line, last six balls, batter/bowler summary).
  - Clean single-panel tab bar (`Commentary`, `Predictions`, `Leaderboard`, `Fan Chat`, `Ask the Match`).
  - Desktop side card showing match venue photograph and toss info.

### Image Attributions (Wikimedia Commons, converted locally to WebP)
- `hero-stadium.webp` — *Lord's Cricket Ground.jpg* by Shryta234 (`CC BY-SA 4.0`, cropped)
- `match-wankhede.webp` — *Wankhede stadium.jpg* by Manas46951 (`CC BY-SA 4.0`)
- `stadium-mcg.webp` — *Melbourne Cricket Ground, west remote view 20230219 1.jpg* by DXR (`CC BY-SA 4.0`)
- `cricket-ball.webp` — *Cricket ball on grass.jpg* by Matthew Bowden, www.digitallyrefreshing.com (`Attribution`)

## 7. Installation Instructions

Prerequisites: **Node.js 20+** (tested on `v24.19.0`) and **npm**.

```bash
git clone https://github.com/Pooja-1109/Krikbuzz-Live.git
cd Krikbuzz-Live
npm install
```

> On Windows PowerShell where script execution policy blocks `npm.ps1`, use `npm.cmd` (e.g., `npm.cmd install`, `npm.cmd run dev`, `npm.cmd run build`).

## 8. Environment Configuration

Copy `.env.example` to `.env` if you want to customize defaults:

```bash
cp .env.example .env
```

Variables defined in `.env.example`:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `5000` | Port for the Express + Socket.IO backend |
| `NODE_ENV` | `development` | Runtime mode (`development`, `production`, `test`) |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed frontend origin(s), comma-separated |
| `VITE_API_URL` | *(empty)* | Optional frontend API base override (leave blank in dev to use Vite `/api` proxy) |
| `DATABASE_URL` | *(commented)* | Reserved for PostgreSQL / Prisma in future stages |
| `JWT_SECRET` | *(commented)* | Reserved for authentication in future stages |
| `GEMINI_API_KEY` | *(commented)* | Reserved for Gemini AI Q&A in future stages |

## 9. How to Run Frontend and Backend

Run both servers together:

```bash
npm run dev
```

Or run individually:

```bash
npm run dev:backend   # http://localhost:5000
npm run dev:frontend  # http://localhost:5173
```

Build the frontend for production:

```bash
npm run build
```

Run the backend in standard mode:

```bash
npm start
```

## 10. API Endpoints Currently Implemented

| Method | Endpoint | Response | Status |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | `{"status":"ok"}` | Implemented & tested |
| `GET` | `/socket.io/?EIO=4&transport=polling` | Socket.IO Engine.IO handshake | Foundation ready & tested |
| `*` | Unknown `/api/*` route | `404` JSON error body | Implemented & tested |

## 11. Current Development Status

**Stage 1 Complete:** Foundation, simplified responsive UI with real licensed cricket images, Express + Socket.IO skeleton, health endpoint, and project documentation.

## 12. Features Planned for Future Stages

1. PostgreSQL + Prisma schema (matches, innings, balls, users, predictions, chat messages).
2. User registration/login using JWT + bcrypt.
3. Live ball-by-ball match simulation engine broadcasting via Socket.IO rooms.
4. Interactive over/match predictions and live leaderboard scoring.
5. Realtime fan chat with validation and persistence.
6. **Ask the Match** powered by the Gemini API using live match context.

## 13. Testing and Verification Results

Verified on **Node.js `v24.19.0`** (Windows):

| Check | Result |
| :--- | :--- |
| `npm.cmd run build` | Passed (`vite v6.4.6`, built in `2.92s`, CSS `32.27 kB`, JS `305.47 kB`) |
| `GET http://localhost:5000/api/health` | `200 OK` — `{"status":"ok"}` |
| `GET http://localhost:5000/api/missing` | `404 Not Found` (central 404 handler verified) |
| `GET http://localhost:5000/socket.io/?EIO=4&transport=polling` | `200 OK` (Socket.IO handshake verified) |
| `vite preview` route `/` | `200 OK` |
| `vite preview` route `/matches/ind-aus-3rd-t20i` | `200 OK` |
| `vite preview` route `/matches/eng-sa-1st-t20i` | `200 OK` |
| Local WebP assets served from `dist/assets/` | All 4 returned `200 image/webp` |
| TypeScript check | `0` `.ts`/`.tsx`/`tsconfig` files in repository |
| Secret scan | No API keys, passwords, or database URLs committed |
| Automated browser visual / console check | **Not executed** — Chrome remote debugging was unavailable in this environment (`DevToolsActivePort` not found). Manual browser inspection at `375px`, `768px`, and `1440px` is recommended. |

## 14. AI Tools Usage Disclosure

AI-assisted coding tools (Antigravity / Gemini) were used during Stage 1 to help scaffold the monorepo, draft React/Tailwind UI components, configure Express + Socket.IO boilerplate, source license-checked Wikimedia Commons image references, and write/refine documentation. All code uses plain ES-module JavaScript and was structured for readability, review, and technical interview explanation.
