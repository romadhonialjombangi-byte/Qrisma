import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Moon,
  ScanLine,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { QrisData } from './utils/qrisParser';
import {
  HapticPattern,
  playTone,
  speakIndonesian,
  stopSpeaking,
  ToneKind,
  triggerHaptic,
  VoiceConfig,
} from './utils/speechAndHaptics';
import { ScannerStep } from './components/ScannerStep';
import { VerifyStep } from './components/VerifyStep';
import { PaymentStep } from './components/PaymentStep';
import { AudioSettingsTab } from './components/AudioSettingsTab';

type ActiveTab = 'scan' | 'verify' | 'pay' | 'audio';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');
  const [darkMode, setDarkMode] = useState(false);
  const [qrisData, setQrisData] = useState<QrisData | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const [voiceConfig, setVoiceConfig] = useState<VoiceConfig>({
    enabled: true,
    soundEffectsEnabled: true,
    hapticsEnabled: true,
    rate: 1.0,
    pitch: 1.0,
  });

  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const announce = useCallback(
    (message: string, force = true) => {
      setLiveAnnouncement(message);
      speakIndonesian(message, voiceConfig, force);
    },
    [voiceConfig]
  );

  const feedback = useCallback(
    (haptic: HapticPattern, tone: ToneKind) => {
      triggerHaptic(haptic, voiceConfig.hapticsEnabled);
      playTone(tone, voiceConfig.soundEffectsEnabled);
    },
    [voiceConfig.hapticsEnabled, voiceConfig.soundEffectsEnabled]
  );

  const handleToggleVoice = () => {
    const next = !voiceConfig.enabled;
    setVoiceConfig((prev) => ({ ...prev, enabled: next }));
    triggerHaptic('tap', voiceConfig.hapticsEnabled);
    playTone('tap', voiceConfig.soundEffectsEnabled);
    if (!next) {
      stopSpeaking();
      setLiveAnnouncement('Panduan suara dimatikan.');
    } else {
      setLiveAnnouncement('Panduan suara diaktifkan.');
      speakIndonesian('Suara Qrisma aktif.', {
        enabled: true,
        rate: voiceConfig.rate,
        pitch: voiceConfig.pitch,
      });
    }
  };

  const handleToggleContrastMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    feedback('tap', 'tap');
    announce(
      next ? 'Mode kontras gelap aktif.' : 'Mode terang aktif.',
      true
    );
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    feedback('tap', 'tap');
    switch (tab) {
      case 'scan':
        announce('Langkah 1, pindai QRIS.', true);
        break;
      case 'verify':
        if (qrisData) {
          const nom = qrisData.nominalFormatted
            ? `Nominal ${qrisData.nominalFormatted}.`
            : 'Nominal diisi manual.';
          announce(
            `Langkah 2, verifikasi ${qrisData.merchant}, ${qrisData.kota}. ${nom}`,
            true
          );
        } else {
          announce(
            'Langkah 2. Belum ada QRIS, silakan pindai dulu.',
            true
          );
        }
        break;
      case 'pay':
        if (qrisData) {
          announce(
            `Langkah 3, bayar ke ${qrisData.merchant}. Tekan Bagikan atau Download Gambar.`,
            true
          );
        } else {
          announce(
            'Langkah 3. Pindai QRIS dulu sebelum membayar.',
            true
          );
        }
        break;
      case 'audio':
        announce('Pengaturan suara dan getar.', true);
        break;
    }
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQrisDetected = (data: QrisData) => {
    setQrisData(data);
    setActiveTab('verify');
    const nominalText = data.nominalFormatted ?? 'Nominal diisi manual';
    setLiveAnnouncement(`QRIS berhasil: ${data.merchant}, ${nominalText}.`);
  };

  const handleConfirmAndPay = () => {
    setActiveTab('pay');
    if (qrisData) {
      announce(
        `Bayar ke ${qrisData.merchant}. Tekan Bagikan Gambar atau Download Gambar.`,
        true
      );
    }
  };

  const handleRescan = () => {
    setQrisData(null);
    setLastError(null);
    setActiveTab('scan');
    announce('Siap pindai ulang.', true);
  };

  const updateVoiceConfig = (patch: Partial<VoiceConfig>) => {
    setVoiceConfig((prev) => ({ ...prev, ...patch }));
  };

  const currentStepIndex =
    activeTab === 'scan' ? 1 : activeTab === 'verify' ? 2 : activeTab === 'pay' ? 3 : 0;

  return (
    <div className="min-h-dvh bg-[#EEF0F3] dark:bg-black transition-colors duration-150">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#F59E0B] focus:text-[#111827] focus:font-extrabold"
      >
        Lewati ke konten utama
      </a>

      {/* Pembaca Layar Live Region */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Kontainer Mobile Ringkas & Terpusat */}
      <div className="max-w-[420px] mx-auto min-h-dvh bg-[#F8F9FA] dark:bg-[#050505] text-[#111827] dark:text-white sm:border-x sm:border-gray-200 dark:sm:border-zinc-800 flex flex-col">
        {/* 1. Sticky Top Header */}
        <header className="sticky top-0 z-30 h-12 px-3.5 flex items-center justify-between gap-4 bg-[#F8F9FA]/95 dark:bg-black/95 backdrop-blur-md border-b border-gray-200 dark:border-zinc-800">
          <h1 className="text-lg font-extrabold tracking-tight text-[#111827] dark:text-white whitespace-nowrap shrink-0">
            Qrisma
          </h1>

          <button
            type="button"
            onClick={handleToggleVoice}
            aria-pressed={voiceConfig.enabled}
            className={`min-h-[36px] px-3 rounded-full font-extrabold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              voiceConfig.enabled
                ? 'bg-[#F59E0B] hover:bg-amber-400 text-[#111827]'
                : 'border-2 border-gray-400 dark:border-zinc-600 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-200'
            }`}
          >
            {voiceConfig.enabled ? (
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{voiceConfig.enabled ? 'Suara Aktif' : 'Suara Mati'}</span>
          </button>
        </header>

        {/* Sub-header & Konten Utama */}
        <main
          id="konten-utama"
          ref={mainRef}
          className="flex-1 px-3.5 pt-3 pb-20 space-y-3.5"
        >
          {/* Sub-header ringkas */}
          <div className="flex items-center justify-between gap-2.5">
            <p className="text-xs font-medium text-gray-700 dark:text-zinc-300 leading-snug">
              Pindai, verifikasi, unduh atau bagikan QRIS ke aplikasi bayar.
            </p>

            <button
              type="button"
              onClick={handleToggleContrastMode}
              aria-pressed={darkMode}
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl border-2 border-gray-900 dark:border-amber-400 bg-white dark:bg-zinc-950 text-gray-900 dark:text-amber-300 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900 transition-colors"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{darkMode ? 'Mode Terang' : 'Kontras Gelap'}</span>
            </button>
          </div>

          {/* 2. Step Progress Indicator (Segmented Pill Bar) */}
          {activeTab !== 'audio' && (
            <div
              role="tablist"
              aria-label="Tahapan Pembayaran QRIS"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-gray-200/80 dark:bg-zinc-900 border border-gray-300 dark:border-zinc-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={currentStepIndex === 1}
                onClick={() => handleSelectTab('scan')}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden transition-colors cursor-pointer ${
                  currentStepIndex === 1
                    ? 'bg-[#F59E0B] text-[#111827] shadow-sm'
                    : 'text-gray-700 dark:text-zinc-300 hover:text-gray-950 dark:hover:text-white'
                }`}
              >
                <ScanLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">1. Cari QRIS</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={currentStepIndex === 2}
                onClick={() => handleSelectTab('verify')}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden transition-colors cursor-pointer ${
                  currentStepIndex === 2
                    ? 'bg-[#F59E0B] text-[#111827] shadow-sm'
                    : 'text-gray-700 dark:text-zinc-300 hover:text-gray-950 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">2. Verifikasi</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={currentStepIndex === 3}
                onClick={() => handleSelectTab('pay')}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden transition-colors cursor-pointer ${
                  currentStepIndex === 3
                    ? 'bg-[#F59E0B] text-[#111827] shadow-sm'
                    : 'text-gray-700 dark:text-zinc-300 hover:text-gray-950 dark:hover:text-white'
                }`}
              >
                <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">3. Bayar</span>
              </button>
            </div>
          )}

          {/* Konten Langkah Aktif */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'scan' && (
                <ScannerStep
                  onQrisDetected={handleQrisDetected}
                  announce={announce}
                  feedback={feedback}
                  lastError={lastError}
                  setLastError={setLastError}
                />
              )}

              {activeTab === 'verify' && (
                <VerifyStep
                  qrisData={qrisData}
                  onBackToScanner={() => handleSelectTab('scan')}
                  onConfirmAndPay={handleConfirmAndPay}
                  onRescan={handleRescan}
                  announce={announce}
                  feedback={feedback}
                />
              )}

              {activeTab === 'pay' && (
                <PaymentStep
                  qrisData={qrisData}
                  onStartScan={() => handleSelectTab('scan')}
                  announce={announce}
                  feedback={feedback}
                />
              )}

              {activeTab === 'audio' && (
                <AudioSettingsTab
                  voiceConfig={voiceConfig}
                  onUpdateConfig={updateVoiceConfig}
                  announce={announce}
                  feedback={feedback}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* 3. Fixed Bottom Navigation Bar */}
        <nav
          aria-label="Navigasi Utama"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[420px] z-40 h-14 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t-2 border-gray-200 dark:border-zinc-800 grid grid-cols-4"
        >
          <button
            type="button"
            onClick={() => handleSelectTab('scan')}
            aria-current={activeTab === 'scan' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
              activeTab === 'scan'
                ? 'text-amber-700 dark:text-amber-400 bg-amber-50/90 dark:bg-amber-400/15'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <ScanLine className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Pindai</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('verify')}
            aria-current={activeTab === 'verify' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
              activeTab === 'verify'
                ? 'text-amber-700 dark:text-amber-400 bg-amber-50/90 dark:bg-amber-400/15'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Verifikasi</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('pay')}
            aria-current={activeTab === 'pay' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
              activeTab === 'pay'
                ? 'text-amber-700 dark:text-amber-400 bg-amber-50/90 dark:bg-amber-400/15'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Bayar</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('audio')}
            aria-current={activeTab === 'audio' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
              activeTab === 'audio'
                ? 'text-amber-700 dark:text-amber-400 bg-amber-50/90 dark:bg-amber-400/15'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Suara</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
