# Project Overview - Split n Steal

Split n Steal is a full-stack negotiation game inspired by the classic split-or-steal dilemma. Players negotiate with an AI opponent, then decide whether to cooperate or betray across multiple rounds. The project combines a stylized terminal UI with a lightweight Express API and in-memory session state.

## Key Features

- Negotiation loop with AI replies and a deterministic fallback.
- Multi-round game flow with trust dynamics and round outcomes.
- Powerups that influence trust, costs, and outcomes.
- Session-based gameplay with server-side state tracking.
- Cyber-terminal UI with scrollable chat, status line, and notifications.
- Simple REST API suitable for local play or deployment.

## Gameplay Flow

1. Start game with player name, rounds, and pot size.
2. (Optional) Choose a powerup for the round.
3. Negotiate with the AI via chat.
4. Choose Split or Steal.
5. View round result and trust changes.
6. Continue until final summary.

## Core Mechanics

- Default settings: 5 rounds, $100,000 pot (configurable at game start).
- Trust starts at 50 and shifts based on outcomes and chat sentiment.
- Each negotiation message adjusts trust and a per-round chat bias used to steer AI decisions.

## Powerups

- insurance: recovers $50,000 if you split and AI steals (max 2, cost $25,000).
- trust_boost: +20 trust on use (max 2, cost $20,000).
- punishment: fines AI $100,000 on AI steal (max 1, cost $45,000).
- serum: available utility powerup (max 2, cost $15,000).
- multiplier: doubles pot for the round but reduces trust by 10 (max 2, cost $35,000).

## AI Behavior

- If a Gemini API key is configured, the backend requests a model-generated reply using the latest player message, recent chat transcript, conversation memory, trust score, AI name, and personality.
- The default model is `gemini-3.1-flash-lite`.
- If the configured Gemini model is unavailable or overloaded, the backend tries these model fallbacks in order: `gemini-3.1-flash-lite`, `gemini-3.1-flash-lite-preview`, `gemini-2.5-flash-lite`, `gemini-2.5-flash`.
- If no key is present or all Gemini requests fail, a deterministic rule-based reply is used.
- Session state records whether the last negotiation reply came from Gemini or the deterministic fallback (`aiProvider`, `aiProviderModel`, `aiProviderError`).
- Trust and chat sentiment bias the AI action probabilities.
- AI personality modes include cooperative, manipulative, and aggressive.
- A personality is chosen at game start and persists for the session.
- Personality influences the opening line and shifts the AI steal chance (aggressive raises it, cooperative lowers it).

## Tech Stack

- Frontend: React + Vite
- Backend: Node.js + Express
- Styling: Tailwind CSS utilities + custom injected styles
- AI: Google Gemini API (optional)

## Repository Structure

```
backend/   # API routes, game logic, session store, LLM client
frontend/  # UI components, game pages, API client, styles
```

## Backend Runtime Notes

- CORS is restricted to `FRONTEND_ORIGIN` and optional Vercel preview origins.
- Sessions expire after `SESSION_TTL_MINUTES` of inactivity with periodic cleanup.
- `/health` reports Gemini availability, configured model name, last successful model used, and the most recent Gemini error if one occurred.

## Backend API (Core Endpoints)

- GET /health
  - Health and AI availability status
- POST /api/game/start
  - Start a session
- GET /api/game/:sessionId/state
  - Read current state
- POST /api/game/:sessionId/powerup
  - Apply or skip a powerup
- POST /api/game/:sessionId/negotiate
  - Send a negotiation message
- POST /api/game/:sessionId/action
  - Submit Split/Steal action
- POST /api/game/:sessionId/next-round
  - Advance to the next round

## Configuration

Backend env vars (optional defaults provided):

- PORT
- FRONTEND_ORIGIN
- ALLOW_VERCEL_PREVIEW_ORIGINS
- SESSION_TTL_MINUTES
- GEMINI_MODEL
- GEMINI_TIMEOUT_MS
- GEMINI_API_KEY

Default Gemini configuration:

- `GEMINI_MODEL=gemini-3.1-flash-lite`
- The backend falls back to `gemini-3.1-flash-lite-preview`, `gemini-2.5-flash-lite`, and `gemini-2.5-flash` when needed.

Frontend env vars:

- VITE_API_BASE_URL
- VITE_API_TIMEOUT_MS

## Local Development

- Install dependencies:

```
npm install
```

- Start backend:

```
npm run dev:backend
```

- Start frontend:

```
npm run dev:frontend
```

## Notes

- Session storage is in-memory; restarting the server clears games.
- Do not commit secrets such as GEMINI_API_KEY.
