export interface QrisData {
  merchant: string;
  kota: string;
  kodePos: string | null;
  dinamis: boolean;
  nominalAngka: number | null;
  nominalFormatted: string | null;
  crcOk: boolean | null;
  crcValue: string | null;
  acquirer: string | null;
  nmid: string | null;
  raw: string;
}

/**
 * CRC-16/CCITT-FALSE untuk standar EMVCo QRIS (tag 63).
 */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

export function parseTlvMap(raw: string): Record<string, string> | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('000201')) return null;

  const out: Record<string, string> = {};
  let i = 0;
  while (i + 4 <= trimmed.length) {
    const tag = trimmed.slice(i, i + 2);
    const len = parseInt(trimmed.slice(i + 2, i + 4), 10);
    if (Number.isNaN(len) || len < 0 || i + 4 + len > trimmed.length) {
      return null;
    }
    out[tag] = trimmed.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function parseSubTlv(sub: string): Record<string, string> {
  const out: Record<string, string> = {};
  let i = 0;
  while (i + 4 <= sub.length) {
    const tag = sub.slice(i, i + 2);
    const len = parseInt(sub.slice(i + 2, i + 4), 10);
    if (Number.isNaN(len) || len < 0 || i + 4 + len > sub.length) break;
    out[tag] = sub.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return out;
}

export function formatRupiah(amount: number): string {
  return 'Rp' + Math.round(amount).toLocaleString('id-ID');
}

export function summarizeQris(rawInput: string): QrisData | null {
  const s = rawInput.trim();
  const d = parseTlvMap(s);
  if (!d) return null;

  let crcOk: boolean | null = null;
  const crcValue = d['63'] ? d['63'].toUpperCase() : null;
  if (crcValue && s.length >= 4) {
    const body = s.slice(0, s.length - 4);
    crcOk = crc16(body) === crcValue;
  }

  const dinamis = d['01'] === '12';
  const rawAmount = d['54'] ? Number(d['54']) : null;
  const nominalAngka =
    rawAmount !== null && !Number.isNaN(rawAmount) && rawAmount > 0 ? rawAmount : null;

  let acquirer: string | null = null;
  let nmid: string | null = null;

  // Cek Merchant Account Information tag 26..51 (khususnya 26, 27, 51 untuk QRIS Indonesia)
  for (let t = 26; t <= 51; t++) {
    const key = String(t).padStart(2, '0');
    if (d[key]) {
      const sub = parseSubTlv(d[key]);
      if (sub['00'] && !acquirer) {
        acquirer = sub['00'];
      }
      if (sub['02'] && !nmid) {
        nmid = sub['02'];
      }
    }
  }

  return {
    merchant: d['59'] || 'Tidak tercantum',
    kota: d['60'] || 'Tidak tercantum',
    kodePos: d['61'] || null,
    dinamis,
    nominalAngka,
    nominalFormatted: nominalAngka !== null ? formatRupiah(nominalAngka) : null,
    crcOk,
    crcValue,
    acquirer,
    nmid,
    raw: s,
  };
}

export function buildSampleQris(options: {
  dinamis: boolean;
  amount?: string;
  merchant?: string;
  kota?: string;
}): string {
  const {
    dinamis,
    amount,
    merchant = dinamis ? 'WARUNG CONTOH BU SITI' : 'TOKO KOPI NUSANTARA',
    kota = dinamis ? 'JOMBANG' : 'SURABAYA',
  } = options;

  let payload =
    tlv('00', '01') +
    tlv('01', dinamis ? '12' : '11') +
    tlv(
      '26',
      tlv('00', 'ID.CO.QRIS.WWW') +
        tlv('01', '9360000000000000001') +
        tlv('02', 'ID1020304050607')
    ) +
    tlv('52', '5812') +
    tlv('53', '360') +
    (amount ? tlv('54', amount) : '') +
    tlv('58', 'ID') +
    tlv('59', merchant) +
    tlv('60', kota);

  payload += '6304';
  return payload + crc16(payload);
}

export interface CornerPoint {
  x: number;
  y: number;
}

/**
 * Menghasilkan panduan arah suara dalam Bahasa Indonesia berdasarkan posisi kode QR di kamera.
 */
export function getDirectionalGuide(
  corners: CornerPoint[],
  frameWidth: number,
  frameHeight: number
): { message: string; alignment: 'centered' | 'edge' } {
  if (!corners.length || !frameWidth || !frameHeight) {
    return {
      message: 'Memuat pemindai QRIS...',
      alignment: 'edge',
    };
  }

  let cx = 0;
  let cy = 0;
  let minX = Infinity;
  let maxX = -Infinity;

  for (const p of corners) {
    cx += p.x;
    cy += p.y;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
  }

  cx /= corners.length;
  cy /= corners.length;

  const sizeRatio = (maxX - minX) / frameWidth;
  const fx = cx / frameWidth;
  const fy = cy / frameHeight;

  if (sizeRatio < 0.22) {
    return { message: 'Kode terdeteksi. Dekatkan kamera sedikit.', alignment: 'edge' };
  }
  if (sizeRatio > 0.9) {
    return { message: 'Kode terlalu dekat. Jauhkan kamera sedikit.', alignment: 'edge' };
  }
  if (fx < 0.38) {
    return { message: 'Kode di sebelah kiri. Geser kamera ke kiri.', alignment: 'edge' };
  }
  if (fx > 0.62) {
    return { message: 'Kode di sebelah kanan. Geser kamera ke kanan.', alignment: 'edge' };
  }
  if (fy < 0.38) {
    return { message: 'Kode di bagian atas. Angkat kamera sedikit.', alignment: 'edge' };
  }
  if (fy > 0.62) {
    return { message: 'Kode di bagian bawah. Turunkan kamera sedikit.', alignment: 'edge' };
  }
  return { message: 'Kode di tengah. Tahan kamera tetap stabil.', alignment: 'centered' };
}
