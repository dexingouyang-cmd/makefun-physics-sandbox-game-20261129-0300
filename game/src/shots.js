// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh yard for a fixed number of steps, with scripted builds and a scripted blast, so
// the frame is what a short game really looks like — and the same seed always gives the same
// frame. Start shows the yard freshly built; play catches the tower mid-collapse; end shows
// the aftermath, stars collected and the cup scored.

import { FIELD, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';
import { KIND_SAND, KIND_WATER } from './config.js';

function run(world, steps, script) {
  for (let i = 0; i < steps; i += 1) {
    if (script) script(i);
    world.step(STEP, null);
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    world.buildSceneAll();
    run(world, 110);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  world.buildSceneAll();
  const total = name === 'end' ? 900 : 330;
  run(world, total, (i) => {
    if (i === 70) world.pour(KIND_SAND, 226, 180, 46, 60);
    if (i === 100) world.ball(620, 170, 20);
    if (i === 130) world.ball(300, 140, 16);
    if (i === 160) {
      world.physics.explode(226, FIELD.floorY - 120, 200, 17);
      world.state.flash = { x: 226, y: FIELD.floorY - 120, life: 0.35 };
    }
    if (i === 200) world.ball(965, 420, 18);
    if (i === 240) world.pour(KIND_WATER, 820, 600, 50, 60);
    if (name === 'end' && i === 420) world.ball(1120, 420, 16);
    if (name === 'end' && i === 460) world.pour(KIND_SAND, 500, 300, 40, 50);
  });
  return { screen: SCREEN_PLAY, best: world.state.score };
}
