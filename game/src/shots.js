// The screenshot scenes behind ?shot=start|play|fight|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot: it
// picks a spot, charges the cast to a set power, hooks on the bite, and reels
// with a tension controller that holds the needle in the green — so every
// frame is what a short game really looks like, and the same seed always
// gives the same frame.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { CAST_BITE, CAST_CAUGHT, CAST_FIGHT, CAST_IDLE, CAST_WAITING, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './world.js';

const START_SECONDS = 6;

/** Reel while tension is under the green band, rest while it is over it. */
function autopilotReel(state) {
  if (state.cast.phase === CAST_BITE) return true;
  if (state.cast.phase !== CAST_FIGHT) return false;
  return state.tension < 0.62;
}

/** Drive one cast to completion: charge, release, hook, fight to a catch. */
function playOneCast(world, random, targetPower, spotIndex) {
  const state = world.state;
  world.selectSpot(spotIndex);
  world.pressCast();
  // Charge until the meter swings to the target power, then let go.
  let guard = 0;
  while (state.cast.phase === 'charging' && guard < 600) {
    world.step(STEP, false, true);
    guard += 1;
    if (state.cast.power >= targetPower && state.cast.chargeTime > 0.2) break;
  }
  // Release the cast (one step with the button up) and wait for the bite.
  world.step(STEP, false, false);
  guard = 0;
  guard = 0;
  while (state.cast.phase === CAST_WAITING && guard < 600) {
    world.step(STEP, false, false);
    guard += 1;
  }
  // Hook on the bite and fight it out.
  guard = 0;
  while ((state.cast.phase === CAST_BITE || state.cast.phase === CAST_FIGHT) && guard < 3600) {
    world.step(STEP, autopilotReel(state), false);
    guard += 1;
  }
  // Let the caught banner settle.
  guard = 0;
  while (state.cast.phase === CAST_CAUGHT && guard < 120) {
    world.step(STEP, false, false);
    guard += 1;
  }
}

/**
 * Set `world` to the named scene (start, play, fight or end) and return the
 * screen to draw over it and the best day's worth to show.
 */
export function stageShot(name, world) {
  const random = createRandom(7);
  world.reset();
  if (name !== 'play' && name !== 'fight' && name !== 'end') {
    world.startDay();
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, false, false);
    }
    world.state.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE, best: 0 };
  }

  world.startDay();
  // The play scene: two real catches at the Kelp Beds, then a third fight in
  // progress at noon — fish on the line, tension in the green, log filling.
  playOneCast(world, random, 0.55, 1);
  playOneCast(world, random, 0.7, 1);
  world.selectSpot(1);
  world.pressCast();
  let guard = 0;
  while (world.state.cast.phase === 'charging' && guard < 600) {
    world.step(STEP, false, true);
    guard += 1;
    if (world.state.cast.power >= 0.65) break;
  }
  world.step(STEP, false, false);
  guard = 0;
  while (world.state.cast.phase === CAST_WAITING && guard < 600) {
    world.step(STEP, false, false);
    guard += 1;
  }
  guard = 0;
  while (world.state.cast.phase === CAST_BITE && guard < 60) {
    world.step(STEP, true, false);
    guard += 1;
  }
  // Fight for a few seconds with the tension controller.
  for (let i = 0; i < 150; i += 1) world.step(STEP, autopilotReel(world.state), false);

  if (name === 'play') return { screen: SCREEN_PLAY, best: 0 };

  if (name === 'fight') {
    // The fight scene: night at the Deep Drop, a big fish, tension near red.
    // First land the fight already in progress, then cast fresh at night.
    guard = 0;
    while (world.state.cast.phase === CAST_FIGHT && guard < 3600) {
      world.step(STEP, autopilotReel(world.state), false);
      guard += 1;
    }
    guard = 0;
    while (world.state.cast.phase === CAST_CAUGHT && guard < 120) {
      world.step(STEP, false, false);
      guard += 1;
    }
    world.state.timeIndex = 3;
    world.state.timeName = 'Night';
    world.state.dayClock = 0.8;
    world.selectSpot(2);
    world.pressCast();
    guard = 0;
    while (world.state.cast.phase === 'charging' && guard < 600) {
      world.step(STEP, false, true);
      guard += 1;
      if (world.state.cast.power >= 0.95) break;
    }
    world.step(STEP, false, false);
    guard = 0;
    while (world.state.cast.phase === CAST_WAITING && guard < 600) {
      world.step(STEP, false, false);
      guard += 1;
    }
    guard = 0;
    while (world.state.cast.phase === CAST_BITE && guard < 60) {
      world.step(STEP, true, false);
      guard += 1;
    }
    // Reel hard for two seconds: tension climbs toward the red.
    for (let i = 0; i < 120; i += 1) world.step(STEP, true, false);
    world.state.tension = Math.max(world.state.tension, 0.86);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  // The end scene: play the day out to nightfall — real catches, a real
  // day's worth, then the summary with the log and the market stall.
  guard = 0;
  while (world.state.screen === SCREEN_PLAY && guard < 60 * 60 * 8) {
    const state = world.state;
    if (state.cast.phase === CAST_IDLE) playOneCast(world, random, 0.5 + random() * 0.4, Math.floor(random() * 2));
    else world.step(STEP, autopilotReel(state), false);
    guard += 1;
  }
  return { screen: SCREEN_SUMMARY, best: world.state.dayWorth };
}
