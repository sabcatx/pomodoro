import { useEffect, useState } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { useBackgroundStore } from '../stores/backgroundStore';
import { sampleImageLuminance } from '../services/imageAnalysis';
import { compositeLuminance, luminanceOfHex, preferLightText } from '../utils/color';

export type Contrast = 'light' | 'dark';

/**
 * Decides whether UI text should be light or dark for the current background.
 * Images are sampled for their average brightness and combined with the opacity
 * and darkening scrim the user picked.
 */
export function useContrast(): Contrast {
  const bg = useSettingsStore((s) => s.settings.background);
  const textMode = useSettingsStore((s) => s.settings.appearance.textMode);
  const images = useBackgroundStore((s) => s.images);
  const [imageLum, setImageLum] = useState<number | null>(null);

  const imageUrl = bg.type === 'image' ? images.find((i) => i.id === bg.imageId)?.url : undefined;

  useEffect(() => {
    let cancelled = false;
    setImageLum(null);
    if (!imageUrl) return;
    sampleImageLuminance(imageUrl)
      .then((l) => !cancelled && setImageLum(l))
      .catch(() => !cancelled && setImageLum(null));
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  if (textMode !== 'auto') return textMode;

  let lum: number;
  if (bg.type === 'solid') lum = luminanceOfHex(bg.solid);
  else if (bg.type === 'gradient') lum = (luminanceOfHex(bg.gradient.from) + luminanceOfHex(bg.gradient.to)) / 2;
  else lum = compositeLuminance(imageLum ?? 0.2, bg.opacity, bg.dim);

  return preferLightText(lum) ? 'light' : 'dark';
}
