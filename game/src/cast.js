// The cast and the fight: pure physics over the world's state, no drawing and
// no browser in here. The cast is a power meter that swings up and down while
// the player holds; the fight is line tension — reel to gain, let slack to
// lose, and keep the needle in the green while the fish runs and dives.

import { CAST, FIGHT } from './config.js';
import { castDepth, castLandingX } from './spots.js';
import { candidatesFor, rollWeight, valueOf } from './fish.js';
import { pickWeighted } from './random.js';

export const CAST_IDLE = 'idle';
export const CAST_CHARGING = 'charging';
export const CAST_WAITING = 'waiting';
export const CAST_BITE = 'bite';
export const CAST_FIGHT = 'fight';
export const CAST_CAUGHT = 'caught';

/** The power meter swings 0 -> 1 -> 0 over CAST.powerPeriod seconds. */
export function swingPower(elapsed) {
  const phase = (elapsed / CAST.powerPeriod) % 2;
  return phase < 1 ? phase : 2 - phase;
}

/** Start charging a cast: the meter starts swinging. */
export function beginCast(state) {
  state.cast = { phase: CAST_CHARGING, power: 0, chargeTime: 0, biteTimer: 0, biteAt: 0 };
  state.message = '';
}

/** Let the cast fly: the bobber lands, the line goes in, the wait begins. */
export function releaseCast(state, random) {
  const spot = state.spots[state.spotIndex];
  const rod = state.rods[state.rodIndex];
  const power = state.cast.power;
  state.cast.phase = CAST_WAITING;
  state.cast.biteAt = 1.4 + random() * 2.6;
  state.cast.biteTimer = 0;
  state.bobber = {
    x: castLandingX(spot, power),
    y: 0,
    depth: castDepth(spot, rod, power),
    splash: 0,
  };
  state.message = '';
  return 'splash';
}

/** The bobber has been waiting long enough: a fish takes the bait. */
export function startBite(state) {
  state.cast.phase = CAST_BITE;
  state.cast.biteTimer = 0;
  return 'plip';
}

/** Hook the fish: pick a species for this spot, time, depth and bait. */
export function hookFish(state, random) {
  const spot = state.spotIndex;
  const time = state.timeIndex;
  const bait = state.baits[state.baitIndex].id;
  const depth = state.bobber.depth;
  const pool = candidatesFor(spot, time, depth, bait);
  const picked = pickWeighted(random, pool, (entry) => entry.weight).species;
  const weight = rollWeight(random, picked);
  const rod = state.rods[state.rodIndex];
  const tooBig = weight > rod.maxWeight;
  state.fish = {
    species: picked,
    weight,
    value: valueOf(picked, weight),
    stamina: 1,
    progress: 0,
    runTimer: 0.6 + random() * 0.8,
    running: false,
    runDir: random() < 0.5 ? -1 : 1,
    tooBig,
    x: state.bobber.x,
    y: state.bobber.y,
    jump: 0,
  };
  state.tension = 0.35;
  state.snapTimer = 0;
  state.slackTimer = 0;
  state.cast.phase = CAST_FIGHT;
  state.message = tooBig ? 'Too big for this rod — hold on!' : '';
  return 'hook';
}

/**
 * One fixed step of the fight. `reel` is true while the player holds the reel.
 * Returns an event name ('snap' | 'escape' | 'caught' | null) and mutates state.
 */
export function stepFight(state, dt, reel, random) {
  const fish = state.fish;
  if (!fish) return null;

  // Runs come in bursts: the fish pulls hard, then rests.
  fish.runTimer -= dt;
  if (fish.runTimer <= 0) {
    fish.running = !fish.running;
    fish.runTimer = fish.running
      ? FIGHT.runDuration[0] + random() * (FIGHT.runDuration[1] - FIGHT.runDuration[0])
      : FIGHT.restDuration[0] + random() * (FIGHT.restDuration[1] - FIGHT.restDuration[0]);
    if (fish.running) fish.runDir = random() < 0.5 ? -1 : 1;
  }

  // Tension: reeling pulls it up, a running fish pulls it up faster, idling lets it fall.
  let tension = state.tension;
  if (reel) tension += FIGHT.reelGain * dt;
  if (fish.running) tension += FIGHT.runPull * fish.species.fight * dt;
  tension += (FIGHT.rest - tension) * FIGHT.decay * dt;
  state.tension = Math.min(1, Math.max(0, tension));

  // The fish moves under the water: runs drag it sideways, jumps break the surface.
  const pull = fish.running ? fish.runDir * (60 + 140 * fish.species.fight) : 0;
  fish.x = Math.min(1220, Math.max(360, fish.x + pull * dt));
  if (fish.running && random() < dt * 0.7) fish.jump = 0.5;
  if (fish.jump > 0) fish.jump = Math.max(0, fish.jump - dt);

  // Reeling while the line is in the green wears the fish down.
  if (reel && state.tension > 0.25 && state.tension < 0.85) {
    const rate = FIGHT.reelProgress * (1 - fish.species.fight * 0.55) * (fish.tooBig ? 0.35 : 1);
    fish.progress += rate * dt;
  }

  // Red too long snaps the line; slack too long and the fish slips off.
  if (state.tension >= FIGHT.snapAt) {
    state.snapTimer += dt;
    if (state.snapTimer >= FIGHT.snapTime) return 'snap';
  } else {
    state.snapTimer = 0;
  }
  if (state.tension <= FIGHT.slackAt) {
    state.slackTimer += dt;
    if (state.slackTimer >= FIGHT.slackTime) return 'escape';
  } else {
    state.slackTimer = 0;
  }

  if (fish.progress >= 1) return 'caught';
  return null;
}

/** The line snapped or the fish escaped: the catch is lost, back to idle. */
export function loseFish(state, reason) {
  state.fish = null;
  state.cast.phase = CAST_IDLE;
  state.message = reason === 'snap' ? 'The line snapped!' : 'It slipped off the hook…';
  state.messageTimer = 2.2;
}

/** A catch lands: counted in the log, sold at the stall, worth added to the day. */
export function landCatch(state) {
  const fish = state.fish;
  const entry = {
    name: fish.species.name,
    weight: fish.weight,
    value: fish.value,
    time: state.timeName,
    spot: state.spots[state.spotIndex].name,
  };
  state.log.unshift(entry);
  if (state.log.length > 8) state.log.length = 8;
  state.catches += 1;
  state.totalCatches += 1;
  const charm = state.owned.has('hat') ? 1.15 : 1;
  const paid = Math.round(fish.value * charm);
  state.dayWorth += paid;
  state.coins += paid;
  if (!state.bestFish || fish.weight > state.bestFish.weight) {
    state.bestFish = { name: fish.species.name, weight: fish.weight };
  }
  state.fish = null;
  state.cast.phase = CAST_CAUGHT;
  state.caughtTimer = 0;
  state.caughtEntry = { ...entry, value: paid };
  state.message = '';
  return paid;
}
