# Team play in the 11 v 11 (30 Nov 2026)

Kenny asked for deep research on how real 11 v 11 sides play, red cards included, then: "fix everything with what u know now". This is what changed in `rules/brawl/` for plain football (the flat game's By the book and the VR 11 v 11). The brawl's Chaos mode keeps its old pressing and passing.

Measure it with `node tools/teamstats.mjs [matches] [secs] [home] [away]`, or `RED=away@30 node tools/teamstats.mjs ...` to send a centre back off at 30 s. AI v AI only: nothing has been seen in a headset.

## What the research said (targets)

- **Out of possession:** the outfield block is 27 to 35 m long and about 39 m wide, with the lines about 10 m apart. With the ball at halfway the back line sits 30 to 35 m from its own goal.
- **In possession:** about 39 m long and 52 m wide. Full backs push on and the wide men hold the touchlines.
- **Pressing:** a first defender goes goal-side of the man on the ball, a second covers behind, and a third screens. A side presses on triggers rather than all the time: a man facing his own goal, a back pass, a heavy first touch, or the ball near the touchline. On a trigger the line steps up together. After losing the ball a side counter-presses for about 5 s near where it lost it.
- **On the ball:** passes come out at 80 to 85% completion, 4 to 6 passes a possession, and about 12% of possessions end in a shot. The man on the ball should have two or three options near him. Two men stay back as rest defence.
- **Offsides:** about 1 for every 6 or 7 shots.
- **Red cards:** the eleven-man side scores about 88% more, and the ten-man side about two thirds as much. Ten men usually go 4-4-1 (5-3-1 holding a lead, 4-3-2 chasing) and sit deeper and narrower. The eleven-man side plays wider and more patiently.

## What's built

- **`shape.js`:** a block tied to the ball.
  - The back line keeps a set gap to the ball, with a ceiling from the line tactic and a floor at the box edge until the ball is near goal.
  - Block length is set by the press tactic, and the block slides two thirds of the ball's offset across the pitch.
  - Each slot's depth and width are placed inside the box. Out of possession the back line is flat and wingers drop into midfield.
  - Steps of the line come from `press.js`. A side that's short (`menDown`) sits about 2.5 m deeper, 2 m shorter and 1.5 m narrower per man; a side with more men plays 4 m wider.
- **`press.js`:**
  - triggers
  - counter-press
  - first and second presser plus a cover man
  - the line stepping up on a trigger (further with the offside trap on a back pass), and dropping when a man runs at it with nobody on him
- **`support.js`:**
  - Up to three men take the best support spots around the man on the ball (open, a clear lane, at a sensible distance).
  - The two deepest stay back as rest defence.
  - Forwards: the one nearest a pressed carrier comes short, the others sit on the last man's shoulder (drifting about 2 m either side of the line) and run in behind when the man on the ball faces forward.
- **`decide.js`:** what the man on the ball does, in this order:
  1. When pressed, play it to a free man.
  2. When it's crowded, switch play to the far side.
  3. Play a through ball to a runner.
  4. Carry it into room.
  5. In the final third, look for the box.
  6. Otherwise pass forward or recycle it.

  Passers misjudge offside by up to 2.2 m, more on a through ball, which is where offsides come from. Patient or direct play follows the tempo tactic and red cards.
- **`team.js`:**
  - Plain-football pressing goes through `press.js`, and support through `support.js`.
  - A marking defender holds the line rather than drop with his man until the ball is within 32 m of goal.
  - The overlap is checked before support.
- **`reds.js`:** reorganises a side when a man is sent off, and again whenever the score changes while it's short.
  - **Ten men:** 4-4-1 (its wide men defend as midfielders and break as wingers), 5-3-1 holding a lead after 70% of the match, or 4-3-2 when behind.
  - **Nine men:** 4-4-0, or 4-3-1 when behind. Fewer than nine: whatever is left, with the back line filled first.
  - Men are put in the nearest slot of their kind. You are placed first.
  - **Keeper sent off:** the deepest centre back who isn't you goes in goal.
- **The keeper** (a bug Kenny saw in a video): any pass to him used to be picked up in his hands, wherever he was, back passes included. Now he uses his hands only in his box and never for a ball his own side played to him. Otherwise he takes it with his feet and plays it on after 0.45 s.
- **The keeper's position** (Kenny, watching the top-down video: "goalkeeper doesn't leave that much its goal"): he stood 1.2 m off his line all match. Now he plays behind his back line, on the line from the ball to the middle of his goal (`keeperSpot` in `keeper.js`, `KEEPER.sweep` in tuning). His depth off the line is (the ball's distance from goal - 18 m) x 0.42, never closer than 9 m behind his back line, at most 26 m. FIFA tracking has keepers 24 to 28 m from goal with their side on the ball in the final third. Measured median over 6 matches: 2.3 m off his line with the ball in his third, 14 m in the middle third, 26 m in the far third. He comes for a loose ball in behind his line within 22 m if he's nearest. Outside his box he takes it with his feet. Goals and shots a match unchanged.
- **VR (`game/vr11/main.js`):**
  - A reshape shows a banner, for example "THEY'RE DOWN TO 10" with the new shape, and your new job if it's your side.
  - If you're sent off you watch from the touchline, and A runs the rest of the match through to full time.
  - The HUD strip shows your side's current formation.

## Measured (NED v ENG, 4-minute AI matches, 8 of them)

| | Before | After | Real |
| --- | --- | --- | --- |
| Back line from goal, ball at halfway | 15 m | 34 to 36 m | 30 to 35 m |
| Block length out / in | 42 / ? m | 36 / 38 m | 27 to 35 / 39 m |
| Block width out / in | 40 / ? m | 45 / 48 m | 39 / 52 m |
| Gap between defence and midfield | 15 m | 12 to 13 m | about 10 m |
| Second-nearest support | 21 m | 14.5 m | |
| On the ball with 2+ open options | 13% | about 50% | |
| Pass completion | | 80% | 80 to 85% |
| Passes per possession | | 3.3 | 4 to 6 |
| Offsides | 0 | 0.9 a match, 1 per 8 shots | 1 per 6 or 7 shots |
| Goals, shots | | 1.9, 7.1 | |
| 11 v 10 from 30 s | | eleven 2.9 goals and 7.4 shots, ten 0.5 and 1.4 (an even match is about 1 and 3.5 each) | +88% / x0.67 |

## Short (honest)

- The match-to-match noise is big. Goals ran from 1.5 to 3.3 a match across runs, and the red-card numbers from 8 matches are rough.
- The ten-man side hurts more than in real football: about half its goals instead of two thirds. If it feels hopeless, ease `SHAPE.short` in `shape.js`.
- The block is still a little long and wide out of possession, and possessions are short (3.3 passes).
- The keeper who comes on keeps his outfield shirt. The keeper's foot pass uses no kick animation of its own.
- Not built:
  - a manager making a substitution after a red card (there are no subs)
  - a tactical foul when outnumbered on the break
  - time-wasting by the side holding a lead
