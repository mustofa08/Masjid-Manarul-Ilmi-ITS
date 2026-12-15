// Pilihan kualitas grafis: resolusi gambar (pixel ratio) dan ukuran peta bayangan.

export const QUALITY_PRESETS = {
  low: { pixelRatio: 0.75, shadowMapSize: 1024 },
  medium: { pixelRatio: 1, shadowMapSize: 2048 },
  high: { pixelRatio: Math.min(window.devicePixelRatio, 1.5), shadowMapSize: 4096 },
};

export const DEFAULT_QUALITY = 'high';
