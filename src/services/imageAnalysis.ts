import { relativeLuminance } from '../utils/color';

const cache = new Map<string, number>();

/**
 * Average relative luminance of an image, sampled on a tiny canvas.
 * Used to decide between light and dark text over custom backgrounds.
 * Optionally restricted to a vertical band (where most text sits).
 */
export function sampleImageLuminance(url: string): Promise<number> {
  const cached = cache.get(url);
  if (cached !== undefined) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('2D canvas unavailable');
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let total = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] / 255;
          if (a === 0) continue;
          total += relativeLuminance([data[i], data[i + 1], data[i + 2]]) * a;
          count += 1;
        }
        const lum = count ? total / count : 0;
        cache.set(url, lum);
        resolve(lum);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Image failed to load'));
    img.src = url;
  });
}
