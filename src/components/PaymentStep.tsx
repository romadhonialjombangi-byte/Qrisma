import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  QrCode,
  ScanLine,
  Share2,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { QrisData } from '../utils/qrisParser';
import { GeneratedQrisImage, generateQrisCardImage } from '../utils/qrisImage';
import { HapticPattern, ToneKind } from '../utils/speechAndHaptics';

interface PaymentStepProps {
  qrisData: QrisData | null;
  onStartScan: () => void;
  announce: (message: string, force?: boolean) => void;
  feedback: (haptic: HapticPattern, tone: ToneKind) => void;
}

interface WalletApp {
  id: string;
  name: string;
  hint: string;
  scheme: string;
  supported: boolean;
}

const WALLET_APPS: WalletApp[] = [
  {
    id: 'dana',
    name: 'DANA',
    hint: 'Terhubung · Langsung Bayar',
    scheme: 'dana://',
    supported: true,
  },
  {
    id: 'shopeepay',
    name: 'ShopeePay',
    hint: 'Terhubung · Langsung Bayar',
    scheme: 'shopeeid://',
    supported: true,
  },
  {
    id: 'mbanking',
    name: 'm-Banking',
    hint: 'Belum ada kerja sama',
    scheme: '',
    supported: false,
  },
  {
    id: 'linkaja',
    name: 'LinkAja',
    hint: 'Belum ada kerja sama',
    scheme: '',
    supported: false,
  },
  {
    id: 'ovo',
    name: 'OVO',
    hint: 'Belum ada kerja sama',
    scheme: '',
    supported: false,
  },
  {
    id: 'gopay',
    name: 'GoPay',
    hint: 'Belum ada kerja sama',
    scheme: '',
    supported: false,
  },
];

