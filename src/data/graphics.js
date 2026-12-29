export const defaultGraphicsPreset = 'high';

export const graphicsPresets = {
  low: {
    label: 'Low', renderScale: .72, maxPixelRatio: 1, shadows: 0, shadowDistance: 0, viewDistance: 4750,
    fog: .00039, density: .42, effects: 110,
  },
  medium: {
    label: 'Medium', renderScale: 1, maxPixelRatio: 1.15, shadows: 1024, shadowDistance: 2300, viewDistance: 6700,
    fog: .00025, density: .72, effects: 230,
  },
  high: {
    label: 'High', renderScale: 1.12, maxPixelRatio: 1.48, shadows: 2048, shadowDistance: 4600, viewDistance: 9200,
    fog: .00019, density: 1, effects: 380,
  },
};
