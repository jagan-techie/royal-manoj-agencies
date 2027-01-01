import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Crosshair,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Maximize2,
  X,
  MessageCircle,
  Loader2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { SHOWCASE_VEHICLES, VehicleHeroKey } from './vehicleMeta';
import { Product } from '../../types';
import { apiRequest } from '../../lib/api';
import { isStaticHosting, STATIC_PRODUCTS } from '../../data/staticFallback';
import {
  getDisplayPrice,
  getStockMeta,
  buildWhatsAppUrl,
  buildProductWhatsAppMessage,
} from '../../lib/format';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

type StagePhase = 'assembled' | 'exploding' | 'exploded' | 'reassembling';

export function Hero3DShowcase() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { settings } = useSiteConfig();

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inlineVideoRef = useRef<HTMLVideoElement | null>(null);
  const fullVideoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<StagePhase>('assembled');
  const hoveringRef = useRef(false);
  const lastWidthRef = useRef(typeof window !== 'undefined' ? window.innerWidth : 1280);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(false);

  // Inline Studio View hover-to-dismantle state
  const [stagePhase, setStagePhase] = useState<StagePhase>('assembled');
  const [videoReady, setVideoReady] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [videoError, setVideoError] = useState(false);

  // Full-screen "Assemble View" complete video playback state
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [fullVideoEnded, setFullVideoEnded] = useState(false);
  const [fullVideoPlaying, setFullVideoPlaying] = useState(false);
  const [fullVideoBuffering, setFullVideoBuffering] = useState(false);
  const [fullVideoError, setFullVideoError] = useState(false);

  const [hotspotData, setHotspotData] = useState<Record<VehicleHeroKey, Record<string, Product>>>({
    bolero: {},
    eicher: {},
    lorry: {},
  });

  const setPhase = useCallback((next: StagePhase) => {
    phaseRef.current = next;
    setStagePhase(next);
  }, []);

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth;
      if (w !== lastWidthRef.current) {
        lastWidthRef.current = w;
        setIsMobile(w < 768);
      }
    };
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const syncTouch = () => setIsTouchDevice(coarseMq.matches || navigator.maxTouchPoints > 0);
    syncTouch();
    window.addEventListener('resize', onResize, { passive: true });
    coarseMq.addEventListener?.('change', syncTouch);
    return () => {
      window.removeEventListener('resize', onResize);
      coarseMq.removeEventListener?.('change', syncTouch);
    };
  }, []);

  // Load live hotspot products from backend (falls back to verified reference blueprints on static hosting)
  useEffect(() => {
    let active = true;
    const applyStaticHotspots = () => {
      const map: Record<string, Product> = {};
      for (const p of STATIC_PRODUCTS) {
        if (p.hotspotKey) map[p.hotspotKey] = p;
      }
      setHotspotData({ bolero: map, eicher: map, lorry: map });
    };
    if (isStaticHosting()) {
      applyStaticHotspots();
      return () => {
        active = false;
      };
    }
    Promise.all(
      SHOWCASE_VEHICLES.map((v) =>
        apiRequest<{ success: boolean; hotspots: Record<string, Product> }>(`/vehicles/${v.key}/hotspots`)
          .then((res) => [v.key, res.hotspots || {}] as const)
          .catch(() => [v.key, {}] as const)
      )
    ).then((entries) => {
      if (!active) return;
      const hasAny = entries.some(([, val]) => Object.keys(val).length > 0);
      if (!hasAny) {
        applyStaticHotspots();
        return;
      }
      const next: Record<VehicleHeroKey, Record<string, Product>> = {
        bolero: {},
        eicher: {},
        lorry: {},
      };
      entries.forEach(([k, val]) => {
        next[k] = val;
      });
      setHotspotData(next);
    });
    return () => {
      active = false;
    };
  }, []);

  // Desktop vertical scroll gently advances across all 3 vehicles
  useEffect(() => {
    if (isMobile || !wrapperRef.current) return;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrapperRef.current,
        start: 'top top',
        end: '+=200%',
        pin: true,
        scrub: 0.6,
        onUpdate: (self) => {
          const idx = self.progress < 0.34 ? 0 : self.progress < 0.68 ? 1 : 2;
          setActiveIdx((prev) => (prev === idx ? prev : idx));
        },
      });
    }, wrapperRef);
    return () => ctx.revert();
  }, [isMobile]);

  const currentVehicle = SHOWCASE_VEHICLES[activeIdx];
  const currentProducts = hotspotData[currentVehicle.key] || {};

  const settleInlineToAssembled = useCallback(() => {
    cancelRaf();
    hoveringRef.current = false;
    setShowVideo(false);
    setIsBuffering(false);
    setPhase('assembled');
    const v = inlineVideoRef.current;
    if (!v) return;
    v.pause();
    try {
      v.currentTime = 0;
    } catch {
      // ignore before metadata
    }
  }, [cancelRaf, setPhase]);

  // Reset inline video cleanly whenever active vehicle changes or unmounts
  useEffect(() => {
    cancelRaf();
    hoveringRef.current = false;
    setPhase('assembled');
    setShowVideo(false);
    setVideoReady(false);
    setVideoError(false);
    setIsBuffering(false);
    const v = inlineVideoRef.current;
    if (v) {
      v.pause();
      try {
        v.currentTime = 0;
      } catch {
        // ignore seek before metadata
      }
    }
    return () => {
      cancelRaf();
    };
  }, [currentVehicle.key, cancelRaf, setPhase]);

  // Manage full-screen video lifecycle (body scroll lock, Escape key, complete cleanup)
  useEffect(() => {
    if (!fullscreenOpen) {
      const fv = fullVideoRef.current;
      if (fv) {
        fv.pause();
        fv.removeAttribute('src');
        fv.load();
      }
      setFullVideoEnded(false);
      setFullVideoPlaying(false);
      setFullVideoBuffering(false);
      return;
    }

    setFullVideoEnded(false);
    setFullVideoError(false);
    setFullVideoBuffering(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreenOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    // Attempt immediate full playback after modal mounts
    const timer = window.setTimeout(() => {
      const fv = fullVideoRef.current;
      if (!fv) return;
      try {
        fv.currentTime = 0;
      } catch {
        // ignore before metadata
      }
      fv.play()
        .then(() => {
          setFullVideoPlaying(true);
          setFullVideoBuffering(false);
        })
        .catch(() => setFullVideoBuffering(false));
    }, 60);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      const fv = fullVideoRef.current;
      if (fv) {
        fv.pause();
      }
    };
  }, [fullscreenOpen, currentVehicle.key]);

  // Monitor currentTime at 60fps so inline hover video STOPS right at peak dismantled frame (4.0s)
  const watchHoldFrame = useCallback(
    (holdTime: number) => {
      cancelRaf();
      const tick = () => {
        const v = inlineVideoRef.current;
        if (!v || phaseRef.current !== 'exploding') {
          rafRef.current = null;
          return;
        }
        if (v.currentTime >= holdTime) {
          v.pause();
          try {
            v.currentTime = holdTime;
          } catch {
            // ignore
          }
          setPhase('exploded');
          rafRef.current = null;
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [cancelRaf, setPhase]
  );

  // Play forward from Studio View (0s) -> STOP & HOLD at dismantled view (~4.0s)
  const playToDismantled = useCallback(async () => {
    if (videoError || !currentVehicle.explodedVideoUrl) return;
    const v = inlineVideoRef.current;
    if (!v) return;

    const holdTime = currentVehicle.explodeHoldTime;
    if (phaseRef.current === 'exploded') return;

    if (phaseRef.current === 'reassembling') {
      cancelRaf();
      try {
        v.currentTime = Math.max(0, Math.min(holdTime, v.currentTime));
      } catch {
        // ignore
      }
    } else if (phaseRef.current === 'assembled') {
      try {
        v.currentTime = 0;
      } catch {
        // ignore before metadata
      }
    }

    setPhase('exploding');
    if (!videoReady) setIsBuffering(true);
    try {
      await v.play();
      if (phaseRef.current !== 'exploding') {
        v.pause();
        return;
      }
      setVideoReady(true);
      setIsBuffering(false);
      setShowVideo(true);
      watchHoldFrame(holdTime);
    } catch {
      setIsBuffering(false);
    }
  }, [
    videoError,
    currentVehicle.explodedVideoUrl,
    currentVehicle.explodeHoldTime,
    videoReady,
    cancelRaf,
    setPhase,
    watchHoldFrame,
  ]);

  // Smoothly return vehicle back to original assembled Studio View
  const playToAssembled = useCallback(async () => {
    cancelRaf();
    const v = inlineVideoRef.current;
    if (!v || !showVideo) {
      settleInlineToAssembled();
      return;
    }
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 8.0;
    if (v.currentTime >= 1.8 && v.currentTime < dur - 0.15) {
      setPhase('reassembling');
      try {
        await v.play();
      } catch {
        settleInlineToAssembled();
      }
    } else {
      settleInlineToAssembled();
    }
  }, [cancelRaf, showVideo, setPhase, settleInlineToAssembled]);

  // Desktop hover ON the vehicle -> dismantle & STOP at 4.0s; hover OFF -> back to original Studio View
  const handleVehiclePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || isTouchDevice || videoError || fullscreenOpen) return;
    if (hoveringRef.current) return;
    hoveringRef.current = true;
    void playToDismantled();
  };

  const handleVehiclePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || isTouchDevice) return;
    hoveringRef.current = false;
    void playToAssembled();
  };

  // Mobile tap toggles inline dismantle hold <-> original assembled view
  const toggleInlineTap = () => {
    if (videoError) return;
    if (phaseRef.current === 'exploding' || phaseRef.current === 'exploded') {
      hoveringRef.current = false;
      void playToAssembled();
    } else {
      void playToDismantled();
    }
  };

  // Clicking "Assemble View" opens full-screen and plays the COMPLETE 0s->8s video!
  const openFullscreenAssembleView = () => {
    settleInlineToAssembled();
    setSelectedPart(null);
    setHoveredPart(null);
    setFullscreenOpen(true);
  };

  const replayFullscreenVideo = () => {
    const fv = fullVideoRef.current;
    if (!fv) return;
    setFullVideoEnded(false);
    try {
      fv.currentTime = 0;
    } catch {
      // ignore
    }
    fv.play()
      .then(() => setFullVideoPlaying(true))
      .catch(() => undefined);
  };

  const vName =
    currentVehicle.key === 'bolero'
      ? t('hero.bolero.name')
      : currentVehicle.key === 'eicher'
        ? t('hero.eicher.name')
        : t('hero.lorry.name');
  const vCategory =
    currentVehicle.key === 'bolero'
      ? t('hero.bolero.category')
      : currentVehicle.key === 'eicher'
        ? t('hero.eicher.category')
        : t('hero.lorry.category');
  const vDesc =
    currentVehicle.key === 'bolero'
      ? t('hero.bolero.desc')
      : currentVehicle.key === 'eicher'
        ? t('hero.eicher.desc')
        : t('hero.lorry.desc');

  const openComponent = (hotspotKey: string) => {
    const product = currentProducts[hotspotKey];
    if (product?.slug) {
      navigate(`/products/${product.slug}`);
      return;
    }
    const meta = currentVehicle.hotspots.find((h) => h.key === hotspotKey);
    const sp = new URLSearchParams({ vehicle: currentVehicle.vehicleSlug });
    if (meta?.categorySlug) sp.set('category', meta.categorySlug);
    navigate(`/catalog?${sp.toString()}`);
  };

  const jumpToVehicle = (idx: number) => {
    setActiveIdx(idx);
    setHoveredPart(null);
    setSelectedPart(null);
  };

  const isDismantled = stagePhase === 'exploding' || stagePhase === 'exploded';

  const activeHotspotKey = selectedPart || hoveredPart;
  const activeHotspotMeta = activeHotspotKey
    ? currentVehicle.hotspots.find((h) => h.key === activeHotspotKey) || null
    : null;
  const activeProduct = activeHotspotKey ? currentProducts[activeHotspotKey] : undefined;

  const renderInfoCard = (compact = false) => {
    if (!activeHotspotMeta) return null;
    const priceInfo = activeProduct
      ? getDisplayPrice(activeProduct, user)
      : { text: 'Price on Request', label: 'Check with shop', isQuote: true };
    const stockMeta = activeProduct
      ? getStockMeta(activeProduct.stockStatus, activeProduct.stockQty)
      : getStockMeta('on_request');
    const waHref = buildWhatsAppUrl(
      settings.whatsappNumber,
      buildProductWhatsAppMessage({
        name: activeProduct?.name || activeHotspotMeta.label,
        partNumber: activeProduct?.partNumber,
        vehicle: vName,
      })
    );

    return (
      <motion.div
        key={`${currentVehicle.key}-${activeHotspotMeta.key}`}
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 6, scale: 0.98 }}
        transition={{ duration: 0.18 }}
        className={`pointer-events-auto rounded-2xl border border-[#F49B5A]/35 bg-[#0A1326]/95 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl ${
          compact ? 'w-full' : 'w-[280px]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F8B17C]">
              Selected Component
            </div>
            <h3 className="mt-0.5 font-display text-sm font-bold leading-snug text-white">
              {activeProduct?.name || activeHotspotMeta.label}
            </h3>
            {activeProduct?.partNumber && (
              <div className="mt-0.5 font-mono text-[10px] text-[#96A5BD]">
                PART: {activeProduct.partNumber}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedPart(null);
              setHoveredPart(null);
            }}
            aria-label="Close component details"
            className="rounded-lg p-1 text-[#96A5BD] hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-[#BCC8DA]">
          {activeProduct?.shortDescription || activeHotspotMeta.shortHint}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#6C7D99]">Price</div>
            <div className="text-xs font-bold text-white">{priceInfo.text}</div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${stockMeta.className}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${stockMeta.dot}`} />
            {stockMeta.label}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => openComponent(activeHotspotMeta.key)}
            className="btn-primary flex-1 justify-center py-2 text-xs"
          >
            View Details <ArrowRight className="h-3.5 w-3.5" />
          </button>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[34px] items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 text-emerald-300 hover:bg-emerald-500/25"
              title="Enquire on WhatsApp"
              aria-label="Enquire on WhatsApp"
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </motion.div>
    );
  };

  // Studio View stage: crisp assembled vehicle normally; hover holds dismantled frame cleanly
  const renderStudioStage = (mobile: boolean) => {
    const pins = mobile ? currentVehicle.hotspots.slice(0, 5) : currentVehicle.hotspots;
    const edgeMaskStyle = mobile
      ? {
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 12%, black 86%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 12%, black 86%, transparent 100%)',
        }
      : {
          maskImage:
            'radial-gradient(ellipse 68% 72% at 52% 52%, black 52%, transparent 98%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 68% 72% at 52% 52%, black 52%, transparent 98%)',
        };

    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#050609]"
        onClick={() => setSelectedPart(null)}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={currentVehicle.key}
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            onPointerEnter={handleVehiclePointerEnter}
            onPointerLeave={handleVehiclePointerLeave}
            onClick={(e) => {
              if (mobile || isTouchDevice) {
                e.stopPropagation();
                toggleInlineTap();
              }
            }}
            className={`relative aspect-[16/9] select-none ${
              mobile ? 'w-full touch-manipulation' : 'w-full max-w-[1180px] cursor-pointer'
            }`}
          >
            {/* Layer 1: Original assembled Studio View image */}
            <img
              src={currentVehicle.image}
              alt={vName}
              draggable={false}
              style={edgeMaskStyle}
              className={`absolute inset-0 h-full w-full select-none object-contain transition-opacity duration-300 ease-out ${
                showVideo && videoReady && !videoError ? 'opacity-0' : 'opacity-100'
              }`}
            />

            {/* Layer 2: Inline hover video (stops & freezes at peak dismantled frame 4.0s) */}
            {!videoError && (
              <video
                ref={inlineVideoRef}
                key={currentVehicle.key}
                src={currentVehicle.explodedVideoUrl}
                poster={currentVehicle.image}
                muted
                playsInline
                preload="metadata"
                disablePictureInPicture
                controlsList="nodownload noplaybackrate"
                style={edgeMaskStyle}
                onLoadedData={() => setVideoReady(true)}
                onCanPlay={() => {
                  setVideoReady(true);
                  setIsBuffering(false);
                }}
                onWaiting={() => {
                  if (phaseRef.current === 'exploding' || phaseRef.current === 'reassembling') {
                    setIsBuffering(true);
                  }
                }}
                onPlaying={() => {
                  setVideoReady(true);
                  setIsBuffering(false);
                  setShowVideo(true);
                }}
                onEnded={() => settleInlineToAssembled()}
                onError={() => {
                  setVideoError(true);
                  settleInlineToAssembled();
                }}
                className={`pointer-events-none absolute inset-0 h-full w-full select-none object-contain transition-opacity duration-300 ease-out ${
                  showVideo && videoReady ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* Seamless 4-edge gradient feathering */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_52%_52%,transparent_48%,rgba(5,6,9,0.7)_76%,#050609_96%)]" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-[18%] bg-gradient-to-r from-[#050609] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-[18%] bg-gradient-to-l from-[#050609] to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[14%] bg-gradient-to-b from-[#050609] to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[16%] bg-gradient-to-t from-[#050609] to-transparent" />

            {/* Subtle buffering pill */}
            {isBuffering && !videoError && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#F49B5A]/45 bg-[#060B16]/85 px-3.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F49B5A]" />
                  Loading...
                </span>
              </div>
            )}

            {/* Calibrated interactive component pins */}
            {showHotspots &&
              pins.map((hs) => {
                const isActive = activeHotspotKey === hs.key;
                return (
                  <button
                    key={hs.key}
                    type="button"
                    style={{ left: `${hs.xPct}%`, top: `${hs.yPct}%` }}
                    onMouseEnter={() => {
                      if (!mobile) setHoveredPart(hs.key);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPart((prev) => (prev === hs.key ? null : hs.key));
                    }}
                    aria-label={`Inspect ${hs.label}`}
                    className={`group absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border touch-manipulation transition-all ${
                      mobile ? 'flex h-6 w-6 items-center justify-center' : 'flex h-4 w-4 items-center justify-center'
                    } ${
                      isActive
                        ? 'scale-125 border-white bg-[#F49B5A] shadow-[0_0_20px_rgba(244,155,90,0.85)]'
                        : 'border-[#F8B17C]/80 bg-[#060B16]/70 hover:scale-125 hover:border-white hover:bg-[#F49B5A]'
                    }`}
                  >
                    <span className="hotspot-ring absolute inset-0 rounded-full border border-[#F49B5A]/55" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    {!mobile && !isActive && (
                      <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded border border-white/15 bg-[#0B1426]/95 px-2 py-0.5 text-[10px] font-semibold text-white shadow-lg group-hover:block">
                        {hs.label}
                      </span>
                    )}
                  </button>
                );
              })}
          </motion.div>
        </AnimatePresence>
      </div>
    );
  };

  // Full-screen video player overlay triggered by clicking "Assemble View"
  const renderFullscreenOverlay = () => (
    <AnimatePresence>
      {fullscreenOpen && (
        <motion.div
          key="assemble-fullscreen-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label={`${vName} — ${t('hero.assembleView')}`}
          className="preserve-dark fixed inset-0 z-[130] flex flex-col bg-[#03050A] overscroll-contain"
        >
          {/* Minimal Top Bar */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050811]/95 px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F8B17C]">
                <span className="font-mono">{currentVehicle.indexLabel} / 03</span>
                <span className="h-px w-4 bg-[#F49B5A]/50" />
                <span>{t('hero.assembleView')}</span>
              </div>
              <h2 className="truncate font-display text-base font-bold text-white sm:text-xl">
                {vName}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!fullVideoError && (
                <button
                  type="button"
                  onClick={replayFullscreenVideo}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F49B5A]/45 bg-[#F49B5A]/15 px-3.5 text-xs font-semibold text-[#FCD0AD] transition-colors hover:bg-[#F49B5A] hover:text-[#060B16] touch-manipulation"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('hero.explodedReplay')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="Close full screen video"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition-colors hover:border-[#F49B5A]/60 hover:bg-[#F49B5A]/20 touch-manipulation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Full-Screen Complete Video Playback Area (0s -> 8s) */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center bg-[#03050A] p-2 sm:p-4">
            {fullVideoError ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <img
                  src={currentVehicle.image}
                  alt={vName}
                  className="max-h-[75dvh] max-w-full rounded-xl object-contain"
                />
                <p className="text-xs text-[#96A5BD]">
                  Video unavailable — showing assembled studio view.
                </p>
              </div>
            ) : (
              <video
                ref={fullVideoRef}
                key={`full-${currentVehicle.key}`}
                src={currentVehicle.explodedVideoUrl}
                poster={currentVehicle.image}
                autoPlay
                muted
                playsInline
                preload="auto"
                disablePictureInPicture
                controlsList="nodownload"
                onClick={() => {
                  const fv = fullVideoRef.current;
                  if (!fv) return;
                  if (fullVideoEnded) {
                    replayFullscreenVideo();
                  } else if (fv.paused) {
                    fv.play().then(() => setFullVideoPlaying(true)).catch(() => undefined);
                  } else {
                    fv.pause();
                    setFullVideoPlaying(false);
                  }
                }}
                onCanPlay={() => setFullVideoBuffering(false)}
                onWaiting={() => setFullVideoBuffering(true)}
                onPlaying={() => {
                  setFullVideoBuffering(false);
                  setFullVideoPlaying(true);
                  setFullVideoEnded(false);
                }}
                onPause={() => setFullVideoPlaying(false)}
                onEnded={() => {
                  setFullVideoPlaying(false);
                  setFullVideoEnded(true);
                }}
                onError={() => {
                  setFullVideoError(true);
                  setFullVideoBuffering(false);
                }}
                className="h-full max-h-full w-full cursor-pointer object-contain"
              />
            )}

            {fullVideoBuffering && !fullVideoError && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#F49B5A]/45 bg-[#060B16]/85 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md">
                  <Loader2 className="h-4 w-4 animate-spin text-[#F49B5A]" />
                  Loading full video...
                </span>
              </div>
            )}

            {fullVideoEnded && !fullVideoError && (
              <button
                type="button"
                onClick={replayFullscreenVideo}
                className="absolute bottom-6 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 rounded-full bg-[#F49B5A] px-5 py-2.5 text-xs font-bold text-[#060B16] shadow-2xl transition-colors hover:bg-[#F8B17C] touch-manipulation"
              >
                <RotateCcw className="h-4 w-4" />
                {t('hero.explodedReplay')}
              </button>
            )}

            {!fullVideoPlaying && !fullVideoEnded && !fullVideoBuffering && !fullVideoError && (
              <button
                type="button"
                onClick={() => {
                  fullVideoRef.current?.play().then(() => setFullVideoPlaying(true)).catch(() => undefined);
                }}
                aria-label="Play video"
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-[#F49B5A]/60 bg-[#070B14]/85 text-[#F49B5A] shadow-2xl backdrop-blur-md">
                  <Play className="h-7 w-7 fill-[#F49B5A] pl-0.5" />
                </span>
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // ---------------- MOBILE ZERO-OVERLAP STUDIO SHOWROOM ----------------
  if (isMobile) {
    return (
      <>
        <section
          className="preserve-dark relative flex w-full flex-col overflow-x-hidden bg-[#060B16] pb-10 pt-[64px]"
          aria-label="Royal Manoj Agencies — Interactive Vehicle Showroom"
        >
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#060B16]">
            {renderStudioStage(true)}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#060B16] to-transparent" />

            {/* Full-Screen Assemble View Button */}
            <button
              type="button"
              onClick={openFullscreenAssembleView}
              className="absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-[#F49B5A]/60 bg-[#F49B5A] px-3 py-1.5 text-[11px] font-bold text-[#060B16] shadow-lg touch-manipulation transition-colors hover:bg-[#F8B17C]"
            >
              <Maximize2 className="h-3 w-3" />
              {t('hero.assembleView')}
            </button>

            {/* Right Pin Toggle Control */}
            <button
              type="button"
              onClick={() =>
                setShowHotspots((v) => {
                  if (v) {
                    setSelectedPart(null);
                    setHoveredPart(null);
                  }
                  return !v;
                })
              }
              className={`absolute right-3 top-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border touch-manipulation backdrop-blur-sm ${
                showHotspots
                  ? 'border-[#F49B5A]/60 bg-[#F49B5A]/15 text-[#FCD0AD]'
                  : 'border-white/15 bg-[#0B1426]/88 text-[#96A5BD]'
              }`}
              aria-label="Toggle hotspot pins"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>

            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-[#060B16]/75 px-3 py-0.5 text-[10px] font-semibold text-[#CCD5E3]">
              {showHotspots
                ? 'Tap pins to inspect parts'
                : isDismantled
                  ? 'Tap vehicle to reassemble'
                  : 'Tap vehicle to hold dismantled view'}
            </div>
          </div>

          <AnimatePresence>
            {activeHotspotMeta && (
              <div className="px-4 pt-3">{renderInfoCard(true)}</div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-4 px-4 pt-2">
            {/* 3-Vehicle Switcher */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => jumpToVehicle((activeIdx + 2) % 3)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0E172B] text-white touch-manipulation"
                aria-label="Previous vehicle"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#0E172B] p-1">
                {SHOWCASE_VEHICLES.map((v, i) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => jumpToVehicle(i)}
                    className={`flex-1 rounded-lg px-2 py-2 text-[10px] font-bold uppercase tracking-wider touch-manipulation transition-colors ${
                      activeIdx === i ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'
                    }`}
                  >
                    {v.key === 'bolero'
                      ? t('hero.tabBolero')
                      : v.key === 'eicher'
                        ? t('hero.tabEicher')
                        : t('hero.tabLorry')}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => jumpToVehicle((activeIdx + 1) % 3)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0E172B] text-white touch-manipulation"
                aria-label="Next vehicle"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div>
              <div className="flex items-center gap-2.5 text-[11px] font-medium text-[#96A5BD]">
                <span className="font-mono font-semibold text-[#F8B17C]">
                  {currentVehicle.indexLabel} / 03
                </span>
                <span className="h-px w-5 bg-white/20" />
                <span>{vCategory}</span>
              </div>
              <h1 className="mt-2 font-display text-[28px] font-bold leading-[1.16] tracking-[0.005em] text-white sm:text-[32px]">
                {vName.split(' ').slice(0, 2).join(' ')}
                {vName.split(' ').length > 2 && (
                  <span className="block font-medium text-[#BCC8DA]">
                    {vName.split(' ').slice(2).join(' ')}
                  </span>
                )}
              </h1>
              <p className="mt-2 text-[13px] leading-relaxed text-[#96A5BD]">{vDesc}</p>
              <Link
                to={`/catalog?vehicle=${encodeURIComponent(currentVehicle.vehicleSlug)}`}
                className="btn-primary mt-3.5 min-h-[44px] w-full py-3"
              >
                {t('hero.exploreParts')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6C7D99]">
                {t('hero.quickLinks')}
              </div>
              <div className="mobile-scroll-x flex items-center gap-1.5 pb-1">
                {currentVehicle.hotspots.map((hs) => (
                  <button
                    key={hs.key}
                    type="button"
                    onClick={() => openComponent(hs.key)}
                    className="shrink-0 rounded-full border border-white/10 bg-[#0E172B] px-3 py-2 text-[11px] font-semibold text-[#CCD5E3] touch-manipulation hover:border-[#F49B5A] hover:text-white"
                  >
                    {hs.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {renderFullscreenOverlay()}
      </>
    );
  }

  // ---------------- DESKTOP FULL-SCREEN STUDIO SHOWROOM ----------------
  return (
    <>
      <section
        ref={wrapperRef}
        className="preserve-dark relative h-[100dvh] min-h-[600px] w-full overflow-hidden bg-[#050609]"
        aria-label="Royal Manoj Agencies — Vehicle Showroom"
      >
        {/* Studio View stage: hover directly on vehicle -> dismantle & freeze; leave -> original */}
        <div className="absolute inset-0 flex items-center justify-center lg:pl-[330px]">
          {renderStudioStage(false)}
        </div>

        {/* Seamless studio edge scrims */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#050609_0%,rgba(5,6,9,0.92)_24%,rgba(5,6,9,0.22)_46%,transparent_68%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#050609] via-[#050609]/65 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#050609]/90 to-transparent" />

        {/* Desktop Selected Component Info Card */}
        <AnimatePresence>
          {activeHotspotMeta && (
            <div className="pointer-events-none absolute right-6 top-24 z-30 hidden lg:block xl:right-10">
              {renderInfoCard(false)}
            </div>
          )}
        </AnimatePresence>

        <div className="pointer-events-none relative z-20 mx-auto flex h-full max-w-[1360px] flex-col justify-between gap-4 px-6 pb-5 pt-20 lg:px-10">
          <div className="flex min-h-0 flex-1 flex-col justify-center lg:max-w-[520px]">
            <div className="flex items-center gap-3 text-[12px] font-medium text-[#96A5BD]">
              <span className="font-mono font-semibold tracking-wider text-[#F8B17C]">
                {currentVehicle.indexLabel} / 03
              </span>
              <span className="h-px w-8 bg-slate-400/35" />
              <span>{vCategory}</span>
            </div>

            <h1 className="mt-4 font-display text-[2.8rem] font-bold leading-[1.12] tracking-[0.005em] text-white lg:text-[3.35rem]">
              {vName.split(' ').slice(0, 2).join(' ')}
              {vName.split(' ').length > 2 && (
                <span className="block font-semibold text-[#B0BED2]">
                  {vName.split(' ').slice(2).join(' ')}
                </span>
              )}
            </h1>

            <p className="mt-4 max-w-[390px] text-[14px] leading-[1.68] text-[#96A5BD]">{vDesc}</p>

            {/* Primary Actions: Explore CTA + Full-Screen "Assemble View" + Pin Toggle */}
            <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-2.5">
              <Link
                to={`/catalog?vehicle=${encodeURIComponent(currentVehicle.vehicleSlug)}`}
                className="btn-primary h-[42px] px-5"
              >
                {t('hero.exploreParts')}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <button
                type="button"
                onClick={openFullscreenAssembleView}
                className="inline-flex h-[42px] items-center gap-2 rounded-lg border border-[#F49B5A]/55 bg-[#F49B5A]/15 px-4 text-xs font-semibold text-[#FCD0AD] backdrop-blur-md transition-all hover:border-[#F49B5A] hover:bg-[#F49B5A] hover:text-[#060B16]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                {t('hero.assembleView')}
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowHotspots((v) => {
                    if (v) {
                      setSelectedPart(null);
                      setHoveredPart(null);
                    }
                    return !v;
                  })
                }
                className={`btn-secondary h-[42px] w-[42px] p-0 ${
                  showHotspots ? 'border-[#F49B5A]/50 text-[#FCD0AD]' : 'text-[#6C7D99]'
                }`}
                title={showHotspots ? 'Hide component pins' : 'Show component pins'}
                aria-label={showHotspots ? 'Hide component pins' : 'Show component pins'}
              >
                <Crosshair className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-[11px] font-medium text-[#F8B17C]/90">
              {showHotspots
                ? 'Hover or click highlighted pins on the vehicle to inspect parts'
                : 'Hover over the vehicle to hold dismantled view · Click Assemble View for full video'}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-x-5 gap-y-2 border-t border-white/[0.08] pt-3.5">
              {currentVehicle.specs.map((s) => (
                <div key={s.label} className="min-w-0">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-[#6C7D99]">
                    {s.label === 'Vehicle Class'
                      ? t('hero.specClass')
                      : s.label === 'Part Coverage'
                        ? t('hero.specCoverage')
                        : s.label === 'Buyers'
                          ? t('hero.specBuyers')
                          : s.label}
                  </div>
                  <div className="mt-1 text-[12px] font-semibold leading-snug text-[#E5EBF5]">
                    {s.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom 3-Vehicle Switcher & Component Links */}
          <div className="pointer-events-auto flex flex-col gap-3 border-t border-white/[0.08] pt-4 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => jumpToVehicle((activeIdx + 2) % 3)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#0E172B]/85 text-white hover:border-[#F49B5A]/50"
                aria-label="Previous vehicle"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E172B]/85 p-1 backdrop-blur-md">
                {SHOWCASE_VEHICLES.map((v, i) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => jumpToVehicle(i)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-all ${
                      activeIdx === i
                        ? 'bg-[#F49B5A] font-semibold text-[#060B16] shadow-glow'
                        : 'text-[#96A5BD] hover:text-white'
                    }`}
                  >
                    <span className="font-mono">{v.indexLabel}</span>
                    <span className="ml-1.5">
                      {v.key === 'bolero'
                        ? t('hero.tabBolero')
                        : v.key === 'eicher'
                          ? t('hero.tabEicher')
                          : t('hero.tabLorry')}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => jumpToVehicle((activeIdx + 1) % 3)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#0E172B]/85 text-white hover:border-[#F49B5A]/50"
                aria-label="Next vehicle"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-1.5 xl:justify-end xl:pr-20">
              {currentVehicle.hotspots.map((hs) => {
                const isActive = hoveredPart === hs.key;
                return (
                  <button
                    key={hs.key}
                    type="button"
                    onMouseEnter={() => setHoveredPart(hs.key)}
                    onMouseLeave={() => setHoveredPart(null)}
                    onClick={() => openComponent(hs.key)}
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                      isActive
                        ? 'border-[#F49B5A] bg-[#F49B5A]/20 text-white'
                        : 'border-white/10 bg-[#0E172B]/85 text-[#B4C1D4] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {hs.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {renderFullscreenOverlay()}
    </>
  );
}
