# Split n Steal

Split n Steal is a full-stack negotiation game inspired by the classic split-or-steal dilemma. You bargain with an AI opponent each round, then choose whether to cooperate or betray. The project ships as a Node/Express API plus a Vite/React UI, organized as an npm workspaces monorepo with a single root node_modules.

## Highlights

- Real-time negotiation loop with AI-generated replies (Gemini) and deterministic fallback when no key is provided.
- Multiple rounds, trust shifts, powerups, and a final summary ledger.
- Stylized cyber-terminal UI with custom scroll behavior and status indicators.
- Simple REST API and in-memory session storage for fast local play.

## Project structure

```
backend/   # Express API, game logic, LLM client, session store
frontend/  # Vite + React UI
```

## Prerequisites

- Node.js 18+ (20 recommended)
- npm 9+

## Setup

1. Install dependencies from the repo root:

```
npm install
```

## Development

- Backend dev server:

```
npm run dev:backend
```

- Frontend dev server:

```
npm run dev:frontend
```

## Production build

- Frontend build:

```
npm run build:frontend
```

- Backend start:

```
npm run start:backend
```

## Environment variables

Backend (optional defaults provided):

- PORT
- FRONTEND_ORIGIN (comma-separated list, default http://localhost:5173)
- ALLOW_VERCEL_PREVIEW_ORIGINS (true/false)
- SESSION_TTL_MINUTES
- GEMINI_MODEL
- GEMINI_TIMEOUT_MS
- GEMINI_API_KEY

Frontend:

- VITE_API_BASE_URL (default http://localhost:8787)
- VITE_API_TIMEOUT_MS
