import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Volume2,
} from 'lucide-react';
import { QrisData } from '../utils/qrisParser';
import { HapticPattern, ToneKind } from '../utils/speechAndHaptics';

interface VerifyStepProps {
  qrisData: QrisData | null;
  onBackToScanner: () => void;
  onConfirmAndPay: () => void;
  onRescan: () => void;
  announce: (message: string, force?: boolean) => void;
  feedback: (haptic: HapticPattern, tone: ToneKind) => void;
}

function buildVerifySpeech(data: QrisData): string {
  const nominalSpeech = data.nominalFormatted
    ? `Nominal ${data.nominalFormatted}.`
    : 'Nominal diisi manual.';
  const crcSpeech =
    data.crcOk === false
      ? 'Kode tidak cocok, sebaiknya pindai ulang.'
      : 'Kode valid. Tekan Konfirmasi Lanjut Bayar.';
  return `${data.merchant}, ${data.kota}. ${nominalSpeech} ${crcSpeech}`;
}

export const VerifyStep: React.FC<VerifyStepProps> = ({
  qrisData,
  onBackToScanner,
  onConfirmAndPay,
  onRescan,
  announce,
  feedback,
}) => {
  const announceRef = useRef(announce);
  announceRef.current = announce;

  useEffect(() => {
    if (!qrisData) return;
    const message = buildVerifySpeech(qrisData);
    const timer = window.setTimeout(() => {
      announceRef.current(message, true);
    }, 360);

    return () => {
      window.clearTimeout(timer);
    };
  }, [qrisData]);

  const handleReadAloud = () => {
    if (!qrisData) return;
    feedback('tap', 'tap');
    announce(buildVerifySpeech(qrisData), true);
  };

  if (!qrisData) {
    return (
      <section aria-labelledby="step2-heading" className="space-y-3.5">
        <div>
          <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
            Langkah 2 dari 3
          </p>
          <h2
            id="step2-heading"
            className="mt-0.5 text-lg font-extrabold tracking-tight text-gray-900 dark:text-white text-balance"
          >
            Verifikasi Merchant QRIS
          </h2>
        </div>

        <div className="rounded-2xl border-2 border-gray-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3.5 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-100 dark:bg-amber-400/20 flex items-center justify-center">
            <ShieldCheck
              className="w-6 h-6 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
          </div>
          <p className="text-sm font-bold text-gray-900 dark:text-white leading-relaxed">
            Belum ada kode QRIS yang dipindai. Silakan pindai QRIS terlebih dahulu di Langkah 1.
          </p>
          <button
            type="button"
            onClick={() => {
              feedback('tap', 'tap');
              onBackToScanner();
            }}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-[#111827] font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Kembali ke Pemindai</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="step2-heading" className="space-y-3.5">
      <div>
        <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
          Langkah 2 dari 3
        </p>
        <h2
          id="step2-heading"
          className="mt-0.5 text-lg font-extrabold tracking-tight text-gray-900 dark:text-white text-balance"
        >
          Verifikasi Merchant QRIS
        </h2>
      </div>

      {/* Kartu Data Merchant Utama */}
      <div className="rounded-2xl border-2 border-gray-900 dark:border-amber-400 bg-white dark:bg-zinc-950 p-4 space-y-3.5">
        <div className="space-y-1 pb-3 border-b border-gray-200 dark:border-zinc-800">
          <p className="text-xs font-bold text-gray-600 dark:text-zinc-400 flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Nama Merchant</span>
          </p>
          <p className="text-xl font-extrabold text-gray-900 dark:text-white leading-tight break-words">
            {qrisData.merchant}
          </p>
        </div>

        <dl className="space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <dt className="text-xs sm:text-sm font-bold text-gray-600 dark:text-zinc-400 flex items-center gap-1.5 shrink-0">
              <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>Kota</span>
            </dt>
            <dd className="text-sm font-extrabold text-gray-900 dark:text-white text-right">
              {qrisData.kota}
            </dd>
          </div>

          <div className="flex items-start justify-between gap-3">
            <dt className="text-xs sm:text-sm font-bold text-gray-600 dark:text-zinc-400 shrink-0">
              Jenis QRIS
            </dt>
            <dd className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white text-right">
              {qrisData.dinamis
                ? 'Dinamis (Nominal Tercantum)'
                : 'Statis (Nominal Diisi Manual)'}
            </dd>
          </div>

          <div className="pt-2.5 border-t border-gray-200 dark:border-zinc-800 space-y-0.5">
            <dt className="text-xs font-bold text-gray-600 dark:text-zinc-400">
              Nominal Pembayaran
            </dt>
            <dd className="text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
              {qrisData.nominalFormatted ?? 'Belum ada (Isi di aplikasi bayar)'}
            </dd>
          </div>

          <div className="pt-2.5 border-t border-gray-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <dt className="text-xs sm:text-sm font-bold text-gray-600 dark:text-zinc-400">
              Keaslian Kode (CRC-16)
            </dt>
            <dd
              className={`inline-flex items-center gap-1.5 font-extrabold text-xs sm:text-sm ${
                qrisData.crcOk === false
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-emerald-800 dark:text-emerald-400'
              }`}
            >
              {qrisData.crcOk === false ? (
                <>
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Tidak Cocok</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{qrisData.crcOk === true ? 'Valid' : 'Terbaca'}</span>
                </>
              )}
            </dd>
          </div>

          {qrisData.nmid && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <dt className="font-bold text-gray-600 dark:text-zinc-400">NMID</dt>
              <dd className="font-mono font-bold text-gray-900 dark:text-zinc-200">
                {qrisData.nmid}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* Peringatan Keamanan */}
      <div
        role="note"
        className={`rounded-xl border-2 p-3 flex items-start gap-2.5 ${
          qrisData.crcOk === false
            ? 'border-red-500 bg-red-50 dark:bg-red-950/60 text-red-950 dark:text-red-100'
            : 'border-amber-400 bg-amber-50 dark:bg-amber-400/15 text-gray-900 dark:text-amber-100'
        }`}
      >
        <ShieldAlert
          className={`w-5 h-5 shrink-0 mt-0.5 ${
            qrisData.crcOk === false
              ? 'text-red-600 dark:text-red-400'
              : 'text-amber-700 dark:text-amber-300'
          }`}
          aria-hidden="true"
        />
        <p className="text-xs sm:text-sm font-semibold leading-snug">
          {qrisData.crcOk === false
            ? 'Kode QRIS kemungkinan rusak atau tidak lengkap. Mohon pindai ulang sebelum melakukan pembayaran.'
            : 'Qrisma tidak pernah meminta atau menyimpan PIN. Pastikan nama merchant sesuai dengan toko tujuan Anda.'}
        </p>
      </div>

      {/* Tombol Aksi */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => {
            feedback('success', 'success');
            onConfirmAndPay();
          }}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-[#111827] font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
        >
          <span>Konfirmasi &amp; Lanjut Bayar</span>
          <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleReadAloud}
            className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border-2 border-gray-900 dark:border-white bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
          >
            <Volume2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>Bacakan Ulang</span>
          </button>

          <button
            type="button"
            onClick={() => {
              feedback('tap', 'tap');
              onRescan();
            }}
            className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Pindai Ulang</span>
          </button>
        </div>
      </div>
    </section>
  );
};
