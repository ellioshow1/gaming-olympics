# Gaming Olympics

A live page for an 8-player games night: a money draft, scoreboard, schedule and game guides.

Everyone opens the same link and sees changes as they happen. Only someone with a control link can change anything.

- **Host link** runs everything: captains, budget, scores and schedule.
- **Captain links** can only pick players on that captain's turn and rename their team.
- Add `?room=practice` to the address for a separate practice copy.

## How it works

- Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages.
- `data.js` holds the players, ratings, schedule and game guides. `rules.js` holds the draft and scoring rules.
- Live updates travel through two public MQTT brokers as small signed messages. The page ignores anything without a valid signature. Messages hold player numbers and scores, plus any custom team names.
- Every device remembers the last state it saw and sends it back if a broker forgets it.
- `state.json` is an optional saved starting point.

Control links are never stored in this repository.
