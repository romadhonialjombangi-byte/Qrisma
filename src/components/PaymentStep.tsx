import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  ScanLine,
  Share2,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { formatRupiah, QrisData } from '../utils/qrisParser';
import { GeneratedQrisImage, generateQrisCardImage } from '../utils/qrisImage';
import { HapticPattern, ToneKind } from '../utils/speechAndHaptics';

interface PaymentStepProps {
  qrisData: QrisData | null;
  onStartScan: () => void;
  announce: (message: string, force?: boolean) => void;
  feedback: (haptic: HapticPattern, tone: ToneKind) => void;
}

const WALLET_APPS = [
  { id: 'gopay', name: 'GoPay', hint: 'Menu Bayar / Galeri QRIS', scheme: 'gojek://' },
  { id: 'ovo', name: 'OVO', hint: 'Menu Scan / Galeri QRIS', scheme: 'ovo://' },
  { id: 'dana', name: 'DANA', hint: 'Menu Pindai / Galeri', scheme: 'dana://' },
  { id: 'shopeepay', name: 'ShopeePay', hint: 'Menu Bayar / Galeri', scheme: 'shopeeid://' },
  { id: 'linkaja', name: 'LinkAja', hint: 'Menu Bayar QRIS', scheme: 'linkaja://' },
  { id: 'mbanking', name: 'm-Banking', hint: 'BCA / BRI / Mandiri / BNI', scheme: '' },
];

