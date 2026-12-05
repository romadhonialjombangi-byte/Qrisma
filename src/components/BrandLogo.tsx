import React, { useEffect, useState } from 'react';

interface BrandLogoProps {
  className?: string;
}

/**
 * Menampilkan logo dari foto referensi pengguna dengan warna kuning/amber (#F59E0B)
 * yang sama dengan tema aplikasi di dalam kotak putih berbingkai hitam/putih.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '' }) => {
  const [recoloredSrc, setRecoloredSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.src = '/assets/aistudio/image_75adb2ec.png';

    img.onload = () => {
      try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Crop terpusat persegi agar komposisi logo pas
        const srcSize = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - srcSize) / 2));
        const sy = Math.max(0, Math.floor((img.height - srcSize) / 2));
        ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, size, size);

        const imageData = ctx.getImageData(0, 0, size, size);
        const d = imageData.data;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const ink = Math.max(0, Math.min(1, (242 - r) / 220));

          if (ink < 0.08) {
            // Latar kotak putih bersih (#FFFFFF)
            d[i] = 255;
            d[i + 1] = 255;
            d[i + 2] = 255;
          } else if (ink < 0.58) {
            // Siluet belakang -> kuning/amber aplikasi (#F59E0B)
            const t = (ink - 0.08) / 0.5;
            d[i] = Math.round(255 - t * (255 - 245));
            d[i + 1] = Math.round(255 - t * (255 - 158));
            d[i + 2] = Math.round(255 - t * (255 - 11));
          } else {
            // Siluet depan -> arang hangat pekat (#291D0B)
            const t = Math.min(1, (ink - 0.58) / 0.42);
            d[i] = Math.round(245 - t * (245 - 41));
            d[i + 1] = Math.round(158 - t * (158 - 29));
            d[i + 2] = 11;
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const url = canvas.toDataURL('image/png');
        if (!cancelled) {
          setRecoloredSrc(url);
        }
      } catch {
        // Fallback ke kelas sepia jika canvas gagal
      }
    };

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className={`w-8 h-8 rounded-lg overflow-hidden border-2 border-gray-900 dark:border-white bg-white shrink-0 ${className}`}
    >
      <img
        src={recoloredSrc ?? '/assets/aistudio/image_75adb2ec.png'}
        alt="Logo Qrisma"
        className={`w-full h-full object-cover ${recoloredSrc ? '' : 'sepia saturate-200 contrast-110'}`}
      />
    </div>
  );
};
