export type CueDirection = 'none' | 'left' | 'right' | 'up' | 'down' | 'center';

export interface FrameProximityCue {
  direction: CueDirection;
  statusLabel: string;
  voiceMessage: string | null;
}

/**
 * Menganalisis kontras modul QR pada frame kamera secara cepat
 * dan mengembalikan arah langsung 4 sisi (Ke kiri, Ke kanan, Ke atas, Ke bawah, atau Tahan).
 */
export function analyzeQrisFrame(imageData: ImageData): FrameProximityCue {
  const { data, width, height } = imageData;
  if (!width || !height) {
    return {
      direction: 'none',
      statusLabel: 'Memuat pemindai QRIS...',
      voiceMessage: null,
    };
  }

  const step = Math.max(3, Math.floor(Math.min(width, height) / 68));
  const maxX = width - step;
  const maxY = height - step;

  let totalSamples = 0;
  let edgeCount = 0;
  let sumX = 0;
  let sumY = 0;

  const getLum = (x: number, y: number): number => {
    const idx = (y * width + x) * 4;
    return (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
  };

  for (let y = 0; y < maxY; y += step) {
    for (let x = 0; x < maxX; x += step) {
      totalSamples++;
      const lum = getLum(x, y);
      const lumR = getLum(x + step, y);
      const lumD = getLum(x, y + step);

      const hDiff = Math.abs(lum - lumR);
      const vDiff = Math.abs(lum - lumD);

      // Cari tepi kontras tinggi antara bidang terang (>135) dan gelap (<100) khas modul QR
      const hStrong = hDiff > 65 && Math.max(lum, lumR) > 135 && Math.min(lum, lumR) < 100;
      const vStrong = vDiff > 65 && Math.max(lum, lumD) > 135 && Math.min(lum, lumD) < 100;

      if (hStrong || vStrong) {
        edgeCount++;
        sumX += x;
        sumY += y;
      }
    }
  }

  if (!totalSamples) {
    return {
      direction: 'none',
      statusLabel: 'Memuat pemindai QRIS...',
      voiceMessage: null,
    };
  }

  const edgeRatio = edgeCount / totalSamples;
  if (edgeRatio < 0.026 || edgeCount < 35) {
    return {
      direction: 'none',
      statusLabel: 'Memuat pemindai QRIS...',
      voiceMessage: null,
    };
  }

  const fx = sumX / edgeCount / width;
  const fy = sumY / edgeCount / height;

  const dx = fx - 0.5;
  const dy = fy - 0.5;
  const threshold = 0.11; // Zona tengah: 0.39 .. 0.61

  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx < -threshold) {
      return {
        direction: 'left',
        statusLabel: 'Ke kiri',
        voiceMessage: 'Ke kiri.',
      };
    }
    if (dx > threshold) {
      return {
        direction: 'right',
        statusLabel: 'Ke kanan',
        voiceMessage: 'Ke kanan.',
      };
    }
  } else {
    if (dy < -threshold) {
      return {
        direction: 'up',
        statusLabel: 'Ke atas',
        voiceMessage: 'Ke atas.',
      };
    }
    if (dy > threshold) {
      return {
        direction: 'down',
        statusLabel: 'Ke bawah',
        voiceMessage: 'Ke bawah.',
      };
    }
  }

  return {
    direction: 'center',
    statusLabel: 'Tahan',
    voiceMessage: 'Tahan.',
  };
}