export const PaymentStep: React.FC<PaymentStepProps> = ({
  qrisData,
  onStartScan,
  announce,
  feedback,
}) => {
  const [customNominal, setCustomNominal] = useState('');
  const [copiedType, setCopiedType] = useState<'summary' | 'raw' | null>(null);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);
  const [showWalletPanel, setShowWalletPanel] = useState(false);
  const [qrisImage, setQrisImage] = useState<GeneratedQrisImage | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

  const parsedCustomNominal =
    qrisData && !qrisData.dinamis && customNominal.trim()
      ? Number(customNominal.replace(/\D/g, ''))
      : null;

  const effectiveNominalText = qrisData
    ? qrisData.nominalFormatted
      ? qrisData.nominalFormatted
      : parsedCustomNominal && parsedCustomNominal > 0
        ? `${formatRupiah(parsedCustomNominal)}`
        : 'Diisi manual di aplikasi bayar'
    : '';

  useEffect(() => {
    let cancelled = false;
    if (!qrisData) {
      setQrisImage(null);
      return;
    }

    setIsGeneratingImage(true);
    generateQrisCardImage(qrisData, effectiveNominalText)
      .then((img) => {
        if (!cancelled) setQrisImage(img);
      })
      .catch(() => {
        if (!cancelled) setQrisImage(null);
      })
      .finally(() => {
        if (!cancelled) setIsGeneratingImage(false);
      });

    return () => {
      cancelled = true;
    };
  }, [qrisData, effectiveNominalText]);

  if (!qrisData) {
    return (
      <section aria-labelledby="step3-heading" className="space-y-3.5">
        <div>
          <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
            Langkah 3 dari 3
          </p>
          <h2
            id="step3-heading"
            className="mt-0.5 text-lg font-extrabold tracking-tight text-gray-900 dark:text-white text-balance"
          >
            Lanjut ke Pembayaran
          </h2>
        </div>

        <div className="rounded-2xl border-2 border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3.5 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-100 dark:bg-amber-400/20 flex items-center justify-center">
            <Wallet
              className="w-6 h-6 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
          </div>
          <p className="text-sm font-bold text-gray-900 dark:text-white leading-relaxed">
            Belum ada data QRIS aktif. Silakan pindai kode QRIS terlebih dahulu untuk melanjutkan pembayaran.
          </p>
          <button
            type="button"
            onClick={() => {
              feedback('tap', 'tap');
              onStartScan();
            }}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-[#111827] font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer"
          >
            <ScanLine className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Mulai Pindai QRIS</span>
          </button>
        </div>
      </section>
    );
  }

  const summaryText = [
    `Pembayaran QRIS - ${qrisData.merchant}`,
    `Kota: ${qrisData.kota}`,
    `Nominal: ${effectiveNominalText}`,
    `Kode QRIS: ${qrisData.raw}`,
  ].join('\n');

  const copyToClipboard = async (
    text: string,
    type: 'summary' | 'raw',
    spokenMessage: string
  ) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedType(type);
        feedback('success', 'success');
        if (spokenMessage) announce(spokenMessage, true);
        window.setTimeout(() => setCopiedType(null), 2200);
      }
    } catch {
      feedback('error', 'error');
      announce(
        'Gagal menyalin otomatis. Anda tetap dapat mengunduh atau membagikan gambar QRIS.',
        true
      );
    }
  };

  const handleDownloadImage = async () => {
    feedback('tap', 'tap');
    try {
      const img = qrisImage ?? (await generateQrisCardImage(qrisData, effectiveNominalText));
      const link = document.createElement('a');
      link.href = img.dataUrl;
      link.download = img.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      feedback('success', 'success');
      setLaunchNotice(
        `Gambar QRIS (${img.filename}) berhasil diunduh. Buka aplikasi pembayaran lalu pilih unggah gambar dari galeri.`
      );
      announce(
        'Gambar QRIS tersimpan. Buka aplikasi bayar, lalu pilih unggah dari galeri.',
        true
      );
    } catch {
      feedback('error', 'error');
      announce('Gagal mengunduh gambar QRIS.', true);
    }
  };

  const handleShareImage = async () => {
    feedback('tap', 'tap');
    try {
      const img = qrisImage ?? (await generateQrisCardImage(qrisData, effectiveNominalText));
      const file = new File([img.blob], img.filename, { type: 'image/png' });

      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `QRIS ${qrisData.merchant}`,
          text: `Pembayaran QRIS ${qrisData.merchant} (${effectiveNominalText})`,
        });
        feedback('success', 'success');
        announce('Pilih aplikasi pembayaran untuk mengirim gambar QRIS.', true);
        return;
      }

      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: `QRIS ${qrisData.merchant}`,
          text: summaryText,
        });
        feedback('success', 'success');
        announce('Ringkasan QRIS dibagikan.', true);
        return;
      }

      // Fallback untuk browser desktop yang tidak mendukung Web Share API
      await handleDownloadImage();
      setLaunchNotice(
        'Browser ini tidak mendukung berbagi langsung. Gambar QRIS sudah diunduh agar dapat Anda kirim atau unggah ke aplikasi pembayaran.'
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      feedback('error', 'error');
      announce('Gagal membagikan. Gunakan tombol Download Gambar.', true);
    }
  };

  const handleContinuePayment = async () => {
    feedback('success', 'success');
    setShowWalletPanel(true);
    await copyToClipboard(summaryText, 'summary', '');
    setLaunchNotice(
      `Siap membayar ke ${qrisData.merchant}. Pilih aplikasi pembayaran di bawah, atau gunakan Bagikan/Download Gambar QRIS untuk langsung dipindai dari galeri.`
    );
    announce(
      `Bayar ke ${qrisData.merchant}, ${effectiveNominalText}. Pilih dompet digital atau Bagikan Gambar.`,
      true
    );
  };

  const handleWalletSelect = async (app: (typeof WALLET_APPS)[number]) => {
    await copyToClipboard(
      summaryText,
      'summary',
      `Detail disalin. Buka ${app.name}, pilih ${app.hint}.`
    );
    setLaunchNotice(
      `Detail QRIS ${qrisData.merchant} disalin. Buka ${app.name} lalu pilih ${app.hint} untuk membayar.`
    );

    if (app.scheme) {
      const a = document.createElement('a');
      a.href = app.scheme;
      a.click();
    }
  };

  return (
    <section aria-labelledby="step3-heading" className="space-y-3.5">
      <div>
        <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
          Langkah 3 dari 3
        </p>
        <h2
          id="step3-heading"
          className="mt-0.5 text-lg font-extrabold tracking-tight text-gray-900 dark:text-white text-balance"
        >
          Lanjut ke Pembayaran
        </h2>
      </div>

      {/* Ringkasan Merchant Terverifikasi + Pratinjau Gambar QRIS */}
      <div className="rounded-2xl border-2 border-emerald-600 dark:border-emerald-400 bg-white dark:bg-zinc-950 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-extrabold text-xs">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Merchant Terverifikasi</span>
          </span>
          <span className="text-xs font-bold text-gray-500 dark:text-zinc-400">
            {qrisData.dinamis ? 'Dinamis' : 'Statis'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Thumbnail Kartu QRIS */}
          <div className="w-20 h-24 rounded-xl border border-gray-300 dark:border-zinc-700 bg-white shrink-0 overflow-hidden flex items-center justify-center">
            {qrisImage ? (
              <img
                src={qrisImage.dataUrl}
                alt={`Gambar QRIS untuk ${qrisData.merchant}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <QrCode
                className={`w-8 h-8 text-gray-400 ${isGeneratingImage ? 'opacity-60' : ''}`}
                aria-hidden="true"
              />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-base font-extrabold text-gray-900 dark:text-white leading-snug truncate">
              {qrisData.merchant}
            </p>
            <p className="text-xs font-semibold text-gray-600 dark:text-zinc-400 truncate">
              {qrisData.kota}
            </p>
            <p className="pt-1 text-lg font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
              {effectiveNominalText}
            </p>
          </div>
        </div>

        {!qrisData.dinamis && (
          <div className="pt-1 space-y-1">
            <label
              htmlFor="nominal-statis-input"
              className="block text-xs font-bold text-gray-800 dark:text-zinc-200"
            >
              Catat Nominal Rencana Bayar (Opsional)
            </label>
            <input
              id="nominal-statis-input"
              type="text"
              inputMode="numeric"
              value={customNominal}
              onChange={(e) => setCustomNominal(e.target.value.replace(/\D/g, ''))}
              placeholder="Contoh: 15000"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-black text-gray-900 dark:text-white text-base font-bold tabular-nums"
            />
          </div>
        )}
      </div>

      {/* Tombol Utama: Lanjutkan Pembayaran */}
      <button
        type="button"
        onClick={handleContinuePayment}
        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-[#111827] font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
      >
        <span>Lanjutkan Pembayaran</span>
        <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
      </button>

      {/* Tombol Bagikan Gambar & Download Gambar */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleShareImage}
          className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border-2 border-gray-900 dark:border-amber-400 bg-white dark:bg-zinc-950 text-gray-900 dark:text-amber-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Bagikan Gambar</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadImage}
          className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border-2 border-gray-900 dark:border-white bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Download Gambar</span>
        </button>
      </div>

      {/* Salin Ringkasan & Kode Mentah */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() =>
            copyToClipboard(
              summaryText,
              'summary',
              'Ringkasan pembayaran berhasil disalin.'
            )
          }
          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          {copiedType === 'summary' ? (
            <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{copiedType === 'summary' ? 'Ringkasan Disalin' : 'Salin Ringkasan'}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            copyToClipboard(qrisData.raw, 'raw', 'Kode teks QRIS mentah disalin.')
          }
          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          {copiedType === 'raw' ? (
            <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{copiedType === 'raw' ? 'Kode Disalin' : 'Salin Kode QRIS'}</span>
        </button>
      </div>

      {launchNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border-2 border-amber-500 bg-amber-50 dark:bg-amber-400/20 p-3 text-xs font-bold text-gray-900 dark:text-amber-100 leading-snug"
        >
          {launchNotice}
        </div>
      )}

      {/* Panel Pilihan Aplikasi Pembayaran */}
      <div className="space-y-2 pt-0.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
            Buka Aplikasi Pembayaran
          </h3>
          {!showWalletPanel && (
            <button
              type="button"
              onClick={() => setShowWalletPanel(true)}
              className="text-xs font-bold text-amber-700 dark:text-amber-400 underline cursor-pointer min-h-[36px] px-1"
            >
              Lihat Daftar
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {WALLET_APPS.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => handleWalletSelect(app)}
              className="min-h-[54px] p-2.5 rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-left flex flex-col justify-between gap-0.5 hover:border-amber-500 dark:hover:border-amber-400 active:scale-[0.99] transition-transform cursor-pointer"
            >
              <span className="flex items-center justify-between gap-1.5 font-extrabold text-xs sm:text-sm text-gray-900 dark:text-white">
                <span>{app.name}</span>
                <ExternalLink
                  className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                  aria-hidden="true"
                />
              </span>
              <span className="text-[11px] font-semibold text-gray-600 dark:text-zinc-400 truncate">
                {app.hint}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
