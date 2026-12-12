# Jungle Arkanoid · The Sun Gate

Art direction for the original [campaign](../index.html), levels 1–50. The cabinet is a carved floodgate between two waterfalls. A brass sun divided by a jade leaf crowns the title, shrinks into the score rail, then opens over the valley on victory. Use the existing switch's eight rays and the first gift's diagonal leaf vein as the drawing vocabulary. Keep that crest outside the live field. In play the eye should find the pearl, the striking edge, the next target, then the score.

## What the current build shows

Inspected the rendered menu, settings, guide and docked levels 1 and 50 at 1440 × 1000 and the last board at 390 × 844. Baselines in the design thread's storage are `before-menu.png`, `before-level-1.png`, `before-level-50.png`, `before-mobile-50.png`, `before-settings.png` and `before-guide.png`. `before-defeat-art.png` shows the source illustration.

- The title box covers the valley and part of the illustrated brick arch. A single line of equally weighted shortcuts competes with the start prompt. Let the title hang from the canopy and open a window onto the sunset.
- The painted ball on the lily pad at roughly (466,742) reads as a second ball. A brown strip doubles the painted wall. Energy's “Peak” almost touches row one. The two bottom instructions sit on wood and flowers.
- On 50, about 40 × 18 units per tile must hold art, state and a count. Red pulses wash out counters, white crystal sparkles rival the ball, bronze resembles fire. At phone width even the HUD shrinks to fine print.
- The defeat JPEG already says “Game Over”. Game.render currently chooses that image for both outcomes. Victory needs its own scene.

## Shared art kit

All measurements below use the 900 × 900 drawing space unless marked CSS px. Light from upper left. One material recipe throughout. Cut the corners of dark hardwood at 45° by 8 units, add a 3-unit lower umber lip, a 1-unit honey line across the top and short interrupted grain strokes following the long axis. Pin joints with a small inset rhombus of jade. Reserve polished brass for the primary action, progress and sun. Matte surfaces behind type. Avoid repeated containers, blurred glass, emoji and fluorescent borders.

| Role | Color | Application |
| --- | --- | --- |
| Deep water | #061D21 | page, ink, ball keyline, sockets |
| Canopy | #103B38 | insets, directional shadow, field wash |
| Ironwood | #532F24 | timber with #301D1B cut edge and #AD7042 grain |
| Sun brass | #FFD270 | bevel toward #BC732B, dark ink for text |
| Pearl | #FFF5D8 | copy and numerals, reserve pure white for ball glint |
| River jade | #61E5C1 | energy, focus detail, paddle inlay |
| Secondary | #BBD9CD | instructions on deep water |
| Signal pigments | #FF7958 / #81DEFF / #D1ACFF | heat or low energy / water or pull / mist or push |

Display type uses Georgia Bold, Georgia, serif at weight 700. Build dimensional lettering with a dark 4-unit outline, 5-unit wood extrusion and a thin top gleam on a pale honey face. Only the title gets the full treatment. Use Trebuchet MS, Arial, sans-serif for everything functional, 700 for values and actions, 400 for instructions. Use fixed-width digit cells or tabular numbers to stop score jitter. Scale from 16 secondary, 20 body, 24 action, 32 score, 48 state title, 76–94 wordmark. Line height 1.25 for controls and 1.45 for prose. Use a 4-unit grid, 8 between related marks, 16 between groups, 24 inner edges, 40 between sections. Center ceremonial moments. Align lists and numbers on consistent edges.

## The cabinet and its screens

Use the whole viewport as a dark jungle proscenium. Fill wide or tall margins with a heavily shaded enlarged crop of the outer foliage from `images/front.jpg`, or cut two overlapping silhouettes of split leaves with central veins in CSS or inline SVG. No repeated game image, floating panels or empty black columns. A restrained contact shadow seats the square. Keep the existing painted frame on scenic screens. Do not put an extra border on the input canvas.

**Menu.** Show front.jpg full square. Hang the crest on two short vines above two tight lines of lettering, “Jungle” then the wider “Arkanoid”, centered around y=190, width about 62%. Shape a dark canopy shadow behind the letters only. Leave the waterfall mouths, sunset and illustrated frogs visible. Place a tapered brass plank “Start campaign” with a Space keycap at y≈430, about 340 × 64. Below, one quiet line “Move with the mouse or arrow keys. Aim with the paddle edges.” Then G Field guide and S Settings with small engraved keycaps on a single timber crosspiece. Put A AI, D Demo and T Tests in a subordinate dark footer above the lower frame. Keep debug jumps conditional. Use a small pressed displacement and a contrasting focus rim. Preserve canvas click to start, Space and shortcuts. Secondary actions must never also start or serve.

