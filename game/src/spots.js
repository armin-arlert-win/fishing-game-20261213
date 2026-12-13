// The three fishing spots and the gear that changes the cast. A spot sets the
// water depth and which fish live there; a rod sets how far the cast reaches
// and how heavy a fish it can hold; a bait tilts which species bite.

export const SPOTS = [
  {
    id: 'pier',
    name: 'Old Pier',
    key: '1',
    depth: 0.15,
    castX: 430,
    blurb: 'Shallow and friendly. Dawn perch at first light.',
  },
  {
    id: 'kelp',
    name: 'Kelp Beds',
    key: '2',
    depth: 0.5,
    castX: 760,
    blurb: 'Green water over the kelp. Wrasse, crab and snapper.',
  },
  {
    id: 'deep',
    name: 'Deep Drop',
    key: '3',
    depth: 0.85,
    castX: 1060,
    blurb: 'The water turns black here. Lanternfish, squid, eel.',
  },
];

export const RODS = [
  {
    id: 'bamboo',
    name: 'Bamboo Rod',
    price: 0,
    range: 1.0,
    maxWeight: 2.5,
    castBonus: 0,
    blurb: 'Grandad’s rod. Short cast, light fish only.',
  },
  {
    id: 'carbon',
    name: 'Carbon Rod',
    price: 60,
    range: 1.5,
    maxWeight: 6.5,
    castBonus: 0.12,
    blurb: 'Longer cast, stronger line. Holds a snapper.',
  },
  {
    id: 'deepsea',
    name: 'Deep-Sea Rod',
    price: 150,
    range: 2.1,
    maxWeight: 12,
    castBonus: 0.22,
    blurb: 'Built for the Drop. Eels need not apply — they lose.',
  },
];

export const BAITS = [
  {
    id: 'bread',
    name: 'Bread Crumb',
    price: 0,
    blurb: 'Free, and the minnows love it.',
  },
  {
    id: 'worm',
    name: 'Wriggler Worm',
    price: 15,
    blurb: 'Tempts the mid-water fish.',
  },
  {
    id: 'glow',
    name: 'Glow Lure',
    price: 40,
    blurb: 'Shines in the dark. Night fish cannot resist.',
  },
];

/** The shop: every item the market stall sells, with its kind and price. */
export const SHOP = [
  ...RODS.slice(1).map((rod) => ({ kind: 'rod', id: rod.id, name: rod.name, price: rod.price, blurb: rod.blurb })),
  ...BAITS.slice(1).map((bait) => ({ kind: 'bait', id: bait.id, name: bait.name, price: bait.price, blurb: bait.blurb })),
  { kind: 'charm', id: 'hat', name: 'Lucky Sun Hat', price: 80, blurb: 'Every catch pays +15%. The hat knows things.' },
];

/** Depth at the bobber: the spot's depth plus the cast's reach. */
export function castDepth(spot, rod, power) {
  return Math.min(1, spot.depth + power * 0.35 * rod.range + rod.castBonus);
}

/** Where the bobber lands for a cast of this power at this spot. */
export function castLandingX(spot, power) {
  const min = spot.castX - 90;
  const max = spot.castX + 130;
  return min + power * (max - min);
}
