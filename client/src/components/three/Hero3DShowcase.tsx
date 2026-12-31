import React, { useRef, useState, useEffect, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, Html, OrbitControls, useProgress } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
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
  Pause,
  RotateCcw,
  Image as ImageIcon,
  Box,
  X,
  MessageCircle,
} from 'lucide-react';
import { BoleroPickupModel, EicherTruckModel, HeavyLorryModel } from './VehicleModels';
import { GltfVehicleModel } from './GltfVehicleModel';
import { getVehicleTextures } from './vehicleTextures';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useTheme } from '../../context/ThemeContext';
import { SHOWCASE_VEHICLES, VehicleHeroKey, HotspotDefinition } from './vehicleMeta';
import { Product } from '../../types';
import { apiRequest } from '../../lib/api';
import { isStaticHosting, STATIC_PRODUCTS } from '../../data/staticFallback';
import {
  assetUrl,
  getDisplayPrice,
  getStockMeta,
  buildWhatsAppUrl,
  buildProductWhatsAppMessage,
} from '../../lib/format';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

class CanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; onReset?: () => void; children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  state = { hasError: false, errorMsg: '' };
  static getDerivedStateFromError(err: Error) {
    return { hasError: true, errorMsg: err?.message || '3D rendering error' };
  }
  componentDidCatch(err: Error) {
    console.error('[Hero3DShowcase] 3D render error:', err);
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="relative h-full w-full">
        {this.props.fallback}
        <div className="absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#F49B5A]/45 bg-[#0B1426]/92 px-4 py-1.5 text-xs text-white shadow-xl backdrop-blur-md">
          <span className="truncate max-w-[220px]">3D unavailable ({this.state.errorMsg})</span>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMsg: '' });
              this.props.onReset?.();
            }}
            className="rounded-full bg-[#F49B5A] px-2.5 py-0.5 text-[11px] font-bold text-[#060B16]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }
}

