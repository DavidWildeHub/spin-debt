# Spin Debt

A very simple skate game in one web page. The street rolls by on its own, you jump what is in the way, and cancelling spin is the heart of it.

Start with `HANDOFF-spin-debt.md`, then "Current phase" in `PLAN-spin-debt.md`.

## Code
- Every rule is in `rules.js`. It never draws, plays a sound or reads a button. Same inputs, same result: no clock, no `Math.random`.
- `draw.js` draws. `game.js` is the rider, street, HUD, input, sound and panels.
- Plain `<script>` tags. No modules, `fetch()`, library or build step: the page has to open from the folder.
- A number someone would change by feel goes in `KEYS`, which makes its slider. After changing a default, raise the number in `SAVE` in `game.js`.
- Run the tests before and after a change: `tests.html` in Chrome, or `node tests.js`. A recorded air that changes means the feel changed. Update one only when that was the point, and say so.

## Working with the user
Carried over from GROUNDSWELL, where these were the user's rules:
- Only the user answers playtest questions. Never guess them.
- Plays on a DualShock. The right thumb gets one job at a time.
- In menus: Circle is back, the D-pad moves, Cross selects.
- Commit when asked. Never push.
- Commands go in a code block, with the folder they run in and full paths.
- Reports are short: current state, design, what changed, tuning table, open playtest questions.
- No notes that have gone stale: rewrite the handoff instead of adding to it.
