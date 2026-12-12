# Jungle Arkanoid

Read [MISSION.md](MISSION.md) for the game direction and agent boundaries. Follow the [roadmap](docs/ROADMAP.md) for milestones and the next step. The [campaign engine baseline](docs/engine-baseline.md) records speed measurements and the proposed repair order.

## Campaign

Play the [50-level campaign](https://arkanoid-jungle.github.io/) or run `bunx serve .` from the repository root and open the printed URL. The server opens [index.html](index.html).

Press Space to start, then Space, Enter or click to serve. Use the arrow keys or mouse to aim. The gold leaf marks a wide-paddle gift. Numbers show hits remaining. On the start screen press **S** for settings or **G** for the field guide and level selector. See the [specialty and bonus map](docs/CAMPAIGN.md) for mechanics and unlocks.

Use [`?debug=1`](index.html?debug=1) or the [dev.html](dev.html) shortcut to opt into developer tools, including AI control (**A** during play), demo mode and AutoTester. The default campaign keeps developer controls and shortcuts disabled.

See the [campaign architecture](docs/ARCHITECTURE.md) for engine ownership. Run `bun tools/check-game.mjs` for the combined checks with Bun, agent-browser and Chromium installed. Use `bun tools/check-game.mjs --serve` to check the same routes against `bunx serve .`. Both runs launch Chromium muted.

## One-board prototype

Clear one jungle board in three lives. Move with the mouse or arrow keys. Click the board or press Space to serve. Aim by catching the ball off-center on the paddle. The two marked bricks drop a present that briefly widens the paddle; neither is required to win.

Open [prototype.html](prototype.html) on the same server for this standalone version.

## Verify

```sh
bun test
bun tools/verify-physics.mjs
```

The first command runs unit tests for both games. The verifier checks campaign physics. To rerun the prototype browser checks, substitute your local port in the following commands.

```sh
agent-browser --session arkanoid-check --args=--mute-audio open http://localhost:3000/prototype.html
agent-browser --session arkanoid-check set viewport 960 640
agent-browser --session arkanoid-check eval --stdin < test/one-board.browser.js
agent-browser --session arkanoid-check close
```

Tune the prototype in [`js/one-board.js`](js/one-board.js). See the [MVP plan and playtest goal](docs/plans/one-board-mvp/01-product.md).
