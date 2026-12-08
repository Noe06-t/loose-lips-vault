# LOOSE LIPS

A daily word-lock game for Reddit, built on Devvit Web. Each day the subreddit publishes one
sealed vault: a 5-character secret code guarded by an anonymous confession. Crack the code
(Wordle-style feedback: correct / misplaced / absent) before your guesses or the timer run out,
and the vault opens to reveal the secret, its category, and the community discussion around it.

## Gameplay loop

- One vault per day, one attempt per player, shared by the whole subreddit.
- Guess a 5-character code from a fixed alphabet; each guess returns per-character feedback.
- Cracking the vault reveals the anonymous secret behind it and opens the comment thread
  (reactions, likes, anti-spoiler filtering) for that vault.
- Players can submit their own secret ("Fill a Vault") for moderator review, and vote/comment on
  others once they have opened the vault.
- Leaderboards track today's fastest solves, all-time crackers, play streaks, and "Voices"
  (days a player's comment was liked by the community).
- A separate, timer-free "Training Vault" (3-character practice code) is always available from
  Home for players who want to warm up without affecting any leaderboard.

Full design spec and day-by-day build log: [roadmap.md](roadmap.md). Build-time decisions made
without an explicit spec answer are logged one line at a time in [DECISIONS.md](DECISIONS.md).
Third-party asset sources and licenses are in [CREDITS.md](CREDITS.md).

## Tech stack

- **Frontend**: React 19, Tailwind CSS 4, Vite, Three.js/`@react-three/fiber` (the 3D vault)
- **Backend**: Node.js 22 on Devvit Web, Hono
- **Platform**: Reddit Devvit (`@devvit/web`), Redis for all persistence
- **Language**: TypeScript throughout (strict mode, no `any`, no casts)

## Layout

- `src/client`: React UI, split between `splash.html` (fast inline feed card) and `game.html`
  (the full expanded game)
- `src/server`: Hono API routes, Devvit triggers, and all Redis-backed game/content/moderation
  logic
- `src/shared`: types and validation rules shared by client and server (rules, alphabet,
  categories, API contracts)
- `contenu/launch-content.json`: the initial set of vaults used to seed the daily rotation

See [AGENTS.md](AGENTS.md) for the full set of project conventions this codebase follows.

## Commands

- `npm run dev`: starts a Devvit playtest session (requires `npm run login` first)
- `npm run build`: builds the client and server
- `npm run test:types`: type-checks the whole project
- `npm run lint`: runs ESLint
- `npm run test:unit`: runs the unit test suite (`src/shared/rules.test.ts` and friends)
- `npm run deploy`: type-checks, lints, then uploads a new version to Reddit
- `npm run launch`: deploys, then submits the app for Reddit review/publish
- `npm run login`: logs the Devvit CLI into your Reddit account

## Running it yourself

This repository was built without ever logging into Reddit, starting a playtest, or publishing,
so those steps are left for you to run locally once you're ready:

1. `npm run login` — connects the Devvit CLI to your Reddit account.
2. `npm run dev` — starts a live playtest on a test subreddit; use this to verify the vault,
   the 3D chest, sounds, and moderation queue on a real device before publishing.
3. `npm run launch` — uploads the app and submits it for Reddit's review/publish process.
