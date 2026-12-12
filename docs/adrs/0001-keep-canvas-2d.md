---
status: accepted
date: 2026-12-11
decision-makers: [Kirby]
---

# Keep Canvas 2D for the campaign

## Decision

Keep the browser and Canvas 2D. Optimize [brick effects](../../js/Brick.js) first. Preserve the fixed 60-step simulation and the visual cues players use to recognize hazards and durability.

## Evidence

Level 50 stuttered even with the ball docked. Its opening board has 400 live bricks. We measured browser frame intervals on an M1 Pro in headless Chromium 151 with a 900×900 canvas displayed at 640×640, DPR 1. Each run had one second of warm-up and five seconds of sampling.

| Level 50 | Docked FPS | AI play FPS | 95th percentile frame interval during play |
|---|---:|---:|---:|
| Current rendering | 35.1 | 33.6 | 34.2 ms |
| All Canvas shadow blur disabled | 60.0 | 60.0 | 17.4 ms |
| Brick drawing skipped | 60.0 | 60.0 | 17.5 ms |

Level 1 held 60 FPS. Simulation updates averaged under 0.2 ms per rendered frame on level 50. The two experiments point to brick glows. Each condition ran once with a fresh random board, and the blur switch affected every layer. The exact cost of each effect remains unknown.

## Alternatives and consequences

- **Keep the current effects unchanged.** No development cost, but players lose smooth motion on dense boards.
- **Optimize Canvas 2D.** Retains browser delivery and existing art. Caching glow images costs memory and requires handling different brick sizes and states.
- **Move to WebGL.** Could batch many sprites, but requires a new drawing path and visual regression testing.
- **Port to native.** Offers platform-specific rendering control at the cost of packaging, distribution and platform maintenance. The browser already reached 60 FPS in both experiments.

## Validation and review

Compare brick-only blur removal and cached glows with the original on the same seeded board and replay. Repeat docked and active runs in a visible browser on representative hardware. Aim for 60 FPS with a 95th percentile frame interval near 17.5 ms on a 60 Hz display. Check that explosive, diamond and hardened bricks remain distinct.

Revisit WebGL if repeated tests still miss the target and a trace identifies drawing as the limiting cost. Reconsider native delivery if a demonstrated platform requirement cannot be met in the browser.
