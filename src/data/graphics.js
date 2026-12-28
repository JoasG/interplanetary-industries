export const defaultGraphicsPreset = 'medium';

export const graphicsPresets = {
  low: {
    label: 'Low', renderScale: .74, maxPixelRatio: 1, shadows: 0, viewDistance: 12_500,
    fog: .00035, density: .43, vegetationDistance: 2400, detailDistance: 480, effects: 110, waveDetail: 0,
  },
  medium: {
    label: 'Medium', renderScale: 1, maxPixelRatio: 1.22, shadows: 1024, viewDistance: 17_000,
    fog: .00023, density: .73, vegetationDistance: 4050, detailDistance: 950, effects: 235, waveDetail: .62,
  },
  high: {
    label: 'High', renderScale: 1.28, maxPixelRatio: 1.68, shadows: 2048, viewDistance: 24_000,
    fog: .00018, density: 1, vegetationDistance: 5550, detailDistance: 1600, effects: 430, waveDetail: 1,
  },
};
