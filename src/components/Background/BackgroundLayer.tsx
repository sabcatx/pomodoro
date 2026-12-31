import { useBackgroundStore } from '../../stores/backgroundStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { BASE_BACKGROUND } from '../../utils/color';

/**
 * Full-bleed background canvas behind the entire window:
 * supports solid colours, linear gradients, and locally imported images with
 * fit, focal point, zoom, opacity, blur and readability dim scrim.
 */
export function BackgroundLayer() {
  const bg = useSettingsStore((s) => s.settings.background);
  const images = useBackgroundStore((s) => s.images);
  const reportBroken = useBackgroundStore((s) => s.reportBroken);

  const image = bg.type === 'image' ? images.find((i) => i.id === bg.imageId) : undefined;
  const gradient = `linear-gradient(${bg.gradient.angle}deg, ${bg.gradient.from}, ${bg.gradient.to})`;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        backgroundColor: bg.type === 'solid' ? bg.solid : BASE_BACKGROUND,
        backgroundImage: bg.type === 'gradient' ? gradient : undefined,
      }}
      aria-hidden="true"
    >
      {image && (
        <img
          src={image.url}
          alt=""
          draggable={false}
          onError={() => void reportBroken(image.id)}
          className="h-full w-full select-none transition-opacity duration-300"
          style={{
            objectFit: bg.fit,
            objectPosition: `${bg.posX}% ${bg.posY}%`,
            transform: `scale(${bg.scale})`,
            transformOrigin: `${bg.posX}% ${bg.posY}%`,
            opacity: bg.opacity,
            filter: bg.blur > 0 ? `blur(${bg.blur}px)` : undefined,
          }}
        />
      )}
      {bg.dim > 0 && bg.type === 'image' && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{ background: `rgba(10, 8, 14, ${bg.dim})` }}
        />
      )}
      {bg.dim > 0 && bg.type !== 'image' && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{ background: `rgba(10, 8, 14, ${bg.dim * 0.45})` }}
        />
      )}
    </div>
  );
}
