# Gaming Olympics

A live page for an 8-player games night: money drafts, swapping duos, a personal medal table, a schedule and setup guides.

Everyone opens the same link and sees changes as they happen. Only someone with a control link can change anything.

- **Host link** runs everything: captains, budgets, results and schedule.
- **Player links** let one person pick in a draft they captain, or pick a partner in a bonus bracket, on their turn.
- Add `?room=practice` to the address for a separate practice copy.

## How it works

- Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages.
- Bonus events have a type: finishing order, partner bracket, 4v4 draft or three-game tally.
- `data.js` holds the players, prices, events and schedule. `rules.js` holds the draft and scoring rules.
- Live updates travel through two public MQTT brokers as small signed messages. The page ignores anything without a valid signature. Messages hold player numbers and results.
- Every device remembers the last state it saw and sends it back if a broker forgets it.
- Raise the `?v=` number in `index.html` (and in `app.js` for the vault) after a change, so browsers fetch the new files.
- `state.json` is an optional saved starting point.
- Game artwork loads from the publishers' store pages and is not stored here.

`vault.bin` holds the group's photos and quotes, encrypted with AES-GCM. The passcode and control links are never stored in this repository.
