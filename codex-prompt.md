Build a small browser game called NANA GOES FERAL in a new folder: /Users/basu/nana-codex
Do not touch any other folder except to read the style reference below.

## The game
Three short levels. Each level is a different genre, and all three star the same hero: Nana Doris, a tiny, cross grandmother with white hair in a bun, round glasses, a purple dress, a pink cardigan and a red handbag.

The levels must be easy to pick up and fun, with only a little trickiness. Earlier versions were far too hard, so lean easy:
- Each level gives you 3 hearts. A hit costs one heart and gives about 1.5 seconds of flashing invincibility. Losing all 3 restarts the level.
- Each level has a fixed length with a finish line and lasts about 90 to 120 seconds.
- Every hazard is visible well before it reaches you. Nothing random: use a seeded random generator so the layout is the same every run.
- Coins are optional score. Put a couple of heart pickups in each level.
- No jokey text, speech bubbles or narrator lines. On screen: level name, progress bar, hearts, coin count, and short plain warnings only.

### Level 1: Seaside Dash (three-lane endless-style runner)
- Camera behind and above Nana. She runs forward automatically along a sunny seafront promenade, getting a little faster over time.
- Controls: Left/Right arrows (or A/D) change lane, Space (or Up) jumps, Down ducks. Pressing Down in the air drops her quickly.
- Obstacles: low barriers (jump), banners/bunting strung across a lane (duck), kiosks and carts (change lane), and mobility scooters driving towards her (change lane). There is always at least one way through.
- Scenery: colourful seaside houses on one side, palm trees, sea and beach on the other side, and an arch at the finish.

### Level 2: Jetpack Nana (side-scrolling hold-to-fly)
- Side view. The world scrolls right on its own. Hold Space to fly up, let go to fall. She runs along the floor when she is down there. Touching the floor or ceiling is safe.
- Hazards: electric bars between two posts (vertical, horizontal, diagonal; later some slowly rotate), and seagulls that fly straight across after a warning icon at the screen edge (the icon follows her height, then locks before the gull comes).
- Scenery: harbour and cliffs, lighthouse, boats and clouds.

### Level 3: Hill Run (side-view physics driving)
- Nana drives a small red car over rolling green hills that get steeper as you go.
- Controls: hold Space for gas, hold B for brake/reverse. In the air, gas tilts the car back and brake tilts it forward.
- Use a simple rigid-body car with two spring-suspended wheels on a height-field terrain. Gassing on a steep hill can lift the front wheels.
- If her head touches the ground, she crashes. Fuel drains while you hold gas. Fuel cans are spread along the route, and checkpoint flags are about every 200 m. A crash, or running out of fuel and stopping, costs a heart and puts you back at the last checkpoint with a full tank.
- Scenery: farmland with sheep, trees, a windmill and farmhouses.

## Look: match the reference game "Dead Weight"
Read /Users/basu/lossfunk game (index.html, js/kit.js, js/world.js, js/game.js) and look at the screenshots in /Users/basu/lossfunk game/dev/preview/*.png. Match that style:
- The gameplay is 2D logic, but it plays out in a real 3D world.
- Bright, sunny, low-poly, flat-shaded MeshStandardMaterial.
- Soft PCF shadows from a warm directional sun plus a hemisphere fill light.
- A gradient blue sky with puffy low-poly clouds, and distance haze/fog that fades the background.
- Lots of layered background scenery, with static scenery baked into a few merged meshes.
- HUD in the same style: dark navy panels with an inset light frame, chunky bars, and a 5x7 pixel font drawn as raised block letters with a dark outline.
- Use the original art only: procedural models, no image, model or audio files. Do not copy names, characters, art or music from any commercial game.

## Tech
- Three.js r160 classic global build: copy /Users/basu/lossfunk game/lib/three.min.js to lib/three.min.js. No npm, no bundler, no network at runtime. This Mac has no Node.
- Files: index.html, js/kit.js (palette, materials, granny model, pixel font, HUD helpers), js/game.js (shell), js/level1.js, js/level2.js, js/level3.js. Each level owns its own scene, camera, lights and music.
- The page is a WebGL canvas under a transparent 2D HUD canvas, letterboxed at 16:9 (1280x720 logical).
- Shell states: title, level select, intro card (name, controls, three short rule lines), play, paused (P or Esc: Resume, Restart, Levels), dead, level clear, game complete. Auto-pause when the window loses focus. Unlocked levels are saved in localStorage; ?unlock=1 unlocks everything.
- Fixed 60 Hz simulation with an accumulator, drawn with requestAnimationFrame. Keyboard only.
- Sound is synthesised with WebAudio (short effects plus a cheerful looping tune per level).

## Test before you say it is done
- Add ?sim=30&level=N, which plays 30 rounds with an autopilot without drawing anything and prints JSON results into a <pre id="simout">.
- Each level needs:
  - a good autopilot that wins at least 90%;
  - a sloppy first-timer bot (late reactions, occasional mistakes) that wins roughly 40 to 70%;
  - no input, which must lose.
- Take screenshots of the title and each level at a few moments with headless Chrome:
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --window-size=1280,720 --virtual-time-budget=6000 --screenshot=OUT.png "file:///Users/basu/nana-codex/index.html?..."
  Look at every image and fix what looks wrong.
- Zero console errors.
- Finish with a short report: the controls, the sim numbers, and anything you could not check.