**Settings.** Draw from the same darkened valley. One tall, clipped timber inset about 540 wide, title at top, rows 56 high with labels left and actual states right. The selected row gets a brass leaf pointer, pale fill and dark text. Retain the main, energy, sound, volume, bonuses and Back paths. Match actual selection behavior. Show ↑ ↓, Space / Enter and Esc to menu. For the eight bonuses, use one scrolling illustrated list with the same drop marks, name, effect, duration and unlock level. Ensure Back remains reachable.

**Field guide.** Keep `?guide` as a scrollable HTML field book. Masthead with crest, return link and practice instruction. Pair real board prints with title, speed, tip and first gift on continuous dark paper with thin wood separators. Use two columns above 800 CSS px and one below. Group the numbered links from 11–50 in tens like incised steps. Retain all practice URLs, visible focus and accurate previews including fields. Never imply saved progress.

**Clear.** During the existing transition dim the field, put “Level N clear” and “Next · Level N+1” on a short crossbeam with the crest. At maxLevel omit the next number. Cover lingering hints, bonus notices and particles. No added wait.

**Defeat and victory.** On defeat keep `images/game_over_monkeys.jpeg` at full aspect. Leave its baked title around y=370–465 and faces below clear. Put level and final score together high in the canopy and a Space / “Back to menu” plank near y=815. Provide a semantic defeat heading. For game_completed use front.jpg with the sun crest fully unfurled, “Campaign complete”, final score, then the same return action. Keep the painted orb and frogs as the closing illustration. Space or click calls the existing restart to menu. Never claim a practice run cleared 50 boards.

## Playfield composition

- **Scenery.** Cache a cropped `images/back.jpg` once. Sample roughly x=3–97%, y=3–77% of the source and scale to cover the field, keeping the sun centered horizontally. This cuts away the baked rails, pad and orb. If the vertical stretch is distracting, use the same inset horizontally and fade into opaque deep water before the pad, painting a few low-contrast horizontal ripples. Check for zero traces of the orb. Apply a deep water wash around 60%, stronger over the sun and brick bed. Keep the waterfalls readable at either edge. No moving scenery. Line the actual 0.011 × width walls with carved posts, a continuous inner light seam and spaced lashings. No inward projections or false floor.
- **Header.** The recessed lintel and its lower lip occupy the first 90 units. The lower edge is the playable ceiling. Start the first row at y=126 to leave a 36-unit passage for a ball 19.8 units across. Keep the full ball and its accents below the header. At x=24–244 show Level 01 / 50 and clear percent with a thin brass track. Center the score on x=450 with the small crest beside it. At x=656–876 show three leaf-shaped life inlays or an accurate count, then energy with a jade track and percentage. Label both tracks outside the fill. Keep the energy setting and threshold feedback, including low state with hatch and text. Fit active gift marks, stacks and countdowns along the lower central rail. Suppress decorative detailing first.
- **Serve.** Use the open lane midway between the last brick and docked pearl for a small dark-backed “Space / Enter to serve” with click cue and the real level tip on the next line. Wrap at 75% width. Clear the prompt immediately on launch. Retain tip access on re-serve. Keep the landing lane free of text, including during shield. Convey loss by emptying one life and returning to the docked composition.
- **Bricks.** Give each type four faces. Vary broad shapes and surface patterns inside the rectangular hitbox. Keep lighting, palette, silhouette and gameplay cues consistent across the set. Use one stable face per board cell throughout damage, reveal and regeneration. Preserve the gold leaf, its brass perimeter and the right-hand socket for remaining hits. Reserve the widening forked chip for real damage. Paint counts and marks last, after glows.
- **Boom blocks.** Show a chunky red bundle with dark separations, warm highlights and a visible binding. The same object appears in both roles. Reserve the contrasting TNT banner for tiles that chain. A player should be able to pick the chain out of a cluster before the first shot.
- **Specials.** Keep single and double cyan glass rims, diagonal reflection, dashed violet mist, barred gates with matching amber switch sun. Distinguish blue pull and violet push by inward and outward chevrons around the real radius. Let the center line stay visible. Match the guide exactly.
- **Ball and platform.** Use ball.png as pearl interior with white glint, solid pale rim and dark keyline within the true radius. Retain hue variants and power state with a short amber accent. No detached orbiting dots. Draw above all drops and effects. Use platform.png as inlay in a strong straight jade striking edge and dark timber base with brass end caps and a central diamond. Map the caps to the true ends at every width. Remove any luminous extensions. Keep energy feedback underneath.
- **Presents.** Use a cut-corner enamel charm within the existing footprint, brass rim and high-contrast drawn symbol repeated on pickup, timer and in settings. Expand uses opposed arrows, boost a bolt, shield a shield, multi three pearls, power a burst, points a star, free energy an infinity loop and slow an hourglass. Retain timer versus one-use distinctions. Draw the shield as a fine woven cyan line at its existing location.

