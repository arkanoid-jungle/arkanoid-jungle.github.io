# Product: Jungle Arkanoid one-board MVP

## Problem

“I want to break bricks, learn to place my shots, and know when a falling present is worth chasing. Right now I wait for the first hit and watch my stamina drain before I've moved the paddle.”

The first release is for someone opening the game for a short desktop arcade run with a mouse or keyboard. It should teach one decision by playing it: **can I catch that present and still get back under the ball?** This is the proposed scope for this release, not a rewrite of the broader game requirements.

## Success metric

At least **3 of 5 new players** voluntarily start a second run within 30 seconds of their first win or loss. Give them the start screen without coaching or asking them to retry. Record what they did and ask afterwards which shots felt intentional and why they chased or skipped a drop. This is a small playtest target, not a result or a population estimate.

## Announcement

Jungle Arkanoid is a short brick-breaker set in a waterfall clearing. Aim the ball by meeting it with different parts of your paddle. Marked bricks drop a present that briefly widens the paddle, if you can catch it and still get back to the ball. Clear the board in three lives, then play again in one action.

## First release

- One small handcrafted board, a single ball, and three lives. The board and opening setup are the same each run. The default opening serve hits a brick within three seconds.
- The first marked brick is in the default serve's path. Its drop can be caught while staying with the ball. A later marked brick creates a longer, optional chase. Players can skip either drop and still win. The same visible symbol identifies the marked brick and its drop.
- Catching a drop makes the paddle wider for a short time and shows what changed. A second catch refreshes the effect, not its size. No ordinary movement drains stamina or changes the controls over the run.
- Play opens a ready-to-serve board. A miss shows the lost life, clears any drops and temporary widening, keeps the bricks already broken, and lets the player serve again. Clearing the last brick wins; losing the last life ends the run. Play again opens a fresh board with all three lives and no leftover drops or bonuses.
- Keep the jungle artwork and clear, immediate feedback for a hit, a catch, and a miss. Play, Serve, and Play again have visible controls and work from the keyboard. The whole playfield and its controls fit in a small desktop window.
- Not in this release: more boards, endurance play, random drops, other bonuses, stamina gameplay, or mobile touch controls. AI, demo, and test controls stay out of the player experience; keep them available to developers.

## Screens

Static mockups for review; the exact brick positions and speed are not final:

- [Start](mockups/start.html) — jungle art, one sentence about the goal, and Play.
- [Board at serve](mockups/board.html) — visible ball and paddle, remaining bricks and lives, marked drops, and Serve.
- [Board cleared](mockups/won.html) — unambiguous win and Play again.
- [Out of lives](mockups/lost.html) — why the run ended, bricks remaining, and Play again.

## What must be verified before calling it playable

| Check | Evidence to collect |
| --- | --- |
| Opening and aiming | Time the first hit on a default serve. Check that the paddle stays put until input and that left, center, and right paddle contacts send the ball in the expected directions without changing its intended pace. |
| Drop is a choice | Reproduce an opening catch that keeps the ball safe, a later catch and save with good positioning, and a later approach where going for the drop costs the return but skipping it saves the ball. Check that only marked bricks drop a present, that catching widens the paddle, and that missed drops and expired effects clean up. |
| Finishing and replay | Show a full win from a fresh board and a loss after three misses. Check that a miss retains board progress, then replay repeatedly after both outcomes and verify that each new run starts clean. |
| Real page and controls | Start, move, serve, and replay using mouse and keyboard in a desktop browser. Check visible focus, readable feedback, and pointer aim at normal and smaller window sizes. Check for broken artwork or runtime errors. |
| Worth replaying | Run the uncoached playtest above. Automated checks prove the rules work; only players can tell us whether the loop earns a replay. |
