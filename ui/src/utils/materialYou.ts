/**
 * Pixel Material You Dynamic Color Extractor:
 * Samples a custom wallpaper image via a tiny offscreen canvas and extracts
 * a warm, readable vibrant accent hex for Cham GUI borders & highlights.
 */
export function extractMaterialYouAccent(imageSrc: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let bestScore = -1;
        let bestR = 201;
        let bestG = 164;
        let bestB = 92;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (max + min) / 2;
          const sat = max === 0 ? 0 : (max - min) / max;
          // Prefer vibrant mid-bright hues that read cleanly on dark walnut UI
          const score = sat * 1.6 + (lum > 70 && lum < 215 ? 1.0 : 0.2);
          if (score > bestScore) {
            bestScore = score;
            bestR = Math.min(255, Math.round(r * 1.08));
            bestG = Math.min(255, Math.round(g * 1.08));
            bestB = Math.min(255, Math.round(b * 1.08));
          }
        }

        const toHex = (n: number) => n.toString(16).padStart(2, '0');
        resolve(`#${toHex(bestR)}${toHex(bestG)}${toHex(bestB)}`);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageSrc;
  });
}
