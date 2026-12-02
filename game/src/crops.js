// Bloom Garden — crop definitions.
// One entry per crop: what it costs, what it sells for, how long it takes to
// grow, which season pays double for it, and the palette its plant is drawn in.

export const SEASONS = [
  { id: 'spring', name: 'Spring', days: [1, 7], sky: '#aee3f5', hill: '#8fce7e', accent: '#ff8fb3' },
  { id: 'summer', name: 'Summer', days: [8, 14], sky: '#8fd4ff', hill: '#6fbf5a', accent: '#ffb703' },
  { id: 'autumn', name: 'Autumn', days: [15, 21], sky: '#ffd9a0', hill: '#c98f4e', accent: '#e76f51' },
  { id: 'winter', name: 'Winter', days: [22, 28], sky: '#dfe9f2', hill: '#a8b8c4', accent: '#7fb3d5' },
];

export const SEASON_DAYS = 7;
export const TOTAL_DAYS = 28;
export const GOAL_COINS = 800;

export function seasonOf(day) {
  for (const s of SEASONS) {
    if (day >= s.days[0] && day <= s.days[1]) return s;
  }
  return SEASONS[SEASONS.length - 1];
}

// Growth is slower in winter: nothing is in season and the cold halves speed.
export function growthRate(day) {
  return seasonOf(day).id === 'winter' ? 0.5 : 1;
}

export const CROPS = [
  {
    id: 'sunpetal',
    name: 'Sunpetal',
    blurb: 'Quick golden blooms',
    seedCost: 3,
    sellPrice: 8,
    growDays: 2,
    season: 'spring',
    leaf: '#3f9e4d',
    stem: '#2f7d3a',
    bloom: '#ffd23f',
    fruit: '#ffb703',
  },
  {
    id: 'starcarrot',
    name: 'Star Carrot',
    blurb: 'Sweet and speedy',
    seedCost: 5,
    sellPrice: 14,
    growDays: 3,
    season: 'summer',
    leaf: '#4caf50',
    stem: '#388e3c',
    bloom: '#ffffff',
    fruit: '#ff7b2f',
  },
  {
    id: 'moonberry',
    name: 'Moonberry',
    blurb: 'Pale berries, rich price',
    seedCost: 8,
    sellPrice: 24,
    growDays: 4,
    season: 'autumn',
    leaf: '#2e7d5b',
    stem: '#1f5c40',
    bloom: '#cdb4f6',
    fruit: '#7b5cd6',
  },
  {
    id: 'tomato',
    name: 'Ember Tomato',
    blurb: 'Slow, heavy, worth it',
    seedCost: 12,
    sellPrice: 36,
    growDays: 4,
    season: 'summer',
    leaf: '#43a047',
    stem: '#2e7d32',
    bloom: '#fff176',
    fruit: '#e53935',
  },
  {
    id: 'pumpkin',
    name: 'Golden Pumpkin',
    blurb: 'The autumn showpiece',
    seedCost: 20,
    sellPrice: 65,
    growDays: 6,
    season: 'autumn',
    leaf: '#558b2f',
    stem: '#33691e',
    bloom: '#ffca28',
    fruit: '#fb8c00',
  },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id) ?? null;
}

// A crop's sale price today: doubled when its season is in bloom.
export function salePrice(crop, day) {
  return crop.sellPrice * (crop.season === seasonOf(day).id ? 2 : 1);
}

// The four visible growth stages of a crop, 0 = just planted.
export function growthStage(crop, growth) {
  const ratio = Math.max(0, Math.min(1, growth / crop.growDays));
  if (ratio >= 1) return 3;
  if (ratio >= 0.66) return 2;
  if (ratio >= 0.33) return 1;
  return 0;
}
