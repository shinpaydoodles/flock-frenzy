# Flock Frenzy

Flock Frenzy v1.1 is a farm arcade with adjustable 3–10-round matches for **2–6 people sharing one screen**. Race an egg balanced on a spoon, count chickens in a moving parade, or paddle a canoe in sync with a teammate. Play with a camera, one key per person, or numbered touch pads on a phone or tablet.

**[Play Flock Frenzy](https://flock-frenzy.vercel.app)** · [Run it locally](#run-it-locally) · [Game catalog](#game-catalog)

![The illustrated Flock Frenzy title screen with the Play button](docs/screenshots/title.png)

## Your first match

1. Press **Play**, choose the player count, then select **Camera**, **Phone camera**, or **Touch / keys**. On the public test build, the one-seat picker also lets you practice a specific game with simulated teammates.
2. Open **Ready Check** for a randomized match. To play a single round, open **Game Lineup**, select a card, and choose **Play this game**. Doubles need four players and trios need six.
3. Register in numbered seat order and elect a host. Each player casts a ballot by tapping a candidate, using their assigned key, or nodding when their candidate is highlighted. Confirm the choice a second time. A tied vote gets one runoff.
4. Follow the prompt for your current game and role. Once everyone is ready, the host or someone at the device can select **Start round**. Play begins after the three-beat countdown.

![Lobby showing player counts and the camera and touch control choices](docs/screenshots/lobby.png)

## Controls and camera setup

| Input | How to play |
| --- | --- |
| Keyboard | Players 1–6 use **A, S, D, J, K, L** by default. Remap keys and name each seat in Settings. |
| Touch | Tap your seat’s pad or interact with the game field. Turn a phone sideways for more space. |
| Camera | Face the screen in numbered lanes. Rice Peck uses a head dip and lift. Flap games use a raised wing. An Egg Toss catcher steers by leaning. You can rest after completing practice. |
| Host cursor | In menus, the elected host can extend their index and middle fingers on either hand, point at a button, and dwell for about 750 ms. Lowering the hand cancels a pending click. |

Camera inference runs on the device. Open the game over HTTPS or desktop localhost and allow camera access. If capture fails, choose **Use touch / keys**. For a laptop and HDMI TV, mirror or extend the display, then use **Present to TV** or **Maximize**. Choose **Camera** for the laptop webcam or **Phone camera** for an external view.

### Use a phone with an HDMI TV

Connect both devices to the same Wi-Fi with internet access. On the laptop select **Phone camera → Ready check**. Scan the two-minute QR code with the phone’s camera, open the link in Safari or Chrome and tap **Start camera**. Allow video access. The rear lens is the default. Stand the phone sideways near the TV, keep the page visible, and line up in the laptop preview. Use **Stop camera** to end sharing. For a dropped connection use **Ready check** or **New QR code** and scan again.

Share the QR link only with your group. PeerJS Cloud handles signaling and Google STUN helps discover a direct WebRTC route. Encrypted video travels between the browsers. Tracking runs on the laptop and the phone requests no microphone. A guest network that isolates devices may block pairing. Choose **Use laptop camera** or switch to touch if needed.

## Match formats and scoring

| Players | Randomized schedule |
| --- | --- |
| 2, 3 or 5 | Individual games throughout |
| 4 | Individual games, then P1/P2 versus P3/P4 in doubles |
| 6 | Individual games, then P1–P3 versus P4–P6 in trios |

Choose the number of rounds on the yard sign before Ready check. The default is three. Continue and reset use your selected length. A standalone game always lasts one round. Each format has a shuffled pool. Camera and touch use the same draw, and playing a standalone round preserves the random match history. Individual places earn **+10, +9, +8, +7, +6, +5**, using only the places occupied. In a team game every winner earns **+10** and every runner-up **+9**. An unresolved tie shares the average of the occupied awards. The round board separates the raw game result from points earned and running total. The host advances to the next round or final standings. Equal totals share the same overall rank.

**Golden Grain** settles ties within the current round. Only the players tied for a placement compete, or both original teams if a finale is drawn. Wait for the gold cue, then peck, tap, or press. An early strike forfeits that cue. After three cues, valid hits decide the order, followed by total reaction time. Any remaining tie gets one final cue. An exact tie then shares the available points.

At the final scoreboard, choose **Continue with scores** to carry points into another match, **New match · reset scores** for a fresh tally, or **Back to lobby** to return to setup. Standalone scores stay separate from the running match total.

## Game catalog

| Game | Play window | Touch and keyboard | Camera |
|---|---|---|---|
| Rice Peck | 25 s | Tap a grain or press at the scanning beak. Release to rearm. | Lean to aim and dip through a grain. Return to neutral. |
| Egg on a Spoon | 40 s maximum | Tap to advance. Rest to reduce wobble. | Flap once per step. |
| Cloud Courier | 30 s, 12 hoops | Tap to lift and coast down. | Flap to lift. |
| Chicken Census | 3 parades, 7 s to answer each | Count chickens, then tap once per chicken after the door closes. | Flap during the answer window. |
| Greedy Gull | 5 baskets, shared dives at 2.5–6 s | Tap once to bank the current pile. | Flap to bank. |
| Photo Flock | 5 shutters, 3 s per pose + 1 s reveal | Lock the scanning pose, press again to change, or use the seat selector. | Copy the mirrored example. Hold it into the shutter window. |
| Egg Toss Doubles | 8 turns of 4.5 s | Thrower taps to launch. Catcher drags the nest or holds the key to lock its sweep. Swap after turn 4. | Flap to throw, lean to catch. |
| Coop Canoe | 45 s maximum, 6 gates | Tap your assigned paddle. Pair strokes for a straight boost. | Flap your assigned side. |
| Pass the Egg | 35 s | Launcher sends, middle catches then sends, anchor catches. Fresh taps for each action. | Flap for each action. Roles rotate on delivery. |
| Barnyard Band Battle | 4 count-in beats + 32 beats at 100 BPM, then final judgment tail | Tap when the symbol reaches your instrument line. | Flap on the note. |

![Rice Peck in progress with individual lanes and numbered player pads](docs/screenshots/rice-peck.png)

## Sound and accessibility

Fupi’s *Short Plingy Loop* plays in the lobby. The original *Hayloft Hop* accompanies normal gameplay, and *Last Kernel* introduces sudden death with two accented beats. Barnyard Band Battle uses its own note chart. Settings includes separate music and effects levels, key remapping, reduced motion, a test-build tracking overlay and a rhythm timing offset. Visual cues remain available while muted.

## Run it locally

Install **Node.js 22.16 or newer** and npm, then run

```sh
git clone https://github.com/shinpaydoodles/flock-frenzy.git
cd flock-frenzy
npm ci
npm run dev
```

Open the local URL printed by Vite. To build and preview the distributable site, run

```sh
npm run build
npm run preview
```

Deploy the entire `dist/` directory to a static HTTPS host. The production Vercel project uses `npm run build` and publishes `dist/`. Keep the models and WebAssembly files with the site. The dev and build commands copy the inference runtime from the pinned MediaPipe package and verify the model checksums.

## Project guide

| Location | Responsibility |
| --- | --- |
| `src/main.ts` | Setup, Ready Check, countdowns, game input and scoreboards |
| `src/catalog.ts`, `src/game.ts`, `src/individual.ts`, `src/teams.ts` | Game registry, rules, player roles and raw results |
| `src/core.ts`, `src/golden.ts` | Shuffled pools, placement scoring and Golden Grain |
| `src/camera.ts`, `src/tracking.ts`, `src/host.ts`, `src/menu-hand.ts` | Camera capture, seat assignment, host voting and gesture cursor |
| `src/art.ts`, `src/scenes.ts`, `src/mixer.ts` | Canvas rendering and Web Audio playback |
| `public/assets/`, `public/models/` | Bundled artwork, fonts, music, tracking models and notices |
| `scripts/` | Asset validation, artwork generation and original soundtrack synthesis |

Run `npm run art` to regenerate the vector artwork and game cards. Run `python scripts/compose.py` to render the two original music loops. Asset provenance and third-party licenses are recorded in the [asset credits](public/assets/NOTICE.txt) and [model notices](public/models/NOTICE.txt).

## Production and test servers

[Play Flock Frenzy](https://flock-frenzy.vercel.app) with 2–6 people on one device. GitHub `main` deploys to the Vercel project `flock-frenzy`. The default build produces `dist/`.

[Open the test server](https://test-flock-frenzy.vercel.app) for CPU opponents. Press **Play → Camera → 6 → Fill empty seats with CPU**. Leave **Human seats** at **1** and **Your seat** at **P1**, or choose P6 to test that seat. Press **Ready check**, allow camera access, and face the center of the camera. Follow the drawn game's prompt, then press **Start round**. For Rice Peck, dip and lift your head. A lone human is automatically host. With multiple humans, stand in human-seat order and vote among yourselves.

Choose 4 total seats for a doubles finale, 6 for trios, or 2 for a quick individual match. Use **Game Lineup → Play this game** to try a specific eligible game. Select **1** in setup to use the separate solo practice picker. **Force a tied ranking** exercises Golden Grain after a round. Add `?seed=2` on test for a reproducible draw and CPU run.

Build the test target locally with `npm run build:test`, then run `npm run preview -- --outDir dist-test`. Push to `staging` to update the dedicated test site. Its Vercel project uses `npm run build:test` and publishes `dist-test/`. After testing, open a pull request from `staging` into `main` to promote the changes. `scripts/deploy-test.ps1` also supports manual test deployments. Test features are selected at compile time.

### Verification

The [placement verification report](docs/placement-verification.md) records the known-answer match, browser coverage and pending hardware playtests.

In a developer checkout with the local-only test suite, run `npm test` for deterministic simulation, scoring and tracking checks. After `npm run build`, run `npm run test:release` for the Chrome HTTPS regression suite (Chrome and OpenSSL required). With the test build served on port 4393, `node tests/cpu-session.mjs` covers all games and score carryover. Run `node tests/cpu-camera.mjs 6 1` and `node tests/cpu-camera.mjs 6 6` for single-feed six-seat camera matches. Set `BASE_URL` to exercise a different preview or deployment. These checks use synthetic landmarks. Physical webcam and six-person tracking checks require human playtests.
