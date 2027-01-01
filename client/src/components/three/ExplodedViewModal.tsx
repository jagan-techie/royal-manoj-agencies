import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, RotateCcw, Eye, Play, Loader2, Hand, MousePointer2 } from 'lucide-react';
import type { ShowcaseVehicleMeta } from './vehicleMeta';
import { useLanguage } from '../../context/LanguageContext';

interface ExplodedViewModalProps {
  open: boolean;
  vehicle: ShowcaseVehicleMeta;
  vehicleTitle: string;
  onClose: () => void;
}

/**
 * Interactive video-based exploded-view viewer replacing rotational Three.js 3D view.
 * - Desktop: mouse hover over vehicle starts exploded disassembly video; pointer leave restores assembled image.
 * - Mobile / touch: tap vehicle to play, with dedicated Replay & Assembled View controls.
 * - Lazy loads ONLY the currently selected vehicle's video when opened.
 * - Falls back cleanly to the static vehicle image if video fails or is unsupported.
 */
export function ExplodedViewModal({
  open,
  vehicle,
  vehicleTitle,
  onClose,
}: ExplodedViewModalProps) {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hoveringRef = useRef(false);
  const mountedRef = useRef(true);

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [videoError, setVideoError] = useState(false);

  // Detect coarse pointer / reduced motion once
  useEffect(() => {
    mountedRef.current = true;
    if (typeof window === 'undefined') return;
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setIsTouchDevice(coarseMq.matches || navigator.maxTouchPoints > 0);
      setPrefersReducedMotion(motionMq.matches);
    };
    sync();
    coarseMq.addEventListener?.('change', sync);
    motionMq.addEventListener?.('change', sync);
    return () => {
      mountedRef.current = false;
      coarseMq.removeEventListener?.('change', sync);
      motionMq.removeEventListener?.('change', sync);
    };
  }, []);

  const stopAndResetVideo = useCallback(() => {
    hoveringRef.current = false;
    setShowVideo(false);
    setIsPlaying(false);
    setHasEnded(false);
    setIsBuffering(false);
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    try {
      v.currentTime = 0;
    } catch {
      // ignore seek errors before metadata is loaded
    }
  }, []);

  const startPlayback = useCallback(
    async (fromStart = false) => {
      if (videoError || !vehicle.explodedVideoUrl) return;
      const v = videoRef.current;
      if (!v) return;
      if (fromStart) {
        try {
          v.currentTime = 0;
        } catch {
          // ignore before metadata
        }
        setHasEnded(false);
      }
      if (!videoReady) {
        setIsBuffering(true);
      }
      try {
        await v.play();
        if (!mountedRef.current) {
          v.pause();
          return;
        }
        setShowVideo(true);
        setIsPlaying(true);
        setHasEnded(false);
        setIsBuffering(false);
      } catch {
        // Autoplay may be blocked before interaction or aborted on quick pointer exit
        if (mountedRef.current) {
          setIsBuffering(false);
        }
      }
    },
    [videoError, vehicle.explodedVideoUrl, videoReady]
  );

  // Reset state cleanly when modal opens/closes or vehicle changes
  useEffect(() => {
    setVideoReady(false);
    setVideoError(!vehicle.explodedVideoUrl);
    setIsBuffering(false);
    setShowVideo(false);
    setIsPlaying(false);
    setHasEnded(false);
    hoveringRef.current = false;

    if (!open) {
      const v = videoRef.current;
      if (v) {
        v.pause();
        v.removeAttribute('src');
        v.load();
      }
    }
  }, [open, vehicle.key, vehicle.explodedVideoUrl]);

  // Body scroll lock & Escape key handling while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      const v = videoRef.current;
      if (v) {
        v.pause();
        try {
          v.currentTime = 0;
        } catch {
          // ignore
        }
      }
    };
  }, [open, onClose]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || isTouchDevice || prefersReducedMotion || videoError) return;
    if (hoveringRef.current) return; // Prevent restarting on slight inner movement
    hoveringRef.current = true;
    void startPlayback(true);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || isTouchDevice) return;
    stopAndResetVideo();
  };

  const handleStageTap = () => {
    if (videoError) return;
    // Allow explicit click/tap playback on touch devices OR when reduced motion disables hover autoplay
    if (isTouchDevice || prefersReducedMotion) {
      if (isPlaying) {
        stopAndResetVideo();
      } else {
        void startPlayback(hasEnded || !showVideo);
      }
    }
  };

  const handleReplay = () => {
    if (videoError) return;
    void startPlayback(true);
  };

  const handleClose = () => {
    stopAndResetVideo();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="exploded-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label={`${vehicleTitle} — ${t('hero.interactive3d')}`}
          className="preserve-dark fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto overscroll-contain bg-[#03050A]/92 p-3 backdrop-blur-md sm:p-6"
        >
          <motion.div
            key={`exploded-modal-card-${vehicle.key}`}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-[1140px] flex-col overflow-hidden rounded-2xl border border-[#F49B5A]/30 bg-[#050609] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#070B14]/95 px-4 py-3 sm:px-6 sm:py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F8B17C]">
                  <span className="font-mono">{vehicle.indexLabel}</span>
                  <span className="h-px w-4 bg-[#F49B5A]/50" />
                  <span>{t('hero.interactive3d')}</span>
                </div>
                <h2 className="truncate font-display text-base font-bold text-white sm:text-xl">
                  {vehicleTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close interactive viewer"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-white transition-colors hover:border-[#F49B5A]/60 hover:bg-[#F49B5A]/15 hover:text-[#FCD0AD] touch-manipulation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Interactive Exploded-View Stage */}
            <div
              onPointerEnter={handlePointerEnter}
              onPointerLeave={handlePointerLeave}
              onClick={handleStageTap}
              role={isTouchDevice || prefersReducedMotion ? 'button' : undefined}
              tabIndex={isTouchDevice || prefersReducedMotion ? 0 : undefined}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && (isTouchDevice || prefersReducedMotion)) {
                  e.preventDefault();
                  handleStageTap();
                }
              }}
              aria-label={
                isTouchDevice
                  ? t('hero.explodedHintMobile')
                  : t('hero.explodedHintDesktop')
              }
              className={`relative aspect-[16/9] max-h-[calc(100dvh-185px)] w-full select-none overflow-hidden bg-[#050609] ${
                isTouchDevice || prefersReducedMotion ? 'cursor-pointer touch-manipulation' : 'cursor-crosshair'
              }`}
            >
              {/* Layer 1: Assembled Studio Vehicle Image (always present underneath — zero blank frames) */}
              <img
                src={vehicle.image}
                alt={vehicleTitle}
                draggable={false}
                className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ease-out ${
                  showVideo && videoReady && !videoError ? 'opacity-0' : 'opacity-100'
                }`}
              />

              {/* Layer 2: Exploded-View Animation Video (loaded ONLY while viewer is open) */}
              {!videoError && vehicle.explodedVideoUrl && (
                <video
                  ref={videoRef}
                  key={vehicle.key}
                  src={vehicle.explodedVideoUrl}
                  poster={vehicle.image}
                  muted
                  playsInline
                  preload="auto"
                  disablePictureInPicture
                  controlsList="nodownload noplaybackrate"
                  onLoadedData={() => {
                    if (mountedRef.current) setVideoReady(true);
                  }}
                  onCanPlay={() => {
                    if (mountedRef.current) {
                      setVideoReady(true);
                      setIsBuffering(false);
                    }
                  }}
                  onWaiting={() => {
                    if (mountedRef.current && showVideo) setIsBuffering(true);
                  }}
                  onPlaying={() => {
                    if (mountedRef.current) {
                      setVideoReady(true);
                      setIsBuffering(false);
                      setIsPlaying(true);
                      setShowVideo(true);
                    }
                  }}
                  onPause={() => {
                    if (mountedRef.current) setIsPlaying(false);
                  }}
                  onEnded={() => {
                    if (mountedRef.current) {
                      setIsPlaying(false);
                      setHasEnded(true);
                    }
                  }}
                  onError={() => {
                    if (mountedRef.current) {
                      setVideoError(true);
                      setShowVideo(false);
                      setIsBuffering(false);
                      setIsPlaying(false);
                    }
                  }}
                  className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ease-out ${
                    showVideo && videoReady ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              )}

              {/* Subtle edge blending matching showroom dark background */}
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,transparent_64%,rgba(5,6,9,0.55)_92%,#050609_100%)]" />

              {/* Subtle buffering spinner when waiting for video data */}
              {isBuffering && !videoError && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#F49B5A]/45 bg-[#060B16]/85 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F49B5A]" />
                    Loading animation...
                  </div>
                </div>
              )}

              {/* Subtle center Play affordance on touch devices before first play */}
              {(isTouchDevice || prefersReducedMotion) && !showVideo && !isBuffering && !videoError && (
                <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#F49B5A]/60 bg-[#070B14]/88 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md">
                    <Play className="h-3.5 w-3.5 fill-[#F49B5A] text-[#F49B5A]" />
                    {t('hero.explodedHintMobile')}
                  </span>
                </div>
              )}
            </div>

            {/* Minimal Bottom Bar: Hint + Replay / Assembled Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#070B14]/95 px-4 py-3 sm:px-6">
              <div className="inline-flex items-center gap-2 text-xs text-[#96A5BD]">
                {videoError ? (
                  <span>Animation unavailable — showing assembled vehicle view.</span>
                ) : isTouchDevice || prefersReducedMotion ? (
                  <>
                    <Hand className="h-3.5 w-3.5 shrink-0 text-[#F49B5A]" />
                    <span>{t('hero.explodedHintMobile')}</span>
                  </>
                ) : (
                  <>
                    <MousePointer2 className="h-3.5 w-3.5 shrink-0 text-[#F49B5A]" />
                    <span>{t('hero.explodedHintDesktop')}</span>
                  </>
                )}
              </div>

              {!videoError && (
                <div className="flex items-center gap-2">
                  {showVideo && (
                    <button
                      type="button"
                      onClick={stopAndResetVideo}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-[#CCD5E3] transition-colors hover:border-white/30 hover:text-white touch-manipulation"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#F8B17C]" />
                      {t('hero.explodedAssembled')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#F49B5A] px-3.5 py-2 text-xs font-semibold text-[#060B16] transition-colors hover:bg-[#F8B17C] touch-manipulation"
                  >
                    {showVideo || hasEnded ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('hero.explodedReplay')}
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        {t('hero.interactive3d')}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
