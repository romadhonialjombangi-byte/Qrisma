import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CheckCircle2,
  Compass,
  ImageUp,
  Loader2,
  Radio,
  ScanLine,
  StopCircle,
  Volume2,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';
import {
  getDirectionalGuide,
  QrisData,
  summarizeQris,
} from '../utils/qrisParser';
import { analyzeQrisFrame, FrameProximityCue } from '../utils/qrisFrameGuide';
import { HapticPattern, isSpeechActive, stopSpeaking, ToneKind } from '../utils/speechAndHaptics';

export type ProximityState = 'idle' | 'searching' | 'edge' | 'centered' | 'detected' | 'invalid';

interface ScannerStepProps {
  onQrisDetected: (data: QrisData) => void;
  announce: (message: string, force?: boolean) => void;
  feedback: (haptic: HapticPattern, tone: ToneKind) => void;
  lastError: string | null;
  setLastError: (msg: string | null) => void;
}

interface BarcodeDetectorLike {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap
  ) => Promise<Array<{ rawValue: string; cornerPoints?: Array<{ x: number; y: number }> }>>;
}

export const ScannerStep: React.FC<ScannerStepProps> = ({
  onQrisDetected,
  announce,
  feedback,
  lastError,
  setLastError,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const isScanningRef = useRef(false);
  const lastLoadingSoundAtRef = useRef<number>(0);
  const lastDetectedVisualAtRef = useRef<number>(0);
  const lastNoImageAnnouncedAtRef = useRef<number>(0);
  const consecutiveCueFramesRef = useRef<number>(0);
  const lastCueRef = useRef<{ direction: string; at: number }>({ direction: 'none', at: 0 });

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [proximity, setProximity] = useState<ProximityState>('idle');
  const [directionCue, setDirectionCue] = useState<FrameProximityCue | null>(null);
  const [guideText, setGuideText] = useState<string>(
    'Kamera belum aktif. Ketuk tombol Mulai Pindai Kamera atau unggah foto QRIS.'
  );
  const [manualInput, setManualInput] = useState('');
  const [showAdvancedDemo, setShowAdvancedDemo] = useState(false);

  const stopCamera = useCallback((silent = false) => {
    isScanningRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setDirectionCue(null);
    if (!silent) {
      setProximity('idle');
      setGuideText('Kamera dihentikan. Anda dapat memulai ulang atau mengunggah foto QRIS.');
      announce('Pemindaian kamera dihentikan.', true);
    }
  }, [announce]);

  useEffect(() => {
    return () => {
      stopCamera(true);
    };
  }, [stopCamera]);

  const processDecodedPayload = useCallback(
    (rawPayload: string) => {
      const parsed = summarizeQris(rawPayload);
      if (!parsed) {
        setProximity('invalid');
        setLastError('Kode QR terbaca, tetapi bukan format QRIS resmi.');
        setGuideText('Bukan QRIS resmi. Arahkan ke QRIS merchant.');
        feedback('error', 'error');
        announce('Bukan QRIS resmi. Coba kode lain.', true);
        return false;
      }

      setLastError(null);
      setProximity('detected');
      setGuideText(`QRIS terdeteksi: ${parsed.merchant}`);
      stopCamera(true);
      stopSpeaking();
      feedback('success', 'success');
      onQrisDetected(parsed);
      return true;
    },
    [announce, feedback, onQrisDetected, setLastError, stopCamera]
  );

  const detectFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return null;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;

    // Coba BarcodeDetector bawaan bila tersedia
    const win = window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
    };
    if (win.BarcodeDetector) {
      try {
        const detector = new win.BarcodeDetector({ formats: ['qr_code'] });
        const codes = await detector.detect(video);
        if (codes.length > 0) {
          return {
            data: codes[0].rawValue,
            corners: codes[0].cornerPoints || [],
            width: vw,
            height: vh,
            imageData: null as ImageData | null,
          };
        }
      } catch {
        // Lanjut ke fallback jsQR & analisis warna frame
      }
    }

    const scale = Math.min(1, 960 / vw);
    const cw = Math.round(vw * scale);
    const ch = Math.round(vh * scale);
    canvas.width = cw;
    canvas.height = ch;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, cw, ch);
    const imageData = ctx.getImageData(0, 0, cw, ch);
    const qr = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });

    if (!qr) {
      return {
        data: null as string | null,
        corners: [],
        width: cw,
        height: ch,
        imageData,
      };
    }

    const loc = qr.location;
    return {
      data: qr.data,
      corners: [
        loc.topLeftCorner,
        loc.topRightCorner,
        loc.bottomRightCorner,
        loc.bottomLeftCorner,
      ],
      width: cw,
      height: ch,
      imageData,
    };
  }, []);

  const scheduleNextScan = useCallback(() => {
    if (!isScanningRef.current) return;
    timerRef.current = window.setTimeout(async () => {
      if (!isScanningRef.current) return;
      try {
        const res = await detectFrame();
        if (!isScanningRef.current) return;

        if (res && res.data) {
          lastDetectedVisualAtRef.current = Date.now();
          if (res.corners.length > 0) {
            const guide = getDirectionalGuide(res.corners, res.width, res.height);
            setProximity(guide.alignment);
          }
          const ok = processDecodedPayload(res.data);
          if (ok) return;
        } else if (res && res.imageData) {
          const cue = analyzeQrisFrame(res.imageData);
          const now = Date.now();

          if (
            cue.direction === 'left' ||
            cue.direction === 'right' ||
            cue.direction === 'up' ||
            cue.direction === 'down'
          ) {
            consecutiveCueFramesRef.current += 1;
            if (consecutiveCueFramesRef.current >= 2) {
              lastDetectedVisualAtRef.current = now;
            }
            setDirectionCue(cue);
            setProximity('edge');
            setGuideText(cue.statusLabel);

            const dirChanged = cue.direction !== lastCueRef.current.direction;
            const elapsed = now - lastCueRef.current.at;
            if (
              consecutiveCueFramesRef.current >= 2 &&
              ((dirChanged && elapsed >= 550) || (!dirChanged && elapsed >= 1700 && !isSpeechActive()))
            ) {
              const toneMap: Record<'left' | 'right' | 'up' | 'down', ToneKind> = {
                left: 'cueLeft',
                right: 'cueRight',
                up: 'cueUp',
                down: 'cueDown',
              };
              feedback('proximity', toneMap[cue.direction]);
              if (cue.voiceMessage) {
                announce(cue.voiceMessage, true);
              }
              lastCueRef.current = { direction: cue.direction, at: now };
            }
          } else if (cue.direction === 'center') {
            consecutiveCueFramesRef.current += 1;
            if (consecutiveCueFramesRef.current >= 2) {
              lastDetectedVisualAtRef.current = now;
            }
            setDirectionCue(cue);
            setProximity('centered');
            setGuideText(cue.statusLabel);

            const enteredCenter = lastCueRef.current.direction !== 'center';
            const elapsed = now - lastCueRef.current.at;
            if ((enteredCenter && elapsed >= 550) || elapsed >= 1800) {
              feedback('proximity', 'proximity');
              if (enteredCenter && cue.voiceMessage && !isSpeechActive()) {
                announce(cue.voiceMessage, true);
              }
              lastCueRef.current = { direction: 'center', at: now };
            }
          } else {
            consecutiveCueFramesRef.current = 0;
            setDirectionCue(null);
            setProximity('searching');

            const idleDuration = now - lastDetectedVisualAtRef.current;
            const sinceLastReminder = now - lastNoImageAnnouncedAtRef.current;
            const firstReminderDue = lastNoImageAnnouncedAtRef.current === 0 && idleDuration >= 2500;
            const repeatReminderDue =
              lastNoImageAnnouncedAtRef.current > 0 &&
              idleDuration >= 2500 &&
              sinceLastReminder >= 7000 &&
              !isSpeechActive();

            if (firstReminderDue || repeatReminderDue) {
              const noImageMsg = 'Tidak ada gambar, alihkan kamera ke tempat lain.';
              setGuideText(noImageMsg);
              announce(noImageMsg, true);
              lastNoImageAnnouncedAtRef.current = now;
            } else if (
              lastNoImageAnnouncedAtRef.current > 0 &&
              now - lastNoImageAnnouncedAtRef.current < 4000
            ) {
              setGuideText('Tidak ada gambar, alihkan kamera ke tempat lain.');
            } else {
              setGuideText('Memuat pemindai QRIS...');
            }

            if (now - lastLoadingSoundAtRef.current >= 1200) {
              feedback('none', 'loading');
              lastLoadingSoundAtRef.current = now;
            }
          }
        }
      } catch {
        // Abaikan kegagalan 1 frame dan lanjutkan loop
      }

      if (isScanningRef.current) {
        scheduleNextScan();
      }
    }, 260);
  }, [announce, detectFrame, feedback, processDecodedPayload]);

  const handleStartCamera = async () => {
    setLastError(null);
    feedback('tap', 'tap');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg =
        'Kamera tidak didukung di browser atau halaman ini. Jika dibuka dalam pratinjau, buka di tab baru, atau gunakan Unggah Foto QRIS.';
      setLastError(msg);
      setGuideText(msg);
      feedback('error', 'error');
      announce(msg, true);
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (firstErr) {
        const firstName = firstErr instanceof Error ? firstErr.name : '';
        if (firstName === 'NotAllowedError' || firstName === 'SecurityError') {
          throw firstErr;
        }
        // Fallback ke kamera default apa saja jika constraint kamera belakang ditolak perangkat
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.muted = true;
        videoEl.playsInline = true;
        await videoEl.play();
      }

      isScanningRef.current = true;
      lastCueRef.current = { direction: 'none', at: 0 };
      const startedAt = Date.now();
      lastLoadingSoundAtRef.current = startedAt;
      lastDetectedVisualAtRef.current = startedAt;
      lastNoImageAnnouncedAtRef.current = 0;
      consecutiveCueFramesRef.current = 0;
      setDirectionCue(null);
      setIsCameraActive(true);
      setProximity('searching');
      setGuideText('Memuat pemindai QRIS...');
      feedback('detect', 'loading');
      scheduleNextScan();
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      let msg =
        'Gagal membuka kamera. Pastikan izin kamera aktif, atau gunakan Unggah Foto QRIS.';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        msg =
          'Izin kamera ditolak oleh browser atau jendela pratinjau. Izinkan akses kamera di pengaturan situs, buka aplikasi di tab baru browser, atau unggah foto QRIS.';
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        msg = 'Kamera tidak ditemukan pada perangkat ini. Silakan gunakan Unggah Foto QRIS.';
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        msg =
          'Kamera sedang digunakan oleh aplikasi lain. Tutup aplikasi lain lalu coba lagi, atau unggah foto QRIS.';
      } else if (errName) {
        msg = `Kamera gagal dibuka (${errName}). Buka di tab baru browser atau unggah foto QRIS.`;
      }
      setLastError(msg);
      setGuideText(msg);
      setProximity('idle');
      feedback('error', 'error');
      announce(msg, true);
    }
  };

  const handleUploadClick = () => {
    feedback('tap', 'tap');
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLastError(null);
    announce('Membaca gambar QRIS yang dipilih.', true);

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      try {
        const maxDim = 1200;
        const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));

        const offscreen = document.createElement('canvas');
        offscreen.width = w;
        offscreen.height = h;
        const ctx = offscreen.getContext('2d');
        if (!ctx) throw new Error('Canvas context unavailable');
        ctx.drawImage(img, 0, 0, w, h);

        let decoded: string | null = null;
        const win = window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        };
        if (win.BarcodeDetector) {
          try {
            const detector = new win.BarcodeDetector({ formats: ['qr_code'] });
            const codes = await detector.detect(offscreen);
            if (codes.length > 0) decoded = codes[0].rawValue;
          } catch {
            // fallback ke jsQR
          }
        }

        if (!decoded) {
          const imageData = ctx.getImageData(0, 0, w, h);
          const qr = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
          if (qr) decoded = qr.data;
        }

        if (!decoded) {
          const msg =
            'Kode QR tidak terbaca pada foto ini. Pastikan gambar terang, fokus, dan tidak terpotong.';
          setProximity('invalid');
          setLastError(msg);
          setGuideText(msg);
          feedback('error', 'error');
          announce(msg, true);
        } else {
          processDecodedPayload(decoded);
        }
      } catch {
        const msg = 'Gagal memproses foto QRIS. Silakan coba gambar lain.';
        setLastError(msg);
        feedback('error', 'error');
        announce(msg, true);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const msg = 'Format gambar tidak dapat dibuka. Gunakan file JPG atau PNG.';
      setLastError(msg);
      feedback('error', 'error');
      announce(msg, true);
    };

    img.src = objectUrl;
  };

  const handleTestProximity = () => {
    feedback('proximity', 'cueLeft');
    setDirectionCue({
      direction: 'left',
      statusLabel: 'Ke kiri',
      voiceMessage: 'Ke kiri.',
    });
    setProximity('edge');
    announce('Tes siap. Arah suara: ke kiri, ke kanan, ke atas, ke bawah.', true);
  };

  const handleListenGuide = () => {
    feedback('tap', 'tap');
    announce(
      'Tekan Mulai Pindai Kamera, hadapkan ponsel sekitar 20 senti di depan kode QRIS. Ikuti suara ke kiri, ke kanan, ke atas, atau ke bawah, lalu tahan saat bel berbunyi ting tung.',
      true
    );
  };

  const handleManualSubmit = () => {
    const trimmed = manualInput.trim();
    if (!trimmed) {
      const msg = 'Tempel teks kode QRIS terlebih dahulu.';
      setLastError(msg);
      feedback('error', 'error');
      announce(msg, true);
      return;
    }
    processDecodedPayload(trimmed);
  };

  const proximityBadge = (() => {
    switch (proximity) {
      case 'searching':
        return {
          label: guideText || 'Memuat pemindai QRIS...',
          style:
            'bg-amber-100 text-amber-950 border-amber-400 dark:bg-amber-400/20 dark:text-amber-300 dark:border-amber-400',
          icon: <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />,
        };
      case 'edge':
        return {
          label: directionCue?.statusLabel || 'Arahkan ke tengah',
          style:
            'bg-amber-200 text-gray-950 border-amber-500 dark:bg-amber-400/30 dark:text-amber-200 dark:border-amber-300',
          icon:
            directionCue?.direction === 'left' ? (
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : directionCue?.direction === 'right' ? (
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : directionCue?.direction === 'up' ? (
              <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : directionCue?.direction === 'down' ? (
              <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            ),
        };
      case 'centered':
        return {
          label: directionCue?.statusLabel || 'Tahan',
          style:
            'bg-amber-500 text-gray-950 border-amber-600 dark:bg-amber-400 dark:text-black dark:border-amber-300',
          icon: <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
        };
      case 'detected':
        return {
          label: 'QRIS Berhasil (Ting-Tung)',
          style:
            'bg-emerald-100 text-emerald-950 border-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400',
          icon: <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
        };
      case 'invalid':
        return {
          label: 'Bukan kode QRIS valid',
          style:
            'bg-red-100 text-red-950 border-red-400 dark:bg-red-500/20 dark:text-red-300 dark:border-red-400',
          icon: <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />,
        };
      default:
        return {
          label: 'Belum terdeteksi',
          style:
            'bg-gray-100 text-gray-900 border-gray-300 dark:bg-zinc-900 dark:text-zinc-100 dark:border-zinc-700',
          icon: <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />,
        };
    }
  })();

  return (
    <section aria-labelledby="step1-heading" className="space-y-3.5">
      <div>
        <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
          Langkah 1 dari 3
        </p>
        <h2
          id="step1-heading"
          className="mt-0.5 text-lg font-extrabold tracking-tight text-gray-900 dark:text-white text-balance"
        >
          Cari dan Pindai Kode QRIS
        </h2>
      </div>

      {/* Dua Tombol Aksi Cepat Aksesibilitas */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleTestProximity}
          className="w-full min-h-[46px] px-3 py-2 rounded-xl border-2 border-gray-900 dark:border-amber-400 bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          <Radio className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
          <span>Uji Getar &amp; Suara</span>
        </button>

        <button
          type="button"
          onClick={handleListenGuide}
          className="w-full min-h-[46px] px-3 py-2 rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          <Volume2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
          <span>Panduan Suara</span>
        </button>
      </div>

      {/* Kartu Viewfinder Gelap (#0B1120) */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0B1120] border-2 border-gray-800 dark:border-amber-400/70 text-white shadow-sm">
        <div className={isCameraActive ? 'relative aspect-[4/3] w-full bg-black' : 'hidden'}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            aria-label="Pratinjau kamera pemindai QRIS"
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Reticle sudut amber */}
          <div
            className="pointer-events-none absolute inset-4 flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="relative w-36 h-36">
              <span className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-amber-400 rounded-tl-lg" />
              <span className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-amber-400 rounded-tr-lg" />
              <span className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-amber-400 rounded-bl-lg" />
              <span className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-amber-400 rounded-br-lg" />
            </div>
          </div>

          {/* Notifikasi Arah Langsung (Ke kiri / Ke kanan / Ke atas / Ke bawah) */}
          {directionCue &&
            (directionCue.direction === 'left' ||
              directionCue.direction === 'right' ||
              directionCue.direction === 'up' ||
              directionCue.direction === 'down') && (
              <div
                role="status"
                aria-live="assertive"
                className="absolute top-2.5 inset-x-2.5 rounded-xl px-3 py-2 flex items-center justify-center gap-2 shadow-md border-2 bg-[#F59E0B]/95 border-gray-950 text-[#111827]"
              >
                {directionCue.direction === 'left' && (
                  <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                {directionCue.direction === 'right' && (
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                {directionCue.direction === 'up' && (
                  <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                {directionCue.direction === 'down' && (
                  <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="font-extrabold text-sm">{directionCue.statusLabel}</span>
              </div>
            )}

          {/* Scrim status pemindaian */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/70 to-transparent p-3">
            <p className="text-xs font-bold text-amber-300 text-center flex items-center justify-center gap-1.5">
              {proximity === 'searching' && (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              )}
              <span>{guideText}</span>
            </p>
          </div>
        </div>

        {!isCameraActive && (
          <div className="px-4 py-5 flex flex-col items-center text-center">
            <div
              className="w-14 h-14 rounded-full bg-amber-500/15 border-2 border-amber-400/70 shadow-[0_0_20px_rgba(245,158,11,0.3)] flex items-center justify-center mb-3"
              aria-hidden="true"
            >
              <Compass className="w-7 h-7 text-amber-400" />
            </div>
            <h3 className="text-base font-extrabold text-white text-balance">
              Siap Memindai QRIS dengan Panduan Suara
            </h3>
            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed max-w-xs">
              {guideText}
            </p>
          </div>
        )}
      </div>

      {/* Pesan Kesalahan yang Jelas */}
      {lastError && (
        <div
          role="alert"
          className="rounded-xl border-2 border-red-500 bg-red-50 dark:bg-red-950/60 p-3 flex items-start gap-2.5 text-red-950 dark:text-red-100"
        >
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs sm:text-sm font-semibold leading-snug">{lastError}</p>
        </div>
      )}

      {/* Tombol Pemindai Utama dan Unggah Foto */}
      <div className="space-y-2.5">
        {isCameraActive ? (
          <button
            type="button"
            onClick={() => stopCamera(false)}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer"
          >
            <StopCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Hentikan Kamera</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStartCamera}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-[#111827] font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
          >
            <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Mulai Pindai Kamera</span>
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Pilih foto kode QRIS dari galeri"
        />

        <button
          type="button"
          onClick={handleUploadClick}
          className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border-2 border-gray-900 dark:border-white bg-white dark:bg-zinc-950 text-gray-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          <ImageUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Unggah Foto QRIS</span>
        </button>
      </div>

      {/* Opsi Tempel Teks QRIS Manual */}
      <div className="rounded-xl border-2 border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
        <button
          type="button"
          onClick={() => {
            feedback('tap', 'tap');
            setShowAdvancedDemo((prev) => !prev);
          }}
          aria-expanded={showAdvancedDemo}
          className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-left font-bold text-xs sm:text-sm text-gray-900 dark:text-white cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900"
        >
          <span className="flex items-center gap-2">
            <ScanLine className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>Tempel Kode Teks QRIS</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${showAdvancedDemo ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showAdvancedDemo && (
          <div className="px-3.5 pb-3.5 pt-2 border-t border-gray-200 dark:border-zinc-800 space-y-2.5">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-qris-input"
                className="block text-xs sm:text-sm font-bold text-gray-900 dark:text-white"
              >
                Tempel Teks Payload QRIS (000201...)
              </label>
              <textarea
                id="manual-qris-input"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                rows={2}
                spellCheck={false}
                placeholder="00020101021126..."
                className="w-full rounded-xl border-2 border-gray-300 dark:border-zinc-700 bg-white dark:bg-black text-gray-900 dark:text-white p-2.5 font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleManualSubmit}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-black font-bold text-xs sm:text-sm cursor-pointer hover:opacity-90"
              >
                Proses Teks QRIS
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Kartu Status Kedekatan Bawah */}
      <div className="rounded-xl border-2 border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-2">
        <p className="text-xs font-bold text-gray-900 dark:text-white">
          Indikator Kedekatan QRIS (Getar &amp; Suara Otomatis)
        </p>
        <div
          role="status"
          aria-live="polite"
          className={`w-full rounded-lg border-2 px-3 py-2 flex items-center gap-2 font-bold text-xs sm:text-sm ${proximityBadge.style}`}
        >
          {proximityBadge.icon}
          <span>{proximityBadge.label}</span>
        </div>
      </div>
    </section>
  );
};
