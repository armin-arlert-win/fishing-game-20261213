// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, the day summary with its market stall, and game over is never a dead
// end — every day ends at the stall, and the next day begins.
//
// ?seed=N fixes the day's fish. ?shot=start|play|fight|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, nextDayAt, shopButtonAt, shopItemAt, spotTabAt } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let reelTickTimer = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each catch.
  function announce(message) {
    status.textContent = message;
  }

  function playSound(name) {
    if (name === 'splash') audio.splash();
    else if (name === 'plip') audio.plip();
    else if (name === 'hook') audio.hook();
    else if (name === 'catch') audio.catchFanfare();
    else if (name === 'snap') audio.snap();
    else if (name === 'escape') audio.escape();
    else if (name === 'dayend') audio.dayEnd();
  }

  function startGame() {
    world.reset();
    world.startDay();
    screen = SCREEN_PLAY;
    announce('Day 1, dawn on the Kelp Coast. Hold mouse or Space to cast.');
  }

  function handleEvents() {
    const events = input.takeEvents();
    for (const event of events) {
      if (event === 'pointer' || event === 'confirm') audio.unlock();
      if (event === 'mute') {
        const muted = audio.toggleMute();
        announce(muted ? 'Sound off.' : 'Sound on.');
        continue;
      }
      if (screen === SCREEN_TITLE) {
        if (event === 'confirm' || event === 'pointer') startGame();
        continue;
      }
      if (screen === SCREEN_SUMMARY) {
        if (event === 'nextday') {
          world.nextDay();
          screen = SCREEN_PLAY;
          announce(`Day ${world.state.day}. ${world.state.timeName}.`);
        } else if (event === 'pointer') {
          const aim = input.aim();
          const item = shopItemAt(aim.x, aim.y, true);
          if (item >= 0) {
            if (world.buy(item)) {
              audio.buy();
              announce(`Bought. ${world.state.coins} coins left.`);
            } else audio.click();
          } else if (nextDayAt(aim.x, aim.y)) {
            world.nextDay();
            screen = SCREEN_PLAY;
            announce(`Day ${world.state.day}.`);
          } else if (shopButtonAt(aim.x, aim.y)) {
            world.nextDay();
            screen = SCREEN_PLAY;
          }
        } else if (event === 'shop') {
          world.nextDay();
          screen = SCREEN_PLAY;
        }
        continue;
      }
      // In play: pointer and confirm both press the cast button; spot tabs
      // and the gear keys work while the line is out of the water.
      if (screen === SCREEN_PLAY) {
        if (event === 'pointer') {
          const aim = input.aim();
          const tab = spotTabAt(aim.x, aim.y);
          if (tab >= 0) {
            if (world.selectSpot(tab)) audio.click();
            continue;
          }
          world.pressCast();
        } else if (event === 'confirm') {
          world.pressCast();
        } else if (event.startsWith('spot-')) {
          const index = Number(event.slice(5));
          if (world.selectSpot(index)) audio.click();
        } else if (event === 'rod') world.cycleRod();
        else if (event === 'bait') world.cycleBait();
        else if (event === 'pause') {
          announce('Paused. Press Space to keep fishing.');
        }
      }
    }
  }

  function step() {
    const reel = input.reelHeld();
    const charge = reel;
    const result = world.step(STEP, reel, charge);
    if (result.sound) playSound(result.sound);
    if (result.events & 2) {
      const entry = world.state.caughtEntry;
      if (entry) announce(`Caught a ${entry.name}, ${entry.weight} kilos, worth ${entry.value} coins.`);
    }
    if (result.events & 16) {
      screen = SCREEN_SUMMARY;
      if (world.state.dayWorth > best) {
        best = world.state.dayWorth;
        saveBest(best);
      }
      announce(`Day over. The day was worth ${world.state.dayWorth} coins.`);
    }
    // A soft reel click while the line is under tension.
    if (world.state.cast.phase === 'fight' && reel) {
      reelTickTimer -= STEP;
      if (reelTickTimer <= 0) {
        audio.reelTick();
        reelTickTimer = 0.09;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleEvents();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses the day rather than letting fish bite unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) announce('Paused while the tab is hidden.');
  });

  announce('Tidebound. Press Space or click to start Day 1.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
