// The day on the Kelp Coast: the world's state and its rules, with no drawing
// and no browser in it. A day runs dawn to night across four times of day;
// each catch hurries the clock. At nightfall the day ends: the log, the day's
// worth and the market stall's shop are shown, then a new day begins.

import { BAITS, RODS, SHOP, SPOTS } from './spots.js';
import { BITE_WINDOW, CAUGHT_PAUSE, CATCHES_PER_DAY, DAY_LENGTH, STEP, TIMES } from './config.js';
import { CAST_BITE, CAST_CAUGHT, CAST_CHARGING, CAST_FIGHT, CAST_IDLE, CAST_WAITING, beginCast, hookFish, landCatch, loseFish, releaseCast, startBite, stepFight, swingPower } from './cast.js';

export { CAST_BITE, CAST_CAUGHT, CAST_CHARGING, CAST_FIGHT, CAST_IDLE, CAST_WAITING };

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

export const EVENT_BITE = 1;
export const EVENT_CAUGHT = 2;
export const EVENT_SNAP = 4;
export const EVENT_ESCAPE = 8;
export const EVENT_DAY_END = 16;

export function createWorld(random) {
  const state = {
    screen: SCREEN_TITLE,
    day: 1,
    dayClock: 0, // 0..1 across the whole day
    timeIndex: 0,
    timeName: TIMES[0].name,
    coins: 0,
    dayWorth: 0,
    catches: 0,
    totalCatches: 0,
    spotIndex: 0,
    rodIndex: 0,
    baitIndex: 0,
    spots: SPOTS,
    rods: RODS,
    baits: BAITS,
    owned: new Set(['bamboo', 'bread']),
    log: [],
    bestFish: null,
    bestWorth: 0,
    cast: { phase: CAST_IDLE, power: 0, chargeTime: 0, biteTimer: 0, biteAt: 0 },
    bobber: null,
    fish: null,
    tension: 0,
    snapTimer: 0,
    slackTimer: 0,
    caughtTimer: 0,
    caughtEntry: null,
    message: '',
    messageTimer: 0,
    elapsed: 0,
    splashes: [],
    ambient: [],
    shopOpen: false,
    shopSelected: 0,
  };

  for (let i = 0; i < 7; i += 1) {
    state.ambient.push({
      x: 420 + random() * 780,
      y: 470 + random() * 200,
      speed: 12 + random() * 26,
      size: 0.4 + random() * 0.5,
      dir: random() < 0.5 ? -1 : 1,
      wobble: random() * Math.PI * 2,
    });
  }

  function reset() {
    state.screen = SCREEN_TITLE;
    state.day = 1;
    state.dayClock = 0;
    state.timeIndex = 0;
    state.timeName = TIMES[0].name;
    state.coins = 0;
    state.dayWorth = 0;
    state.catches = 0;
    state.totalCatches = 0;
    state.spotIndex = 0;
    state.rodIndex = 0;
    state.baitIndex = 0;
    state.owned = new Set(['bamboo', 'bread']);
    state.log = [];
    state.bestFish = null;
    state.bestWorth = 0;
    state.cast = { phase: CAST_IDLE, power: 0, chargeTime: 0, biteTimer: 0, biteAt: 0 };
    state.bobber = null;
    state.fish = null;
    state.tension = 0;
    state.caughtTimer = 0;
    state.caughtEntry = null;
    state.message = '';
    state.messageTimer = 0;
    state.elapsed = 0;
    state.splashes = [];
    state.shopOpen = false;
  }

  function startDay() {
    state.screen = SCREEN_PLAY;
    state.dayClock = 0;
    state.timeIndex = 0;
    state.timeName = TIMES[0].name;
    state.dayWorth = 0;
    state.catches = 0;
    state.cast = { phase: CAST_IDLE, power: 0, chargeTime: 0, biteTimer: 0, biteAt: 0 };
    state.bobber = null;
    state.fish = null;
    state.shopOpen = false;
    state.message = `Day ${state.day} — ${TIMES[0].name}. Pick a spot, cast a line.`;
    state.messageTimer = 3;
  }

  function endDay() {
    state.screen = SCREEN_SUMMARY;
    state.cast = { phase: CAST_IDLE, power: 0, chargeTime: 0, biteTimer: 0, biteAt: 0 };
    state.bobber = null;
    state.fish = null;
    if (state.dayWorth > state.bestWorth) state.bestWorth = state.dayWorth;
    state.shopOpen = false;
    state.shopSelected = 0;
  }

  function nextDay() {
    state.day += 1;
    startDay();
  }

  function selectSpot(index) {
    if (state.cast.phase !== CAST_IDLE || index < 0 || index >= SPOTS.length) return false;
    state.spotIndex = index;
    state.message = `${SPOTS[index].name} — ${SPOTS[index].blurb}`;
    state.messageTimer = 2.5;
    return true;
  }

  function cycleRod() {
    const owned = RODS.map((r, i) => i).filter((i) => state.owned.has(RODS[i].id));
    const at = owned.indexOf(state.rodIndex);
    state.rodIndex = owned[(at + 1) % owned.length];
    state.message = `Rod: ${RODS[state.rodIndex].name}`;
    state.messageTimer = 1.6;
  }

  function cycleBait() {
    const owned = BAITS.map((b, i) => i).filter((i) => state.owned.has(BAITS[i].id));
    const at = owned.indexOf(state.baitIndex);
    state.baitIndex = owned[(at + 1) % owned.length];
    state.message = `Bait: ${BAITS[state.baitIndex].name}`;
    state.messageTimer = 1.6;
  }

  /** Buy the shop item at `index`; returns true when the purchase lands. */
  function buy(index) {
    const item = SHOP[index];
    if (!item || state.owned.has(item.id) || state.coins < item.price) return false;
    state.coins -= item.price;
    state.owned.add(item.id);
    if (item.kind === 'rod') state.rodIndex = RODS.findIndex((r) => r.id === item.id);
    if (item.kind === 'bait') state.baitIndex = BAITS.findIndex((b) => b.id === item.id);
    state.message = `Bought ${item.name}!`;
    state.messageTimer = 2;
    return true;
  }

  function splash(x, y, big) {
    state.splashes.push({ x, y, t: 0, big: !!big });
    if (state.splashes.length > 24) state.splashes.shift();
  }

  /**
   * One fixed step. `reel` is true while the player holds the reel (mouse or
   * Space); `charge` is true while the player holds the cast button. Returns
   * event flags and the sound each one wants, so the caller can react.
   */
  function step(dt, reel, charge) {
    let events = 0;
    let sound = null;
    state.elapsed += dt;

    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.message = '';
    }
    for (const s of state.splashes) s.t += dt;
    state.splashes = state.splashes.filter((s) => s.t < 0.7);
    for (const a of state.ambient) {
      a.x += a.speed * a.dir * dt;
      a.wobble += dt * 2;
      if (a.x > 1260) a.dir = -1;
      if (a.x < 380) a.dir = 1;
    }

    if (state.screen !== SCREEN_PLAY) return { events, sound };

    // The day clock runs; a catch hurries it along.
    state.dayClock += dt / DAY_LENGTH;
    const nextTime = Math.min(3, Math.floor(state.dayClock * 4));
    if (nextTime !== state.timeIndex) {
      state.timeIndex = nextTime;
      state.timeName = TIMES[nextTime].name;
      state.message = `${TIMES[nextTime].name} settles over the coast.`;
      state.messageTimer = 2.5;
    }
    if (state.dayClock >= 1 || state.catches >= CATCHES_PER_DAY) {
      endDay();
      return { events: events | EVENT_DAY_END, sound: 'dayend' };
    }

    const cast = state.cast;
    if (cast.phase === CAST_CHARGING) {
      cast.chargeTime += dt;
      cast.power = swingPower(cast.chargeTime);
      if (!charge) {
        releaseCast(state, random);
        splash(state.bobber.x, state.bobber.y, false);
        sound = 'splash';
      }
    } else if (cast.phase === CAST_WAITING) {
      cast.biteTimer += dt;
      if (state.bobber) state.bobber.y = 0;
      if (cast.biteTimer >= cast.biteAt) {
        startBite(state);
        events |= EVENT_BITE;
        sound = 'plip';
      }
    } else if (cast.phase === CAST_BITE) {
      cast.biteTimer += dt;
      if (reel) {
        hookFish(state, random);
        splash(state.bobber.x, state.bobber.y, true);
        sound = 'hook';
      } else if (cast.biteTimer >= BITE_WINDOW) {
        state.cast.phase = CAST_IDLE;
        state.bobber = null;
        state.message = 'Too slow — it took the bait and left.';
        state.messageTimer = 2;
      }
    } else if (cast.phase === CAST_FIGHT) {
      const result = stepFight(state, dt, reel, random);
      if (result === 'snap') {
        loseFish(state, 'snap');
        events |= EVENT_SNAP;
        sound = 'snap';
      } else if (result === 'escape') {
        loseFish(state, 'escape');
        events |= EVENT_ESCAPE;
        sound = 'escape';
      } else if (result === 'caught') {
        const paid = landCatch(state);
        splash(state.bobber ? state.bobber.x : 700, 0, true);
        state.dayClock += 1 / (CATCHES_PER_DAY + 2);
        events |= EVENT_CAUGHT;
        sound = 'catch';
        void paid;
      }
    } else if (cast.phase === CAST_CAUGHT) {
      state.caughtTimer += dt;
      if (state.caughtTimer >= CAUGHT_PAUSE) {
        state.cast.phase = CAST_IDLE;
        state.bobber = null;
        state.caughtEntry = null;
      }
    }
    return { events, sound };
  }

  /** Press the cast button: start charging, or hook during a bite. */
  function pressCast() {
    if (state.screen !== SCREEN_PLAY) return null;
    if (state.cast.phase === CAST_IDLE) {
      beginCast(state);
      return 'cast';
    }
    return null;
  }

  reset();
  return { state, reset, startDay, endDay, nextDay, selectSpot, cycleRod, cycleBait, buy, step, pressCast, splash };
}
