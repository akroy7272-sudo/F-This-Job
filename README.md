# FUCK THIS JOB(TM)

A retro-internet corporate survival playground built with the Next.js App Router.

## Experiences

- Homepage with a CSS-drawn CRT, live local clock, daily challenge, achievements, and shareable survival report
- Boss Battle with three manager personalities, progressive scenarios, four response tones, reactions, and points
- Rage Room with click and pointer-drag destruction, combos, optional synthesized sound, and a resettable board
- Bitching Booth backed by a server-side OpenAI route; rants are not stored by this app
- Resign Simulator with five editable letter modes, clipboard support, and a shareable exit certificate
- Responsive navigation, persistent local rage points, action counts, and sound preference

Rage points and challenge progress are stored in the visitor's browser only. There are no accounts or analytics in this project.

## Requirements

- Node.js 20.9+
- npm
- An OpenAI API key for live Bitching Booth responses

## Run locally

```bash
npm install
```

Create `.env.local` with:

```env
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4.1-mini
```

Then start the development server:

```bash
npm run dev
```

Open http://localhost:3000. The other experiences work without an API key; the booth displays a setup message until one is configured. Never put the key in a `NEXT_PUBLIC_` variable or commit `.env.local`.

## Vent privacy

The rant is sent to the server route and then to the configured OpenAI API for a response. This app does not intentionally persist or log the rant. The configured AI provider may process requests under its own terms and retention policies, so do not submit confidential company information, names, credentials, or personal data.

## Before public deployment

- The route currently includes a small in-memory limit of 10 requests per client per 10 minutes. This is a local safeguard, not production-grade distributed rate limiting: serverless instances do not share memory. Replace it with a shared store/provider (for example, Redis-backed rate limiting) and verify trusted proxy IP headers before public launch.
- Add an appropriate privacy notice and terms that describe OpenAI processing.
- Configure request monitoring, abuse controls, and an infrastructure-level body-size limit.
- Set the real production metadata URL in `app/layout.tsx` when the domain is known.
- Test the chosen hosting platform's forwarded-IP behavior and OpenAI key configuration.

## Deploy to Vercel

Import the repository, add `OPENAI_API_KEY` and optionally `OPENAI_MODEL` as server environment variables, then deploy. Add distributed rate limiting before directing public traffic to the vent endpoint.