export const PaymentStep: React.FC<PaymentStepProps> = ({
  qrisData,
  onStartScan,
  announce,
  feedback,
}) => {
  const [notice, setNotice] = useState<{
    kind: 'info' | 'unavailable';
    text: string;
  } | null>(null);
  const [qrisImage, setQrisImage] = useState<GeneratedQrisImage | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const walletSectionRef = useRef<HTMLDivElement | null>(null);

  const effectiveNominalText = qrisData
    ? qrisData.nominalFormatted ?? 'Diisi manual di aplikasi bayar'
    : '';

  useEffect(() => {
    let cancelled = false;
    if (!qrisData) {
      setQrisImage(null);
      setNotice(null);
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

  const triggerDownload = (img: GeneratedQrisImage) => {
    const link = document.createElement('a');
    link.href = img.dataUrl;
    link.download = img.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadImage = async () => {
    feedback('tap', 'tap');
    try {
      const img = qrisImage ?? (await generateQrisCardImage(qrisData, effectiveNominalText));
      triggerDownload(img);

      feedback('success', 'success');
      setNotice({
        kind: 'info',
        text: `Gambar QRIS (${img.filename}) berhasil diunduh. Anda bisa membukanya lewat galeri aplikasi pembayaran.`,
      });
      announce(
        'Gambar QRIS tersimpan. Buka aplikasi bayar, lalu pilih gambar dari galeri.',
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
        announce('Pilih DANA atau ShopeePay untuk mengirim gambar QRIS.', true);
        return;
      }

      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: `QRIS ${qrisData.merchant}`,
          text: `Pembayaran QRIS ${qrisData.merchant} - ${effectiveNominalText}`,
        });
        feedback('success', 'success');
        announce('Menu berbagi dibuka.', true);
        return;
      }

      triggerDownload(img);
      setNotice({
        kind: 'info',
        text: 'Perangkat ini mengunduh gambar QRIS secara otomatis karena browser desktop tidak mendukung berbagi langsung.',
      });
      announce('Gambar QRIS diunduh untuk dikirim ke aplikasi pembayaran.', true);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      feedback('error', 'error');
      announce('Gagal membagikan. Gunakan tombol Download Gambar.', true);
    }
  };

  const handleContinuePayment = () => {
    feedback('success', 'success');
    walletSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setNotice({
      kind: 'info',
      text: `Siap membayar ke ${qrisData.merchant}. Pilih DANA atau ShopeePay di bawah untuk menuju pembayaran langsung, atau gunakan Bagikan Gambar.`,
    });
    announce(
      `Siap bayar ke ${qrisData.merchant}. Pilih DANA atau ShopeePay di bawah untuk langsung membayar.`,
      true
    );
  };

  const handleWalletSelect = async (app: WalletApp) => {
    if (!app.supported) {
      feedback('error', 'error');
      const unavailableMsg = `Maaf, kami belum bisa menghubungkan pembayaran langsung ke ${app.name} karena belum ada kerja sama resmi. Silakan gunakan tombol Bagikan Gambar atau Download Gambar.`;
      setNotice({
        kind: 'unavailable',
        text: unavailableMsg,
      });
      announce(
        `Maaf, pembayaran langsung ke ${app.name} belum bisa karena belum ada kerja sama. Gunakan Bagikan Gambar atau Download Gambar.`,
        true
      );
      return;
    }

    // Aplikasi yang sudah terhubung langsung (DANA & ShopeePay)
    feedback('success', 'success');
    try {
      const img = qrisImage ?? (await generateQrisCardImage(qrisData, effectiveNominalText));
      const file = new File([img.blob], img.filename, { type: 'image/png' });

      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        setNotice({
          kind: 'info',
          text: `Mengarahkan gambar QRIS langsung ke ${app.name}. Pilih ikon ${app.name} pada menu sistem untuk langsung bayar.`,
        });
        announce(`Pilih ${app.name} pada menu kirim untuk langsung membayar.`, true);
        await navigator.share({
          files: [file],
          title: `Bayar QRIS ${qrisData.merchant} via ${app.name}`,
          text: `Pembayaran QRIS ${qrisData.merchant} (${effectiveNominalText})`,
        });
        return;
      }

      triggerDownload(img);
      setNotice({
        kind: 'info',
        text: `Menuju pembayaran di aplikasi ${app.name}. Gambar QRIS juga telah disimpan jika aplikasi meminta pilih dari galeri.`,
      });
      announce(`Membuka aplikasi ${app.name} untuk pembayaran.`, true);

      if (app.scheme) {
        const a = document.createElement('a');
        a.href = app.scheme;
        a.click();
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      feedback('error', 'error');
      setNotice({
        kind: 'info',
        text: `Menuju pembayaran ${app.name}. Jika belum terbuka otomatis, gunakan tombol Bagikan Gambar atau Download Gambar.`,
      });
      if (app.scheme) {
        const a = document.createElement('a');
        a.href = app.scheme;
        a.click();
      }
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

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border-2 p-3 flex items-start gap-2.5 text-xs font-bold leading-snug ${
            notice.kind === 'unavailable'
              ? 'border-red-500 bg-red-50 dark:bg-red-950/60 text-red-950 dark:text-red-100'
              : 'border-amber-500 bg-amber-50 dark:bg-amber-400/20 text-gray-900 dark:text-amber-100'
          }`}
        >
          {notice.kind === 'unavailable' ? (
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Panel Pilihan Aplikasi Pembayaran */}
      <div
        id="aplikasi-pembayaran"
        ref={walletSectionRef}
        className="space-y-2 pt-0.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
            Buka Aplikasi Pembayaran
          </h3>
          <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
            DANA &amp; ShopeePay aktif
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {WALLET_APPS.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => handleWalletSelect(app)}
              className={`min-h-[54px] p-2.5 rounded-xl border-2 text-left flex flex-col justify-between gap-0.5 active:scale-[0.99] transition-transform cursor-pointer ${
                app.supported
                  ? 'border-amber-500 dark:border-amber-400 bg-amber-50/60 dark:bg-amber-400/10 hover:bg-amber-50 dark:hover:bg-amber-400/20'
                  : 'border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 hover:border-gray-400 dark:hover:border-zinc-600'
              }`}
            >
              <span className="flex items-center justify-between gap-1.5 font-extrabold text-xs sm:text-sm text-gray-900 dark:text-white">
                <span>{app.name}</span>
                {app.supported ? (
                  <ExternalLink
                    className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="w-3.5 h-3.5 text-gray-400 dark:text-zinc-500 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </span>
              <span
                className={`text-[11px] font-semibold truncate ${
                  app.supported
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-gray-500 dark:text-zinc-400'
                }`}
              >
                {app.hint}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
