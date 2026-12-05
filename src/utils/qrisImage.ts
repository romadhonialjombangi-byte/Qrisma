import QRCode from 'qrcode';
import { QrisData } from './qrisParser';

export interface GeneratedQrisImage {
  dataUrl: string;
  blob: Blob;
  filename: string;
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'merchant'
  );
}

/**
 * Membuat gambar PNG kartu QRIS beresolusi tinggi yang dapat langsung dipindai
 * oleh aplikasi dompet digital dan mobile banking.
 */
export async function generateQrisCardImage(
  qrisData: QrisData,
  nominalLabel?: string
): Promise<GeneratedQrisImage> {
  const width = 720;
  const height = 920;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia untuk membuat gambar QRIS.');
  }

  // Latar putih bersih agar pemindai QR di semua e-wallet akurat
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Bingkai luar lembut
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, width - 32, height - 32);

  // Header amber
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(16, 16, width - 32, 96);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QRIS · Qrisma', width / 2, 76);

  // Nama Merchant & Kota
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 32px "Plus Jakarta Sans", system-ui, sans-serif';
  const merchantText = qrisData.merchant.slice(0, 32);
  ctx.fillText(merchantText, width / 2, 168);

  ctx.fillStyle = '#4B5563';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(qrisData.kota, width / 2, 206);

  // Generate QR Canvas dengan quiet zone putih
  const qrSize = 460;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, qrisData.raw, {
    width: qrSize,
    margin: 3,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111827',
      light: '#FFFFFF',
    },
  });

  const qrX = (width - qrSize) / 2;
  const qrY = 236;

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 3;
  ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Info Nominal & NMID
  const nominalText =
    nominalLabel ||
    qrisData.nominalFormatted ||
    'Nominal diisi di aplikasi pembayaran';

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(nominalText, width / 2, 764);

  if (qrisData.nmid) {
    ctx.fillStyle = '#4B5563';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`NMID: ${qrisData.nmid}`, width / 2, 812);
  }

  ctx.fillStyle = '#6B7280';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Unggah atau bagikan gambar ini ke aplikasi pembayaran Anda',
    width / 2,
    864
  );

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Gagal mengonversi gambar QRIS ke PNG.'));
    }, 'image/png');
  });

  return {
    dataUrl,
    blob,
    filename: `qris-${sanitizeFilename(qrisData.merchant)}.png`,
  };
}
