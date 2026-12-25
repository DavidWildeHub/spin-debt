# Spin Debt · build plan · 2026-12-24

## Goal
You roll down a street, jump the stacks in the way, and cancel the spin they lend you before you land. One screen, no menu, playable the moment it opens. The number you chase is stacks in a row.

## The rule everything hangs on
Everything on the street lends you spin. (Proposal P1 in the handoff.)

| What happens at a stack | Result | Streak |
|---|---|---|
| You clear it | Nothing owed | +1 |
| You touch it in the air | It bursts, pops you up, and spins your board the way its arrow points | see below |
| … you tap back or stomp before the board has spun it off | Cancelled | stays |
| … you catch the board and pay it yourself | You whip round, for points | stays |
| … you leave it to the board | You land and roll on | back to 0 |
| … you still owe at the ground | Broke: a slam | back to 0 |
| You roll into it | Broke: a slam | back to 0 |

A slam is the lab's 1.15 s tumble, then you are rolling again. Lending uses the same line of code as a □ tap, so no trick rule changes.

### Measured on the real rules (`node stack-model.js`)
| stack | tall | long | time you can jump and clear it | air left after touching it |
|---|---|---|---|---|
| low | 1.0 m | 1.2 m | 0.99 s | 0.85–1.30 s |
| long | 1.4 m | 4.5 m | 0.63 s | 0.85–1.30 s |
| wall | 3.4 m | 1.2 m | never | 0.85–1.30 s |

- A loan of 3 half turns, left alone, is spun off in 0.79 s. That is the time to tap back: two taps at 0.25 s, one at 0.40 s.
- Showing off: a 360 Flip started 0.1 s before touching a stack on the way down slams you. Two taps back land it. Four taps back slam you again.
- Taking the loan: catch it 0.1 s after the touch and it turns you 450°, for 891 points.
- Made-up players over 1,200 stacks: perfect jumps and no cancelling never got past 2 in a row. Cancelling 0.35 s after each touch got 800, or 187 with jumps about 0.2 s off. Whether it is fun is for the user's hands.

## Pinned facts
- Plain JavaScript and WebGL 2, no library, no build step. Opens straight from the folder in Chrome on Windows.
- The rules run 120 steps a second; the same inputs give the same result. No clock and no `Math.random` in `rules.js`.
- Rolling speed 13 m/s. Flat jump: 1.32 s, 3.06 m up, 17.1 m along. Kicker: 1.82 s. Big ramp: 2.49 s.
- Input: DualShock through the browser, keyboard, touch.
- Look: turquoise, ocean blue, magenta and yellow, ink outlines, pixel and marker lettering. Yellow = the board pays, magenta = you pay.

## Constraints and non-goals
- No change to the trick rules or their default values. The 21 tests stay as they are: they hold the cancelling the user likes.
- No menu, levels, editor, steering, rails, manuals or walking. It is one screen and one street.
- No art pass, music or models. Stacks are plain crates with an arrow, because their sizes will change.
- No Godot port, and nothing from the GROUNDSWELL repo.
- No modules, `fetch()`, library or build step. The page has to open from the folder.

## Tuning harness (already there)
- A row in `KEYS`, at the top of `rules.js`, is a slider in the Tuning panel. Rules read `T['key']` when they use it, so it works mid-air.
- The checkpoint is the defaults in `rules.js`. Reset all returns to them. Copy values gives text to paste back to Claude.
- Sliders are remembered in the browser. After changing a default, raise the number in `SAVE` in `game.js`. Without that the old value is used and nothing says so.

## Current phase: the loop
1. **Put stacks on the street.** In `rules.js` add a course `street`, 170 m long, and make it the default: kicker `[100, 6, 1.7, 12]`, and stacks `b`, each `[front, length, height, arrow x, arrow y]`: `[30, 1.2, 1.0, 1, 0]`, `[70, 4.5, 1.4, -1, 0]`, `[150, 1.2, 3.4, 0, -1]`. Add `stackAt(z)`, built like `ramps(z)`, which also gives each stack an id (lap and index). Draw them in `scene()`, arrow on the front and top, the wall in magenta.
   - **Verify:** three stacks and a ramp go by every 13 s, and you roll through the stacks.
   - **If it fails:** stacks on the first lap only means the lap offset is missing; `ramps(z)` has it, as `k`. Don't list the stacks lap by lap: the streak needs the ids.
2. **Rolling into one slams you.** In `step()`, while riding: a stack under `z` whose id is not in `s.gone` slams you with the reason "Hit a stack", and its id goes into `s.gone`. Split the slam out of `land()` so both use it.
   - **Verify:** don't jump. You tumble, get up and roll on.
   - **If it fails:** slamming again on getting up means the id was not stored at the hit. Don't move the skater forward instead; that shifts every stack after it.
