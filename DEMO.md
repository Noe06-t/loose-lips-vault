# Hackathon demo prep

Working notes for the submission video, description and screenshots. See roadmap.md §21 for the
pitch line and the four things the jury should see.

## Pitch line

> LOOSE LIPS — Every day, someone anonymously locks a secret in a vault and picks the code.
> Reddit has 90 seconds to crack it. Those who do get to read it, and the debate starts in the
> comments.

## Demo video script (30-60s)

Target: 45 seconds. Record at 375px-equivalent mobile width to match the real Reddit feed
experience; capture on Home/Puzzle first (loop 1), then the community layer (loop 2).

| Time | Beat | Shot |
|---|---|---|
| 0:00-0:05 | Hook | Splash card in a Reddit feed: "Vault #N - Today's ??? - Crack the Vault" |
| 0:05-0:20 | Core loop | Open the vault, type a 5-character guess on the keypad, show correct/misplaced/absent feedback on two guesses, then the winning guess |
| 0:20-0:30 | Payoff | 3D chest opening cinematic, score counting up, the anonymous secret card revealing with its category |
| 0:30-0:40 | Community | Scroll the comment thread under the revealed secret: reactions, a like, the VOICES leaderboard tab |
| 0:40-0:48 | Breadth | Quick cut: Fill a Vault submission flow, then the moderation queue approving a pending vault |
| 0:48-0:52 | Close | Logo card with the pitch line as text overlay |

## Screenshots to capture

1. Splash card as it appears in a subreddit feed (proves it's a native Reddit post, not just an
   app).
2. Puzzle screen mid-guess, showing correct/misplaced/absent feedback colors clearly.
3. The chest-opening cinematic at its peak (lid open, particles).
4. The revealed secret card with its category title and the comment thread open beneath it.
5. A leaderboard screen, ideally the VOICES tab with a real username in the "YOU" row.
6. The Fill a Vault submission wizard (preview step, showing the anonymous confession card).
7. The moderation queue screen with a pending vault and its approve/reject/ban-author actions.

## Written description (for the submission form)

LOOSE LIPS is a daily word-lock game for Reddit: one sealed vault per day, one shared secret
confession, one 5-character code the whole subreddit races to crack together. Guessing uses
Wordle-style per-character feedback; cracking the vault reveals the anonymous secret and opens a
moderated discussion thread with reactions, likes and a "Voices" leaderboard. Players can submit
their own secrets ("Fill a Vault") for moderator review, keeping the game community-fed without
ever exposing an author's identity, even to moderators. Built entirely on Devvit Web with React,
Three.js and Redis.

## Notes

- No actual video file is produced here; this is the script/shot list for whoever records it.
- Recording requires a live playtest (`npm run login` then `npm run dev`), which was intentionally
  left for the user to run — see README.md "Running it yourself".