function VehicleLoadingOverlay({ vehicleName, isLight }: { vehicleName: string; isLight: boolean }) {
  const { active, progress } = useProgress();
  if (!active && progress >= 100) return null;
  return (
    <div
      className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center backdrop-blur-sm transition-opacity ${
        isLight ? 'bg-[#DDE3EA]/70 text-[#111C2D]' : 'bg-[#05080F]/65 text-white'
      }`}
    >
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#F49B5A]/35 bg-[#0E172B]/85 px-6 py-4 text-center shadow-2xl">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#F49B5A]/30 border-t-[#F49B5A]" />
        <div className="font-display text-xs font-bold uppercase tracking-[0.16em] text-white">
          Loading {vehicleName}
        </div>
        <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-[#F49B5A] transition-all duration-200"
            style={{ width: `${Math.max(8, Math.round(progress))}%` }}
          />
        </div>
        <span className="font-mono text-[10px] text-[#FCD0AD]">{Math.round(progress)}%</span>
      </div>
    </div>
  );
}

function Live3DStage({
  activeVehicleIdx,
  activePart,
  setHoveredPart,
  onSelectPart,
  showHotspots,
  autoRotate,
  isMobile,
  isLight,
  resetSignal,
  onUserInteract,
  glbUrl,
}: {
  activeVehicleIdx: number;
  activePart: string | null;
  setHoveredPart: (k: string | null) => void;
  onSelectPart: (k: string) => void;
  showHotspots: boolean;
  autoRotate: boolean;
  isMobile: boolean;
  isLight: boolean;
  resetSignal: number;
  onUserInteract: () => void;
  glbUrl: string | null;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const current = SHOWCASE_VEHICLES[activeVehicleIdx];
  const tex = React.useMemo(() => getVehicleTextures(), []);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (groupRef.current) {
      groupRef.current.rotation.y = -0.50;
    }
    if (controlsRef.current) {
      controlsRef.current.object.position.set(0, isMobile ? 2.15 : 2.35, isMobile ? 11.4 : 11.0);
      controlsRef.current.target.set(0, 1.15, 0);
      controlsRef.current.update();
    }
  }, [resetSignal, isMobile]);

  useFrame((_state, delta) => {
    const safeDelta = Math.min(delta, 0.05);
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += safeDelta * 0.24;
    }
  });

  const renderHotspots = (list: HotspotDefinition[]) => {
    if (!showHotspots) return null;
    const pins = isMobile ? list.slice(0, 5) : list;
    return pins.map((hs) => {
      const isActive = activePart === hs.key;
      return (
        <Html
          key={hs.key}
          position={hs.position}
          center
          distanceFactor={isMobile ? 15 : 14}
          zIndexRange={[10, 0]}
        >
          <button
            type="button"
            onMouseEnter={() => {
              if (!isMobile) setHoveredPart(hs.key);
            }}
            onMouseLeave={() => {
              if (!isMobile) setHoveredPart(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPart(hs.key);
            }}
            aria-label={`Inspect ${hs.label}`}
            className={`group relative flex items-center justify-center rounded-full border touch-manipulation transition-all ${
              isMobile ? 'h-5 w-5' : 'h-3 w-3'
            } ${
              isActive
                ? 'scale-150 border-white bg-[#F49B5A] shadow-glow-lg opacity-100'
                : 'border-[#F49B5A]/75 bg-[#0A1224]/55 opacity-75 hover:scale-150 hover:bg-[#F49B5A] hover:opacity-100'
            }`}
          >
            {!isMobile && (
              <span className="hotspot-ring absolute inset-0 rounded-full border border-[#F49B5A]/45" />
            )}
            <span className={`rounded-full bg-white ${isMobile ? 'h-1.5 w-1.5' : 'h-1 w-1'}`} />
            {!isMobile && (
              <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded border border-white/15 bg-[#0B1426]/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white shadow-lg group-hover:block">
                {hs.label}
              </span>
            )}
          </button>
        </Html>
      );
    });
  };

  return (
    <>
      {/* High-contrast photographic studio rig (warm amber left-rear kicker vs cool white front key) */}
      <hemisphereLight args={['#DDE6F5', '#232830', isMobile ? 0.92 : 0.78]} />
      <ambientLight intensity={isMobile ? 0.36 : 0.24} />

      {/* Main cool-white overhead studio softbox key */}
      <directionalLight
        position={[6, 10, 8]}
        intensity={2.95}
        castShadow={!isMobile}
        shadow-mapSize={[1024, 1024]}
        color="#F8FAFF"
      />
      {/* Signature dramatic warm amber-orange kicker glowing down left-rear edge (exact match to all 3 photos!) */}
      <directionalLight position={[-10, 3.2, 4.8]} intensity={3.35} color="#F2843C" />
      <pointLight position={[-5.2, 2.2, 2.2]} intensity={isMobile ? 1.8 : 2.6} distance={14} decay={2} color="#FF964A" />
      {/* Cool studio rear-right separation fill so dark rear faces stay crisp */}
      <directionalLight position={[-6, 6.5, -10]} intensity={1.95} color="#CBDDF8" />
      {!isMobile && <pointLight position={[4.2, 1.8, 5.5]} intensity={1.25} color="#FFF0DC" />}

      {/* 6-sided high-contrast studio softbox reflections */}
      <Environment resolution={isMobile ? 64 : 256} frames={1}>
        <Lightformer
          form="rect"
          intensity={3.2}
          position={[0, 8.2, 1.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[18, 6.5, 1]}
          color="#FFFFFF"
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[0, 2.2, 9.5]}
          rotation={[0, Math.PI, 0]}
          scale={[14, 3.2, 1]}
          color="#F5F8FD"
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          position={[0, 2.6, -9.5]}
          rotation={[0, 0, 0]}
          scale={[14, 3.6, 1]}
          color="#CFDDF4"
        />
        {/* Tall warm amber strip light wrapping left-rear quarter */}
        <Lightformer
          form="rect"
          intensity={3.4}
          position={[-9.5, 2.6, 2.2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[10, 4.5, 1]}
          color="#F5883D"
        />
        <Lightformer
          form="rect"
          intensity={1.7}
          position={[9.5, 3.2, 1]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[10, 3.5, 1]}
          color="#C9D8EE"
        />
      </Environment>

      {/* Deep charcoal (dark theme) or soft silver studio (light theme) — vehicle PBR materials stay untouched! */}
      <fog attach="fog" args={[isLight ? '#DDE3EA' : '#05080F', 12, 24]} />

      {/* Sleek satin studio floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.006, 0]} receiveShadow>
        <circleGeometry args={[18, 64]} />
        <meshStandardMaterial
          map={isLight ? undefined : tex.studioFloorMap}
          color={isLight ? '#CFD7E2' : undefined}
          roughness={isLight ? 0.62 : 0.28}
          metalness={isLight ? 0.08 : 0.48}
          envMapIntensity={isLight ? 0.7 : 1.25}
        />
      </mesh>
      {/* Subtle luxury turntable hairline ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <planeGeometry args={[9.4, 9.4]} />
        <meshBasicMaterial
          map={tex.turntableRingMap}
          transparent
          opacity={isLight ? 0.24 : 0.48}
          depthWrite={false}
        />
      </mesh>

      {/* Initial rotation shows hero front ¾ angle right like the studio render */}
      <group ref={groupRef} rotation={[0, -0.50, 0]}>
        {glbUrl ? (
          <Suspense fallback={null}>
            <GltfVehicleModel
              url={glbUrl}
              targetSize={activeVehicleIdx === 2 ? 6.5 : activeVehicleIdx === 1 ? 6.0 : 5.0}
              lowDetail={isMobile}
            />
          </Suspense>
        ) : (
          <>
            {activeVehicleIdx === 0 && (
              <BoleroPickupModel
                lowDetail={isMobile}
                activePart={activePart}
                onHover={setHoveredPart}
                onSelect={onSelectPart}
              />
            )}
            {activeVehicleIdx === 1 && (
              <EicherTruckModel
                lowDetail={isMobile}
                activePart={activePart}
                onHover={setHoveredPart}
                onSelect={onSelectPart}
              />
            )}
            {activeVehicleIdx === 2 && (
              <HeavyLorryModel
                lowDetail={isMobile}
                activePart={activePart}
                onHover={setHoveredPart}
                onSelect={onSelectPart}
              />
            )}
          </>
        )}
        {renderHotspots(current.hotspots)}
      </group>

      {isMobile ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <circleGeometry args={[3.6, 24]} />
          <meshBasicMaterial color="#000000" transparent opacity={0.34} />
        </mesh>
      ) : (
        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={isLight ? 0.42 : 0.62} scale={16} blur={2.4} far={5} />
      )}

      {/* Wide-angle free ANY-direction 3D orbit (auto-pauses on manual drag!) */}
      <OrbitControls
        ref={controlsRef}
        onStart={onUserInteract}
        enablePan={false}
        enableZoom={!isMobile}
        minDistance={5.5}
        maxDistance={16}
        enableDamping
        dampingFactor={0.07}
        minPolarAngle={0.22}
        maxPolarAngle={1.54}
        target={[0, 1.15, 0]}
      />
    </>
  );
}

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function Hero3DShowcase() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { settings } = useSiteConfig();
  const { isLight } = useTheme();

  const wrapperRef = useRef<HTMLDivElement>(null);
  const lastWidthRef = useRef(typeof window !== 'undefined' ? window.innerWidth : 1280);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [viewMode, setViewMode] = useState<'studio' | '3d'>('studio');
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [hotspotData, setHotspotData] = useState<Record<VehicleHeroKey, Record<string, Product>>>({
    bolero: {},
    eicher: {},
    lorry: {},
  });
  const [glbAvailable, setGlbAvailable] = useState<Record<VehicleHeroKey, boolean>>({
    bolero: false,
    eicher: false,
    lorry: false,
  });
  const [webglReady] = useState(() => (typeof window !== 'undefined' ? checkWebGLSupport() : true));

  // Auto-detect real exported .glb 3D models (bolero-pickup.glb, eicher-container-truck.glb, heavy-lorry.glb)
  useEffect(() => {
    let active = true;
    Promise.all(
      SHOWCASE_VEHICLES.map((v) =>
        fetch(v.glbUrl, { method: 'HEAD' })
          .then((res) => {
            const ct = res.headers.get('content-type') || '';
            return [v.key, res.ok && !ct.includes('text/html')] as const;
          })
          .catch(() => [v.key, false] as const)
      )
    ).then((results) => {
      if (!active) return;
      const next = { bolero: false, eicher: false, lorry: false };
      results.forEach(([k, ok]) => {
        next[k] = ok;
      });
      setGlbAvailable(next);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth;
      if (w !== lastWidthRef.current) {
        lastWidthRef.current = w;
        setIsMobile(w < 768);
      }
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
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

  const renderStudioStage = (mobile: boolean) => {
    const pins = mobile ? currentVehicle.hotspots.slice(0, 5) : currentVehicle.hotspots;
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#050609]"
        onClick={() => setSelectedPart(null)}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={currentVehicle.key}
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className={`relative aspect-[16/9] ${mobile ? 'w-full' : 'w-full max-w-[1180px]'}`}
          >
            <img
              src={currentVehicle.image}
              alt={vName}
              draggable={false}
              className="h-full w-full select-none object-contain"
              style={
                mobile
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
                    }
              }
            />

            {/* Seamless 4-edge gradient feathering matching exact studio black */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_52%_52%,transparent_48%,rgba(5,6,9,0.7)_76%,#050609_96%)]" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-[18%] bg-gradient-to-r from-[#050609] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-[18%] bg-gradient-to-l from-[#050609] to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[14%] bg-gradient-to-b from-[#050609] to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[16%] bg-gradient-to-t from-[#050609] to-transparent" />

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
                    className={`group absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border touch-manipulation transition-all ${
                      mobile ? 'flex h-6 w-6 items-center justify-center' : 'flex h-4 w-4 items-center justify-center'
                    } ${
                      isActive
                        ? 'scale-125 border-white bg-[#F49B5A] shadow-[0_0_20px_rgba(244,155,90,0.85)]'
                        : 'border-[#F8B17C]/80 bg-[#060B16]/70 hover:scale-125 hover:border-white hover:bg-[#F49B5A]'
                    }`}
                  >
                    <span className="hotspot-ring absolute inset-0 rounded-full border border-[#F49B5A]/55" />
                    <span
                      className={`rounded-full bg-white ${mobile ? 'h-1.5 w-1.5' : 'h-1.5 w-1.5'}`}
                    />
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

  const fallbackImage = (
    <div className="relative flex h-full w-full items-center justify-center bg-[#060B16]">
      <img
        src={currentVehicle.image}
        alt={vName}
        className="h-full w-full object-contain object-center"
      />
    </div>
  );

  const renderLive3DCanvas = () =>
    webglReady && !contextLost ? (
      <div className="relative h-full w-full">
        {/* Theme-aware studio backdrop (Dark: velvety obsidian + amber rim; Light: soft brushed silver studio) */}
        <div
          className={`pointer-events-none absolute inset-0 ${
            isLight
              ? 'bg-transparent'
              : 'bg-[radial-gradient(ellipse_at_54%_55%,rgba(242,132,60,0.12),rgba(16,24,42,0.32)_42%,#05080F_78%)]'
          }`}
        />
        <VehicleLoadingOverlay vehicleName={vName} isLight={isLight} />
        <CanvasErrorBoundary fallback={fallbackImage} onReset={() => setResetSignal((n) => n + 1)}>
          <Canvas
            shadows={!isMobile}
            dpr={isMobile ? [1, 1.25] : [1, 1.75]}
            camera={{
              position: [0, isMobile ? 2.15 : 2.35, isMobile ? 11.4 : 11.0],
              fov: isMobile ? 36 : 34,
            }}
            gl={{
              antialias: !isMobile,
              alpha: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: isLight ? 1.06 : 1.2,
              powerPreference: isMobile ? 'default' : 'high-performance',
            }}
            onCreated={({ gl }) => {
              gl.setClearColor(0x000000, 0);
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setContextLost(true);
              });
              gl.domElement.addEventListener('webglcontextrestored', () => setContextLost(false));
            }}
          >
            <Suspense fallback={null}>
              <Live3DStage
                activeVehicleIdx={activeIdx}
                activePart={activeHotspotKey}
                setHoveredPart={setHoveredPart}
                onSelectPart={(k) => setSelectedPart((prev) => (prev === k ? null : k))}
                showHotspots={showHotspots}
                autoRotate={autoRotate}
                isMobile={isMobile}
                isLight={isLight}
                resetSignal={resetSignal}
                onUserInteract={() => setAutoRotate(false)}
                glbUrl={glbAvailable[currentVehicle.key] ? currentVehicle.glbUrl : null}
              />
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      </div>
    ) : (
      fallbackImage
    );

  // ---------------- MOBILE ZERO-OVERLAP STUDIO & 3D LAYOUT ----------------
  if (isMobile) {
    return (
      <section
        className="preserve-dark relative flex w-full flex-col overflow-x-hidden bg-[#060B16] pb-10 pt-[64px]"
        aria-label="Royal Manoj Agencies — Interactive Vehicle Showroom"
      >
        <div
          className={`relative aspect-[16/9] w-full overflow-hidden bg-[#060B16] ${
            viewMode === '3d' ? 'touch-none' : ''
          }`}
        >
          {viewMode === 'studio' ? renderStudioStage(true) : renderLive3DCanvas()}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#060B16] to-transparent" />

          {/* Clean View Mode Switcher (Top-Left) */}
          <div className="absolute left-3 top-3 z-20 inline-flex items-center rounded-full border border-white/15 bg-[#0B1426]/90 p-0.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                setViewMode('studio');
                setSelectedPart(null);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold touch-manipulation transition-colors ${
                viewMode === 'studio' ? 'bg-[#F49B5A] text-[#060B16]' : 'text-[#CCD5E3]'
              }`}
            >
              <ImageIcon className="h-3 w-3" /> Studio
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('3d');
                setSelectedPart(null);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold touch-manipulation transition-colors ${
                viewMode === '3d' ? 'bg-[#F49B5A] text-[#060B16]' : 'text-[#CCD5E3]'
              }`}
            >
              <Box className="h-3 w-3" /> Free 3D
            </button>
          </div>

          {/* Right Icon Controls */}
          <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5">
            {viewMode === '3d' && (
              <button
                type="button"
                onClick={() => setAutoRotate((a) => !a)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#F49B5A]/45 bg-[#0B1426]/88 text-[#F8B17C] touch-manipulation backdrop-blur-sm"
                aria-label={autoRotate ? 'Pause rotation' : 'Resume rotation'}
              >
                {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
            )}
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
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border touch-manipulation backdrop-blur-sm ${
                showHotspots
                  ? 'border-[#F49B5A]/60 bg-[#F49B5A]/15 text-[#FCD0AD]'
                  : 'border-white/15 bg-[#0B1426]/88 text-[#96A5BD]'
              }`}
              aria-label="Toggle hotspot pins"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-[#060B16]/75 px-3 py-0.5 text-[10px] font-semibold text-[#CCD5E3]">
            {viewMode === 'studio'
              ? showHotspots
                ? 'Tap pins to inspect parts'
                : 'Tap target icon for part pins'
              : t('hero.dragToRotate')}
          </div>
        </div>

        {/* Inline Mobile Component Info Card when tapped (works in Studio View & Free 3D) */}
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
    );
  }

  // ---------------- DESKTOP FULL-SCREEN STUDIO & 3D SHOWROOM ----------------
  return (
    <section
      ref={wrapperRef}
      className={`relative h-[100dvh] min-h-[600px] w-full overflow-hidden ${
        isLight && viewMode === '3d'
          ? 'bg-[radial-gradient(ellipse_at_68%_50%,#EEF2F6_0%,#DDE3EA_58%,#CFD7E2_100%)]'
          : 'preserve-dark bg-[#050609]'
      }`}
      aria-label="Royal Manoj Agencies — Vehicle Showroom"
    >
      {/* Full-screen Visual Stage (Studio photo view OR Free interactive 3D) */}
      <div
        className={`absolute inset-0 flex items-center justify-center lg:pl-[330px] ${
          viewMode === '3d' ? 'cursor-grab touch-none active:cursor-grabbing' : ''
        }`}
      >
        {viewMode === 'studio' ? renderStudioStage(false) : renderLive3DCanvas()}
      </div>

      {/* Seamless studio edge scrims (matches silver studio in Light Free 3D, deep obsidian in Studio/Dark) */}
      {isLight && viewMode === '3d' ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#DDE3EA]/80 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#DDE3EA]/60 to-transparent" />
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#050609_0%,rgba(5,6,9,0.92)_24%,rgba(5,6,9,0.22)_46%,transparent_68%)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#050609] via-[#050609]/65 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#050609]/90 to-transparent" />
        </>
      )}

      {/* Desktop Selected Component Info Card (Top-Right corner, works in Studio View & Free 3D) */}
      <AnimatePresence>
        {activeHotspotMeta && (
          <div className="pointer-events-none absolute right-6 top-24 z-30 hidden lg:block xl:right-10">
            {renderInfoCard(false)}
          </div>
        )}
      </AnimatePresence>

      <div className="pointer-events-none relative z-20 mx-auto flex h-full max-w-[1360px] flex-col justify-between gap-4 px-6 pb-5 pt-20 lg:px-10">
        <div className="flex min-h-0 flex-1 flex-col justify-center lg:max-w-[500px]">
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

          <p className="mt-4 max-w-[380px] text-[14px] leading-[1.68] text-[#96A5BD]">{vDesc}</p>

          {/* Clean Uncluttered Actions: Explore CTA + Studio/3D Segmented Toggle + Pin Toggle */}
          <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-2.5">
            <Link
              to={`/catalog?vehicle=${encodeURIComponent(currentVehicle.vehicleSlug)}`}
              className="btn-primary h-[42px] px-5"
            >
              {t('hero.exploreParts')}
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div
              role="group"
              aria-label="Vehicle view mode"
              className="inline-flex h-[42px] items-center rounded-lg border border-white/12 bg-[#0E172B]/90 p-1 backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => {
                  setViewMode('studio');
                  setSelectedPart(null);
                  setHoveredPart(null);
                }}
                className={`inline-flex h-full items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                  viewMode === 'studio'
                    ? 'bg-[#F49B5A] text-[#060B16]'
                    : 'text-[#96A5BD] hover:text-white'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                {t('hero.studioView')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('3d');
                  setSelectedPart(null);
                  setHoveredPart(null);
                }}
                className={`inline-flex h-full items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                  viewMode === '3d'
                    ? 'bg-[#F49B5A] text-[#060B16]'
                    : 'text-[#96A5BD] hover:text-white'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                Free 3D
              </button>
            </div>

            {viewMode === '3d' && (
              <>
                <button
                  type="button"
                  onClick={() => setAutoRotate((a) => !a)}
                  className="btn-secondary h-[42px] px-3.5 text-xs font-medium"
                  title={autoRotate ? 'Pause auto-rotate' : 'Auto-rotate 360°'}
                >
                  {autoRotate ? (
                    <Pause className="h-4 w-4 text-[#F8B17C]" />
                  ) : (
                    <Play className="h-4 w-4 text-[#F8B17C]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setResetSignal((n) => n + 1)}
                  className="btn-secondary h-[42px] w-[42px] p-0"
                  title="Reset 3D camera"
                  aria-label="Reset 3D camera"
                >
                  <RotateCcw className="h-4 w-4 text-[#F8B17C]" />
                </button>
              </>
            )}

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
            {viewMode === 'studio'
              ? showHotspots
                ? 'Hover or click highlighted pins on the vehicle to inspect parts'
                : 'Click the target icon to show interactive part pins'
              : t('hero.dragAnyDir')}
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
  );
}