3. **Touching one in the air lends spin.** Move `clip()` from `stack-model.js` into `rules.js`. A touch is `z` inside the stack and `y` below its top. Add `stack.turns`, `stack.rolls` and `stack.pop` to `KEYS`, and `loan` and `gone` to `newRun()`.
   - **Verify:** jump late at the low stack. It bursts, the board spins the arrow's way, and the bar fills yellow with turquoise to spare.
   - **If it fails:** a board that spins up endlessly means the same stack lends on every step: store its id. Don't shrink the touch to a band near the top; at jump speed that is 0.06 s wide.
4. **Cancel it, or lose the streak.** Move in `settle()` and `stepsLeft()`, and call `settle()` at the end of `step()`. Add `streak` and `bestStreak`, scored by the table above.
   - **Verify:** touch a stack and tap back: the streak stays. Touch one and do nothing: it goes to 0 and you are still rolling.
   - **If it fails:** a streak lost although you tapped back means a leftover sliver counted as the board's work; `settle()` accepts half a step or less. Don't end the loan on the first tap back: one tap would then cancel any loan.
   - **It is playable from here.** Hand it to the user before going on.
5. **Say it on screen.** Streak where the points are, best streak under it. "Clipped" and "Cancelled" through `call()`. Beside the bar, the arrow to tap and how many times: `Math.max(1, Math.round(stepsLeft(s)))`.
   - **Verify:** the user can tell which way to tap without opening Rules.
   - **If it fails:** move the arrow closer to the board before making it bigger; eyes are on the board.
6. **Put rolling speed on a slider.** `SPEED` becomes `T['roll.speed']`, 13 by default, in `rules.js` and `game.js`.
   - **Verify:** move it mid-roll and the street speeds up at once. The tests still pass.
   - **If it fails:** a wrong turquoise bar means `etaOf()` still uses the old constant.
7. **Let the demo play the game.** `drive()` jumps on a timer. Make it jump each stack, touch the wall and tap back.
   - **Verify:** open the page, touch nothing for 20 s, and see one cleared, one touched, one cancelled.
   - **If it fails:** a demo that slams at the first stack is still on the timer.
8. **Lock it.** One recorded air in `tests.js` for each row of the table. Delete `stack-model.js`.
   - **Verify:** `tests.html` is all green and the 21 old tests are unchanged.
   - **If it fails:** an old test that moved means step 3 or 4 changed a trick rule. Find that; don't update the recording.

## Exposed values
| value | start | sweep | from | what it changes |
|---|---|---|---|---|
| `stack.turns` | 3 half turns | 1–6 | model | More: longer to answer, more taps. From 4 up the board can't finish it alone after a touch on the way down |
| `stack.rolls` | 2 | 1–3 | model | The same, for up and down arrows (0.84 s at 2) |
| `stack.pop` | 6 m/s | 3–8 | model | More: floatier, with time to fix it. At 3 there can be 0.43 s left |
| `roll.speed` | 13 m/s | 10–18 | trick lab | Faster: stacks come sooner and jumps carry further, in the same air time |

## Exit criterion
You roll for two minutes, touch the wall on purpose and cancel it three times running, and can say in one sentence what is still wrong with the touch.

## If it overruns
Stop after step 4 and play it with the bar and words that exist. If a stack has to go, drop the long one: the wall is what brings cancelling into every lap.

## Later phases
- Feel: freeze, shake, burst, sound and rumble for the touch and the cancel, each on a slider.
- More street: patterns picked from a seed, closer together as the streak grows.
- Look: the stacks become things you'd find on a street.
- Home: stay a page or move to Godot, once the loop has been played and kept.

## Open questions (the user)
Before building:
1. Which cancel feels good: tapping back, the stomp, or both? The wall gets built around it.
2. P1 to P4 in the handoff, if the prompt didn't answer them.

After step 4:
1. When you touch a stack, do you know which way to tap in time?
2. Does a cancelled touch feel like a save or like a mistake?
3. Is one stack a lap that you can't clear fair?

## Optional extensions
- Raised street: you land sooner, so you owe sooner. Costs a second kind of ground, with drops at its end.
- Hold the board before a stack and it can't be kicked. Buys a safe way past; costs cancelling some of its importance.
- One street a day from the date. Buys a score to compare; needs the seeded patterns first.

## Near neighbours (searched 2026-12-24)
- **OlliOlli World** (Roll7, 2022): rolls by itself, tricks on the stick; crashes come mostly from obstacles, and it has checkpoints.
- **Stardust Skate** (March 2025, $2.99, 98% of 300 Steam reviews positive on 2026-11-06): an endless skate runner. Its page doesn't say what a hit does.
- Not found: a runner whose obstacles hand you spin to cancel. That was a handful of searches, not proof.
- The name: no game called Spin Debt turned up. Debt and spin together bring up slot-machine games (Lucky Debt, House of Debt), which matters if this gets a store page.
