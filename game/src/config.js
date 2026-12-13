// Tidebound — every tuning number, colour and label in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, waterY: 400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One full day lasts this long in seconds of play; a catch also hurries the clock. */
export const DAY_LENGTH = 300;

/** Catches that end the day, even if the clock still has time left. */
export const CATCHES_PER_DAY = 8;

/** Seconds the "caught!" banner stays up before the next cast. */
export const CAUGHT_PAUSE = 1.8;

/** Seconds the bite window stays open after the "!" appears. */
export const BITE_WINDOW = 1.1;

/** How far the rod tip sits from the angler, and how far a cast can reach. */
export const ROD_TIP = { x: 268, y: 316 };
export const CAST = { minX: 380, maxX: 1180, powerPeriod: 1.6 };

/** Fight physics: tension lives in 0..1. Reel to gain, slack to lose. */
export const FIGHT = {
  reelGain: 0.5, // tension per second while reeling
  reelProgress: 0.3, // fight progress per second while reeling
  decay: 0.55, // tension drift back toward rest while idle
  rest: 0.15, // tension the line settles at when nobody touches it
  runPull: 0.32, // extra tension a running fish adds
  runDuration: [0.7, 1.6], // seconds a run lasts
  restDuration: [0.9, 2.2], // seconds between runs
  snapAt: 0.92, // tension above this starts the snap timer
  snapTime: 0.85, // seconds over snapAt before the line snaps
  slackAt: 0.1, // tension below this starts the escape timer
  slackTime: 1.3, // seconds under slackAt before the fish escapes
};

/** Where the best day's worth is kept between visits (this browser only). */
export const BEST_KEY = 'tidebound.best-worth';

export const PALETTE = {
  backdrop: '#0a1220',
  panel: '#101c2e',
  panelEdge: '#2a4a66',
  text: '#f2ead8',
  muted: '#9fb4c4',
  gold: '#f2c94c',
  coin: '#ffd76a',
  danger: '#e5534b',
  ok: '#58c98a',
  line: '#e8e2d0',
  wood: '#6b4a2f',
  woodDark: '#4e3421',
  pierShadow: '#241a12',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** The four times of day: name, sky colours, water colours, sun/moon. */
export const TIMES = [
  {
    name: 'Dawn',
    icon: '☀',
    skyTop: '#5d5a8f',
    skyMid: '#e08a6d',
    skyLow: '#ffd9a0',
    waterTop: '#3f6d8a',
    waterDeep: '#16324a',
    sun: '#ffd9a0',
    sunX: 0.16,
    sunY: 0.34,
    stars: 0.25,
  },
  {
    name: 'Noon',
    icon: '☀',
    skyTop: '#2f7fc4',
    skyMid: '#7cc0e8',
    skyLow: '#cfeef7',
    waterTop: '#2e7fa8',
    waterDeep: '#0f4a6b',
    sun: '#fff3b0',
    sunX: 0.72,
    sunY: 0.14,
    stars: 0,
  },
  {
    name: 'Dusk',
    icon: '☾',
    skyTop: '#33355f',
    skyMid: '#c65a4e',
    skyLow: '#ffb36b',
    waterTop: '#4a4a72',
    waterDeep: '#1a2340',
    sun: '#ff9d5c',
    sunX: 0.82,
    sunY: 0.38,
    stars: 0.35,
  },
  {
    name: 'Night',
    icon: '☾',
    skyTop: '#070d1f',
    skyMid: '#12203f',
    skyLow: '#24365e',
    waterTop: '#16283f',
    waterDeep: '#060d1a',
    sun: '#e8ecf5',
    sunX: 0.24,
    sunY: 0.2,
    stars: 1,
  },
];
