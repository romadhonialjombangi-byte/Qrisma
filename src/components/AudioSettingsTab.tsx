import React from 'react';
import {
  Bell,
  Minus,
  Plus,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HapticPattern, ToneKind, VoiceConfig } from '../utils/speechAndHaptics';

interface AudioSettingsTabProps {
  voiceConfig: VoiceConfig;
  onUpdateConfig: (patch: Partial<VoiceConfig>) => void;
  announce: (message: string, force?: boolean) => void;
  feedback: (haptic: HapticPattern, tone: ToneKind) => void;
}

export const AudioSettingsTab: React.FC<AudioSettingsTabProps> = ({
  voiceConfig,
  onUpdateConfig,
  announce,
  feedback,
}) => {
  const adjustRate = (delta: number) => {
    const next = Math.round(Math.min(1.6, Math.max(0.6, voiceConfig.rate + delta)) * 10) / 10;
    onUpdateConfig({ rate: next });
    feedback('tap', 'tap');
    announce(`Kecepatan suara diatur ke ${next} kali.`, true);
  };

  const adjustPitch = (delta: number) => {
    const next = Math.round(Math.min(1.4, Math.max(0.7, voiceConfig.pitch + delta)) * 10) / 10;
    onUpdateConfig({ pitch: next });
    feedback('tap', 'tap');
    announce(`Nada suara diatur ke ${next}.`, true);
  };

  const handleTestVoiceAndHaptic = () => {
    feedback('success', 'success');
    announce(
      `Uji suara Qrisma berhasil. Kecepatan suara ${voiceConfig.rate} kali, nada suara ${voiceConfig.pitch}. Aplikasi siap mendampingi pembayaran QRIS Anda.`,
      true
    );
  };

  return (
    <section aria-labelledby="audio-heading" className="space-y-3.5">
      <div>
        <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
          Aksesibilitas Suara &amp; Getar
        </p>
        <h2
          id="audio-heading"
          className="mt-0.5 text-lg font-extrabold tracking-tight text-gray-900 dark:text-white text-balance"
        >
          Pengaturan Suara
        </h2>
      </div>

      {/* Sakelar Utama */}
      <div className="space-y-2.5">
        <button
          type="button"
          role="switch"
          aria-checked={voiceConfig.enabled}
          onClick={() => {
            const next = !voiceConfig.enabled;
            onUpdateConfig({ enabled: next });
            feedback('tap', 'tap');
            if (next) {
              setTimeout(() => {
                announce('Panduan suara diaktifkan.', true);
              }, 30);
            }
          }}
          className="w-full min-h-[54px] p-3.5 rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-amber-500 dark:hover:border-amber-400"
        >
          <div className="flex items-center gap-3">
            {voiceConfig.enabled ? (
              <Volume2 className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="w-5 h-5 text-gray-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
            )}
            <div>
              <p className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white">
                Panduan Suara (TTS)
              </p>
              <p className="text-xs font-semibold text-gray-600 dark:text-zinc-400">
                Membacakan arah kamera dan info merchant
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
              voiceConfig.enabled
                ? 'bg-[#F59E0B] text-[#111827]'
                : 'bg-gray-200 dark:bg-zinc-800 text-gray-800 dark:text-zinc-200'
            }`}
          >
            {voiceConfig.enabled ? 'Aktif' : 'Mati'}
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={voiceConfig.soundEffectsEnabled}
          onClick={() => {
            const next = !voiceConfig.soundEffectsEnabled;
            onUpdateConfig({ soundEffectsEnabled: next });
            if (next) feedback('proximity', 'proximity');
            announce(next ? 'Efek nada akustik aktif.' : 'Efek nada akustik dimatikan.', true);
          }}
          className="w-full min-h-[54px] p-3.5 rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-amber-500 dark:hover:border-amber-400"
        >
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white">
                Efek Nada Akustik
              </p>
              <p className="text-xs font-semibold text-gray-600 dark:text-zinc-400">
                Bunyi tanda saat kode QRIS terdeteksi
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
              voiceConfig.soundEffectsEnabled
                ? 'bg-[#F59E0B] text-[#111827]'
                : 'bg-gray-200 dark:bg-zinc-800 text-gray-800 dark:text-zinc-200'
            }`}
          >
            {voiceConfig.soundEffectsEnabled ? 'Aktif' : 'Mati'}
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={voiceConfig.hapticsEnabled}
          onClick={() => {
            const next = !voiceConfig.hapticsEnabled;
            onUpdateConfig({ hapticsEnabled: next });
            if (next) feedback('detect', 'tap');
            announce(next ? 'Umpan balik getar diaktifkan.' : 'Umpan balik getar dimatikan.', true);
          }}
          className="w-full min-h-[54px] p-3.5 rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-amber-500 dark:hover:border-amber-400"
        >
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white">
                Umpan Balik Getar (Haptik)
              </p>
              <p className="text-xs font-semibold text-gray-600 dark:text-zinc-400">
                Getaran saat tombol ditekan atau QRIS terbaca
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
              voiceConfig.hapticsEnabled
                ? 'bg-[#F59E0B] text-[#111827]'
                : 'bg-gray-200 dark:bg-zinc-800 text-gray-800 dark:text-zinc-200'
            }`}
          >
            {voiceConfig.hapticsEnabled ? 'Aktif' : 'Mati'}
          </span>
        </button>
      </div>

      {/* Pengaturan Kecepatan Suara */}
      <div className="rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="speech-rate-range"
            className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white"
          >
            Kecepatan Suara
          </label>
          <span className="text-base font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
            {voiceConfig.rate.toFixed(1)}x
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => adjustRate(-0.1)}
            aria-label="Kurangi kecepatan suara"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-gray-900 dark:border-white bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white flex items-center justify-center cursor-pointer hover:bg-gray-100 dark:hover:bg-zinc-800"
          >
            <Minus className="w-5 h-5" aria-hidden="true" />
          </button>

          <input
            id="speech-rate-range"
            type="range"
            min="0.6"
            max="1.6"
            step="0.1"
            value={voiceConfig.rate}
            onChange={(e) => onUpdateConfig({ rate: Number(e.target.value) })}
            className="w-full h-2.5 accent-amber-500 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => adjustRate(0.1)}
            aria-label="Tambah kecepatan suara"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-gray-900 dark:border-white bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white flex items-center justify-center cursor-pointer hover:bg-gray-100 dark:hover:bg-zinc-800"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Pengaturan Nada Suara (Pitch) */}
      <div className="rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="speech-pitch-range"
            className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white"
          >
            Nada Suara (Pitch)
          </label>
          <span className="text-base font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
            {voiceConfig.pitch.toFixed(1)}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => adjustPitch(-0.1)}
            aria-label="Turunkan nada suara"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-gray-900 dark:border-white bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white flex items-center justify-center cursor-pointer hover:bg-gray-100 dark:hover:bg-zinc-800"
          >
            <Minus className="w-5 h-5" aria-hidden="true" />
          </button>

          <input
            id="speech-pitch-range"
            type="range"
            min="0.7"
            max="1.4"
            step="0.1"
            value={voiceConfig.pitch}
            onChange={(e) => onUpdateConfig({ pitch: Number(e.target.value) })}
            className="w-full h-2.5 accent-amber-500 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => adjustPitch(0.1)}
            aria-label="Naikkan nada suara"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-gray-900 dark:border-white bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white flex items-center justify-center cursor-pointer hover:bg-gray-100 dark:hover:bg-zinc-800"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Tombol Uji Suara & Getar */}
      <button
        type="button"
        onClick={handleTestVoiceAndHaptic}
        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-[#111827] font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
      >
        <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span>Uji Suara &amp; Getar</span>
      </button>
    </section>
  );
};