### Brick materials

Players should recognize what a brick does from across the board. The surface details reward a closer look. Each row has four cosmetic treatments of equal strength.

| Brick | Material and variations | Cue to preserve |
|---|---|---|
| Standard | Jade with chisel marks, terraces, mineral veins or a carved leaf | Moss along the top. Keep carved leaves green so the gold gift leaf stands out. |
| Metal | Bronze plate, fluting, hammer marks or straps | Rivets and metallic sheen |
| Gold | Ingot, stepped trim, rising sun or chevrons | Honey-gold bevel |
| Diamond | Blue crystal with table cut, zigzag facets, brilliant cut or shard crown | Sharp blue facets |
| Regenerating | Bark with roots, shoots, growth rings or a winding vine | Fresh green growth |
| Explosive | Red bundles with rope, dark bands, brass or crossed twine | Reserve the pale TNT label for chain reactions across all four designs. |
| Glass and hardened glass | Cyan panes with twin streaks, curved reflection, split window or lattice | Double frame while two hits remain |
| Mist and hardened mist | Violet panes with four dash patterns. The corresponding glass design appears as the ball approaches. | Broken outline while hidden, second rim for reinforcement |
| Gate | Straight bars, cross rail, pointed bars or double rail | Dark iron with a sun medallion |
| Switch | Amber plate, halo, side tabs or diamond frame | The switch and gates share the same sun emblem on each board. |

Review the faces side by side and in a mixed board. Check level 1 for repetition, level 4 for chain recognition and level 50 for clear hit counts at phone size.

## Delivery and review

**Shell** owns index.html, dev.html, css/style.css, main.js, screens.js, theme.js, SettingsManager.js and field-guide.js. Export drawScreen(game, ctx) for nonplaying scenes. Prefer canvas scenery with a semantic HTML layer for interactive screen content. Synchronize on state changes, keep focus stable, route each activation once through existing actions and hide the layer in play. Share the palette and type above as plain theme values safe to import without a browser.

**Playfield** owns Game.js, playfield-render.js, playing renderers, HUD and validation. Dispatch playing to drawPlayfield(game, ctx) and all other states to drawScreen(game, ctx). Keep browser-independent imports safe. Preserve the simulation, timing, input mapping, RNG sequence, AI, bonus and TNT behavior. Leave the one-board entry untouched. No new fonts, libraries, services or remote assets. Use procedural bevels and solid silhouettes as image-load fallbacks. Leave the alternate assets/ sheets and movie unused.

**Motion and cost.** One 220 ms crest settle, 80 ms press, 100 ms local contact highlight, up to four fading chips over 160 ms. Use existing event lifetimes. No full-field shake or flashes. Reduced motion keeps static state marks and skips decorative travel, pulses and particles. Precompose static art, glyphs and face variants in bounded caches keyed by material and size. Reuse glow-cache and retain its pixel checks. No live brick blur, per-frame filtering, DOM rebuilds, layout reads or texture randomness. Balance canvas save and restore.

**Small displays.** Keep 900 logical units, square CSS size min(900px, 100vw, 100dvh). At displayed widths below 600 simplify the rail to level, score, lives and clearly distinct meters with compact values. Increase important canvas copy to about 32 units at 390 wide. Maximize badge digit height and suppress tiny decoration. Exact dense counts are constrained by an 8 CSS px row on phones. Preserve shapes and check at actual scale. Use spare portrait space for screen instructions and shortcuts, scroll long menus, respect safe areas. HTML body at least 16 CSS px, controls at least 44 square, 3 px focus ring with dark separation, 4.5:1 text and 3:1 key graphics. Keep keyboard flow, announce state changes once and avoid promising touch steering.

**Sign-off**

1. Compare same-size captures at 1440 × 1000, 960 × 640, 390 × 844 and short landscape. Check menu, settings subpages, guide and practice, launch, re-serve, clear, defeat and victory. Check keyboard, click, focus and reduced motion. No clipping, double activation, stale overlays or level 51.
2. On 1 count exactly one docked pearl, find the leaf instantly and follow the first return across the sun. On 4 read TNT during a pulse. On 5–9 compare special marks to guide previews. On 50 inspect counters and gaps during a rally, including behind the rail. Check grayscale, expanded paddle, overlapping drop, multiball, shield and low energy.
3. Run the existing game checks and physics verifier. Compare level 50 AI against [the measured baseline](engine-baseline.md) at DPR 1, seeds 17 and 2026, 1 s warm-up and two 5 s samples per seed. Target sustained 60 FPS, p95 near 17.5 ms and no sustained intervals above 25 ms. Report cold stalls separately. Send evidence and frozen file hashes for review.
