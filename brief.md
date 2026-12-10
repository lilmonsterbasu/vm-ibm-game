# Game brief

Build a complete browser game in this folder. Three bespoke levels, one hero, Three.js 3D.

## Step 0: ask before you build

Before writing any code, ask me the questions below as multiple-choice questions (use the question tool, with a recommended option first and room for my own answer). Ask them all in one round, wait for my answers, then build without asking anything else. Where I skip a question, use the default.

1. **Game name.** Offer three original names that fit a furious grandmother on a rampage. Default: NANA GOES FERAL.
2. **The grandma's name.** Offer three. Default: Nana Doris.
3. **How crude should the jokes be?**
   - Mild: slapstick and insults, no swearing.
   - Crude (default): bleeped swearing in speech bubbles, innuendo, bodily-function jokes.
   - As rude as allowed: the crude level pushed as far as it goes without anything sexually explicit or hateful.
4. **How hard?**
   - Hard but fair (default): the autopilot target below.
   - Brutal: tighter gaps and faster speeds; autopilot target 40 to 60 percent.
   - Gentler: wider gaps; autopilot target 80 to 95 percent.
5. **Is there a theme word to work in?** None (default), or I type one. If I give one, it must show up clearly in all three levels (hazards, pickups, jokes, level names) and in the title.
6. **How much time do you have?**
   - Under 1 hour: follow the "Short on time" section.
   - 1 to 2 hours.
   - No limit (default).

Use my answers everywhere below in place of [GAME] and [NANA].

## Reference

If `/Users/basu/lossfunk game` exists, read its `index.html`, `js/kit.js`, `js/world.js`, `js/game.js` and `js/level1.js` first and reuse that architecture: a WebGL canvas under a transparent 2D HUD canvas, a shared shell, one module per level, procedural models, bevelled pixel-font text, and `?shot` / `?sim` test hooks. Copy patterns, not content.

## Stack

- Three.js r160, classic global build (global `THREE`). Copy `~/libs/three/0.160.0/three.min.js` to `lib/three.min.js`. No npm, no bundler, no network at runtime (this Mac has no Node).
- `index.html` plus plain script files: `js/kit.js` (materials, helpers, 5x7 pixel font), `js/game.js` (shell, input, audio, state machine), and one self-contained module per level (`js/level1.js`, `js/level2.js`, `js/level3.js`) that owns its own Scene, Camera, lights, models, HUD skin and music. Levels share no models, palettes or props; only the hero and the shell.
- All art is procedural and fully 3D: BufferGeometry, LatheGeometry, ExtrudeGeometry, flat-shaded MeshStandardMaterial, InstancedMesh for repeated props, merged static geometry, CanvasTexture where a texture is needed, a DirectionalLight with PCFSoftShadowMap plus a HemisphereLight, fog. No image, model or audio files. Sound is synthesised with WebAudio oscillators and noise buffers.
- All text is the 5x7 pixel font drawn as bevelled block letters on the 2D canvas; the title and end-of-level words are extruded block letters in the 3D scene.
- Fixed 60 Hz simulation with an accumulator, render on requestAnimationFrame, clamp delta time. Seeded PRNG with a fixed seed per level, so every run has the identical layout. Dispose the previous level's geometries, materials and textures on level change.
- Keyboard only. No mouse, no touch, no pointer lock.

## Hero and tone

- One hero in every level: [NANA], a tiny furious grandmother with a handbag and a hip flask, re-modelled in each level's art style.
- Humour is adult cartoon at the level I chose in question 3. A narrator caption roasts the player after every death, with at least 15 different lines per level. Never anything sexually explicit or hateful. Everything is original; copy no names, characters or art from any existing game.

## Shell

- State machine: title, level intro card (name, controls, three rule lines), play, dead, level clear, game complete.
- One life per level: any death restarts that level from its start. Winning unlocks the next level; progress is saved in localStorage.
- HUD: level name, one progress bar, one resource gauge. P or Esc pauses (Resume, Restart, Levels). Auto-pause on blur.
- Practice mode at `index.html?practice=1`: all levels unlocked, invincibility toggle on I, and a caption naming each trick just before it arrives. Mention it in the final report.

## Level 1: Pension Day (side-scrolling hold-to-fly)

