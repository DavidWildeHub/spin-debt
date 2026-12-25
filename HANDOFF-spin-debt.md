# Handoff · Spin Debt, the game · 2026-12-24
Type: code

## Goal
A very simple skate game grown from the Spin Debt trick lab. The street rolls by on its own, you jump what is in the way, and cancelling spin is the heart of it.

## State
- The trick lab is built and the user has played it: https://claude.ai/artifact/2LN3XEDrUTGgj65artkigj
- The `spin-debt` folder (from `spin-debt-starter.zip`) is that lab, split into files. Its rules match the played page exactly (960,000 steps compared) and 21 tests hold them.
- One change to the look: in narrow windows the bar, the trick words and the controller message no longer cover each other.
- There are no obstacles yet. The rule for them is only a model (`stack-model.js`), run on the real rules and never played.
- DualShock support was rebuilt and tested with simulated pads. On the real pad: (unverified).

## This session
- Asked for a fresh take on Tony Hawk flips, □ flip and ○ grab: became Spin Debt and the lab.
- "its not recognizing my dualshock controller": pad reading rebuilt.
- "this is like its own game", "very simple", "you jump over obstacles", "the cancelling feels really good": became this starter.

## Decisions
The user's:
- D1 It is its own game, apart from GROUNDSWELL — the user's call; nothing is shared with that repo.
- D2 Very simple: rolling is automatic, you jump obstacles — the user's words.
- D3 □ flips, ○ grabs, R2 or ✕ jumps, one job for the right thumb at a time — the user's buttons and standing pad rule.
- D4 Cancelling stays exactly as it is — it is what the user likes; `tests.js` fails if it changes.

Claude's proposals. The next-session prompt carries the user's answers; ask about any without one:
- P1 Touching a stack in the air lends your board spin, and you cancel it — with plain obstacles, a player who jumps cleanly never has anything to cancel.
- P2 One stack per lap is taller than the jump — so cancelling comes up every lap, for everyone.
- P3 A slam costs your streak and you keep rolling — in GROUNDSWELL the user didn't want forced restarts.
- P4 It stays a web page until the loop is fun, then Godot is decided — it plays today, and `rules.js` carries over.
- P5 No trick rule is added or removed before the loop is played — nine catches and "very simple" pull against each other, and playing settles it.

## Open items
- [ ] Build steps 1 to 4 of `PLAN-spin-debt.md`: stacks, the loan, cancel or lose the streak. Needs P1 to P4.
- [ ] Ask which cancel the user means: tapping back, the stomp, or both.
- [ ] Ask whether the real DualShock works, in the claude.ai page and from the folder.
- [ ] A long line of trick words can still wrap up over the bar in a narrow window.

## Dead ends
- Counting only a touch near a stack's top as a clip — at jump speed half a metre passes in 0.06 s. Any touch in the air counts.
- A multiplier step for every catch — mashing ○ raised it without limit. Each catch counts once per air.
- Letting a throw queue more than 420° of roll — it started back flips nobody asked for.
- Reading only the first controller, with one button layout — missed the DualShock.
- `type="module"` and `fetch()` — Chrome blocks both when the page is opened from a folder (checked).

## Code
- Project root: `C:\game dev\spin-debt`
- Run, in Git Bash:
```bash
cd "/c/game dev/spin-debt"
start chrome "C:\game dev\spin-debt\index.html"
```
- Verify: last result 21 passed, 0 failed (2026-12-24). `node tests.js` does the same where Node is installed.
```bash
cd "/c/game dev/spin-debt"
start chrome "C:\game dev\spin-debt\tests.html"
```
- Map:
  - tuning values: `rules.js` › `KEYS`
  - street and ramps: `rules.js` › `COURSES`, `ramps()`; drawn in `game.js` › `scene()`
  - borrow, cancel, stomp: `rules.js` › `kick()`
  - catch, throw, land: `rules.js` › `grab()`, `letGo()`, `land()`
  - the bar: `rules.js` › `owed()`, `etaOf()`; `game.js` › `meterAt()`
  - sound, freeze, shake, rumble: `game.js` › `on()`
  - pad, keys, touch: `game.js` › `pads()`, `readPad()`, `aim()`
  - demo rider: `game.js` › `drive()`
  - rider poses: `game.js` › `POSE`, `rider()`; meshes and shaders: `draw.js`
  - stack rule to move in: `stack-model.js` › `clip()`, `settle()`
