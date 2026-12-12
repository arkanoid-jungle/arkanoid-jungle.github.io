# Status: Jungle Arkanoid one-board MVP

- Gate 1 — Product: APPROVED 2026-12-01
- Gate 2 — Architecture: APPROVED 2026-12-01
- Gate 3 — Program Design: APPROVED 2026-12-01
- Gate 4 — Slice plan: APPROVED 2026-12-01

## Slices

- [x] Slice 1 — Tracer: Play opens a stub board on the public page; the original game opens on `dev.html`.
- [x] Slice 2 — Rally: replace the stub with the authored board and real serve, move, aim and break behavior.
- [x] Slice 3 — Presents: prove the safe opening catch and both outcomes of chasing the later drop.
- [x] Slice 4 — Run completion: prove win, loss, and one-action replay; check browser and developer-page integration.

Run the checks in the [slice plan](04-slices.md). The user authorized finishing the approved slices autonomously; record evidence at each checkpoint without waiting for another approval.

## Notes for a fresh session

- The user approved all four gates in chat: [product](01-product.md), [architecture](02-architecture.md), [program design](03-program-design.md), and [slices](04-slices.md).
- The current working tree contains pre-existing gameplay, config, verifier, and asset changes. Preserve them; inspect the current tree rather than resetting to `HEAD`.
- Baseline on the current tree: `bun tools/verify-physics.mjs` passed nine scenarios. A local Chromium smoke run measured 5.2 seconds from serve to the first score change and saw the energy meter drop before any movement input. The first-serve measurement is one browser run, not a balance guarantee.
- The existing `hit-ball-catch-present` question models a straight incoming ball on the legacy setup, not the new authored board. Keep it as a comparison; verify the new drop decisions on the new board itself.
- Checked the four static mockups in Chromium: keyboard focus and the Play link, both Play again links, board fit at 960×640, and both artwork assets. The Serve button in the mockup is illustrative.
- Slice 1: the browser Play assertion failed against the old entry, then passed against `index.html`. Tab/Space and a separate mouse run each opened the preview and served once; the ball changed position, Serve was disabled, and the notice updated. At 960×640, the 480×480 board and controls fit. Both art assets loaded, with no public campaign/config/logger requests or uncaught errors. `dev.html` is byte-for-byte the original local entry; Space opened its Level 1 ready screen in Chromium. The verifier remained 9/9 and `git diff --check` passed.
- Slice 2: `bun test test/one-board.test.js` failed before the run model existed, then passed all six cases (idle, movement, serve, three aim angles, and life reset). The center serve hits in 84 ticks (1.40 s); Chromium measured 1.389 s with keyboard at 1280×800 and 1.399 s with mouse at 960×640, with the full board and controls visible. Shared collision extraction kept all nine legacy scenarios passing. The original `dev.html` remains unchanged; a narrow ignore-rule exception makes it available to track.
- Slice 3: new drop tests failed before drops existed, then the suite passed 13/13. The center rally breaks the opening brick at tick 84, returns the ball, and catches the drop at tick 192 with three lives. From one recorded later rally, the drop arrives 136 ticks after breaking the brick, and the ball returns at tick 189 (53 ticks later). Aiming at x=680 catches on the inside edge and saves the ball after a 60-tick delay before chasing and four-tick delay after the catch; the paddle moved 343 px before the return. Centering at x=750 and immediately heading back loses a life; skipping the drop and covering x=260 saves it. All three recordings drive the real model from an untouched board. Chromium at 960×640 displayed the mark, catch notice and actual width change; legacy verifier 9/9.
- Slice 4: the browser test reproduced a clear but failed on the missing result screen before the UI change. The final [win trace](../../../test/fixtures/one-board-win.json) clears all 12 bricks in one serve (2,253 ticks, 37.55 seconds of game time), without catching either present or losing a life. The loss trace costs exactly one life per miss, retaining board progress. `bun test` passed 15/15, `bun tools/verify-physics.mjs` passed 9/9, and `git diff --check` passed.
- The [scripted browser check](../../../test/one-board.browser.js) passed at 1280×800 and 960×640: two wins, two losses, and four clean replays per viewport. In half a second at simulated 30/144 Hz, the paddle traveled 210/203 px and the ball traveled 165/159.5 px (one 60 Hz tick of difference). A simulated 30-second hidden interval made no jump and left no stuck input; flight resumed at the normal pace.
- Separate Chromium checks exercised native mouse input before/after resize, a held real arrow key and release, visible focus, the native Serve and Play again actions, and a live three-miss result. The public page loaded both art assets without requests for campaign config, developer tools, or the logger. `dev.html` booted Level 1 and accepted AI, demo, and AutoTester start/stop controls; a full campaign playthrough was not run.
- Implementation complete for the approved desktop scope. The five-player, uncoached replay study is still pending. See [README](../../../README.md#verify) for rerun commands.
