# Slices: Jungle Arkanoid one-board MVP

Build in this order and record the evidence after each playable increment. After Slice 1, the user authorized advancing through the remaining approved slices autonomously. The [program design](03-program-design.md) defines the assertions and the [product plan](01-product.md) defines acceptance.

1. **Tracer — public Play opens a stub board.** Wire the real `index.html` to Play → a hardcoded ready board, then let Serve change its stub state once. Keep the existing entry on `dev.html`. Prove mouse/keyboard activation, focus, fit at 960×640, and developer-page boot in a local browser. Label the stub as incomplete; it must not be mistaken for real gameplay.
2. **Rally — replace the stub with a real serve, move, aim and break loop.** Use the authored board and shared ball geometry, with a working miss/re-serve path. Prove the default opening breaks the marked brick within 180 ticks, left/center/right hits aim at constant speed, the paddle is still until input, and all nine legacy verifier scenarios still pass. Smoke-test the real opening at both planned desktop sizes.
3. **Presents — make chasing a drop a playable decision.** Add only the authored, visible width bonus and its cleanup. Prove the easy opening catch, a later catch-and-save with reaction margin, and chase versus skip from the same later-drop state. Record distances and available ticks. Check unchanged width on refresh, expiry near both walls, and misses removing pending drops and widening.
4. **Run completion — make both outcomes immediately replayable.** Finish win/loss feedback and retry. From fresh state, show a full clear and three misses; repeat replay from both outcomes. Run the full Bun suite and verifier, browser checks for input/reflow/cadence/tab-resume/assets, and a developer-page smoke check. Document both entry points and test commands.

## At each checkpoint

Record what actually passed and what is not covered yet in [status](00-status.md). Keep the original verifier scenarios, run the focused failing test before the corresponding logic, and run `git diff --check`. Balance traces must drive the authored board through its real input/tick path; the legacy catch question is not a substitute.

Do not call the MVP a proven replay hook based on automation. The uncoached five-player test is a follow-up that needs people, not a result this implementation can claim.
