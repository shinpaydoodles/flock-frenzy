# Placement scoring verification

The scorer, round board, and final standings are shared by both builds. The test target adds solo and CPU practice. Verification used Node’s test runner and desktop Chrome. Camera tests supplied poses at the inference boundary or used Chrome’s fake camera to load the bundled tracking model.

## Known-answer match

The browser selected four seats and entered through Ready check. Seed 102 drew Rice Peck, Egg on a Spoon, and Egg Toss Doubles. A–D correspond to P1–P4. The test retried the interrupted first round, tapped actual grains, pressed each seat’s assigned key in the race, and won the doubles tiebreak for Amber.

| Game | A | B | C | D |
|---|---:|---:|---:|---:|
| Rice Peck, raw grains | 8 | 3 | 2 | 1 |
| Rice Peck, running points | 10 | 9 | 8 | 7 |
| Egg on a Spoon, running points | 17 | 17 | 17 | 17 |
| Doubles, points earned | +10 | +10 | +9 | +9 |
| Final total | 27 | 27 | 26 | 26 |
| Overall place | 1st | 1st | 3rd | 3rd |

## Checks and evidence

| Status | Area | Test and observation |
|---|---|---|
| Passed | Scoring and precision | `core.test.ts`, `game.test.ts`, `golden.test.ts`. All ten raw comparators were exercised, including minimum census error, different finish times displayed to the same hundredth, and unfinished canoe gate/distance ranking. Exact six-seat individual awards sum to 45. Each teammate receives their full award. |
| Passed | Ties | The Golden Grain unit suite covered separate placement groups, six-way ties, false starts, repeat presses, team aggregation, and exhausted final cues. `session-flow.mjs` resolved a tie for second to +9/+8 through input. `ranking-flow.mjs` held a key through cues and finished an unresolved tie at +8.5 each. Both four-seat rounds distributed 34 points. A tied team draw pays +9.5 per teammate. |
| Passed | Round boards and sessions | `ranking-flow.mjs` played the match above and standalone rounds at every count. All six rows and the advance button fit inside 667 × 375 CSS pixels. With reduced motion and muted sound, scoring produced no sound effects. Hiding the tab, reopening Settings and advancing the clock three minutes preserved the board. Leaving removed the score animation. `session-flow.mjs` checked double Continue, carryover, reset, archived standings, group changes, and standalone isolation. |
| Passed | Draw and match flow | `core.test.ts` and `golden.test.ts` checked eligible pools, refill boundaries, seeded schedules and all six openers for each count. `draw-flow.mjs` launched all six openers through both Camera and Touch / keys. `browser.mjs` exercised 57 rounds across all counts, both team formats, lineup choices, and rematches. |
| Passed | Camera and host, simulated | `camera-flow.mjs` scored six independent head-only pecks, recovered a lost seat, and resumed the same round. `host-flow.mjs` exercised edge-seat selection, rejected a foreign hand, lowered the cursor hand after starting, advanced a results board with a sustained dwell, changed host, and checked doubles role verification and physical-button fallback using browser input. |
| Passed | Audio | `opening.mjs` exercised fresh Play, muted Play and blocked playback recovery. `session-flow.mjs` observed the lobby, gameplay and Golden Grain loops, results ducking, visibility suspend/resume and a single active music source across rematches. In Barnyard Band Battle the background gain fell silent, chart sound effects played, and muting suppressed them. |
| Passed | Test-server CPU flow | `cpu-session.mjs` completed all ten standalones, both doubles finales, forced ties, score carryover and reset through the test build. |
| Unverified | Physical hardware | Real iPhone Safari audio, a physical webcam playtest, six simultaneous people on camera, and real edge-seat gesture control require on-device playtests. Browser viewport and landmark fixtures cover software behavior. |

In a developer checkout with the local-only test suite, run `npm test`, `npm run build`, and `npm run test:release` to reproduce the unit and HTTPS browser checks. Build the test target with `npm run build:test`, serve `dist-test/`, and set `BASE_URL` to that origin for `node tests/cpu-session.mjs`.