- Art: smooth flat-shaded low-poly, bright fluorescent supermarket, pastel palette, soft shadows.
- Fixed side camera with a long lens. [NANA] rides a firework-powered shopping trolley. The world auto-scrolls and accelerates. Hold Space to thrust up, release to fall. Touching anything is death.
- Hazards, each telegraphed at least 0.6 s ahead: toppling tin pyramids, swinging price signs, freezer-aisle fog that hides everything except warning lights, a floor polisher that sweeps vertically, homing coupons, a security guard on a segway who fires a taser line.
- Tricks: a FINISH banner at 80 percent that flips to "LOL NO" and adds 20 percent speed; a FREE SAMPLE pickup that inverts thrust for 5 seconds; a "wet floor" zone where gravity reverses.
- Clean run about 3 minutes.

## Level 2: Guerrilla Warfare (side-view jetpack arena shooter)

- Art: dusk jungle ruin, deep greens and purples, emissive muzzle flashes and tracers, glossy toon materials, coloured point lights, rim lighting.
- A wide platform arena of stone ledges, vines and cover; action locked to one plane; the camera follows [NANA]. A and D move, W fires the jetpack (fuel gauge, refills on the ground), arrow keys aim and fire in 8 directions, Q cycles weapons, E throws a grenade.
- Weapons: banana-clip rifle (rapid), blowpipe sniper (slow, piercing), coconut grenades (arcing, splash, limited).
- [NANA] has one health bar with no regeneration; health drops only from kills. Empty bar is death.
- Enemies are monkeys with simple state-machine AI (patrol, chase, take cover, shoot): pistol monkeys, jetpack monkeys that strafe from the air, and poo-flinging monkeys whose hits smear the HUD for 2 seconds. Four waves, then the boss: a gorilla with a minigun and three attack phases.
- Tricks: every third banana health pickup is brown and reverses controls for 4 seconds; monkeys that appear dead get back up once unless shot again; the gorilla fakes his death and offers a truce handshake that is a grab.
- Clean run about 3 minutes.

## Level 3: Mount Blockatoa (first-person voxel parkour)

- Art: 1-unit voxel blocks with 16x16 CanvasTexture pixel textures using NearestFilter, no smoothing, saturated palette, orange lava glow, a sky of flat colour bands.
- First-person PerspectiveCamera, fixed pitch. W and S move, A and D strafe, Left and Right arrows turn, Space jumps. Lava rises steadily from below and is the timer; reach the rescue raft at the top. Touching lava or falling is death.
- AABB collision against a voxel grid, 100 ms coyote time, 120 ms jump buffer, greedy-meshed chunks.
- Tricks: cracked blocks crumble 0.6 s after landing; fake blocks one shade lighter have no collision; a signpost points the wrong way; tiki heads spit fire on a fixed rhythm and shout bleeped insults; exploding chickens shove her; the raft drifts one island further away on first approach.
- Clean run about 2 minutes.

## Difficulty

- Every hazard is announced, every trick has a visible tell, nothing is random.
- Default target (hard but fair): a first-time player needs many attempts and rarely clears all three; a full session lasts 10 to 15 minutes; someone who knows the tricks can clear each level. Adjust to my answer to question 4.
- Keep rules few; difficulty comes from timing and the tricks, not from extra systems.

## Testing (required before you report done)

- Add local-only hooks: `?shot=SECONDS&level=N` jumps into a round played by that level's `bot()`, and `?sim=30&level=N` plays 30 rounds without rendering and prints results as JSON in a `<pre id="simout">`.
- Write one autopilot per level that knows the tricks. Tune until it wins 60 to 80 percent (or the range from question 4), while no input, constant input and a bot that ignores the tricks all win 0 percent.
- Use headless Chrome to screenshot the title, each level at several moments, and each end screen:
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --window-size=1312,738 --virtual-time-budget=6000 --screenshot=OUT.png "file:///Users/basu/vm%20gaming/index.html?shot=5&level=1"` (use `--dump-dom` for sims; note the `%20` in the folder name).
- Look at every image and fix what is wrong. Zero console errors.

## Short on time

If I answered "under 1 hour" to question 6:

- Build in this order and keep the game playable after each step: shell and level 1, then level 2, then level 3.
- Cut first: level 2 drops to two waves and a one-phase boss; level 3 drops to about 40 jumps; narrator lines drop to 6 per level; music becomes one shared loop.
- Testing drops to 10 simulated rounds per level and one screenshot per level.
- Tell me the moment each level becomes playable, so I can try it while you continue.

## Done when

- All three levels are playable start to finish at 60 fps at 1080p, and differ completely in world, art style, camera, controls and goal.
- Report the final rules, the controls for each level, the simulation numbers, the tricks in each level, and anything you could not verify.
