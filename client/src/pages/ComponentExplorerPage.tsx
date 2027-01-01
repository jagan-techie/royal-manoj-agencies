import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, ShieldCheck, MessageCircle, Wrench } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { isStaticHosting, STATIC_PRODUCTS } from '../data/staticFallback';
import { Product } from '../types';
import { getDisplayPrice, getStockMeta, buildWhatsAppUrl, buildProductWhatsAppMessage, assetUrl } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { SectionHeading } from '../components/ui/Primitives';

interface AssemblyPin {
  id: string;
  label: string;
  x: number;
  y: number;
  detail: string;
}

interface AssemblySystem {
  id: string;
  name: string;
  categorySlug: string;
  partNumberHint: string;
  image: string;
  description: string;
  pins: AssemblyPin[];
}

const ASSEMBLIES: AssemblySystem[] = [
  {
    id: 'engine',
    name: 'Engine Overhaul Assembly',
    categorySlug: 'engine-parts',
    partNumberHint: 'ENG-ASM-001',
    image: assetUrl('/images/parts/engine-parts.jpg'),
    description:
      'Inspect core reciprocating and sealing components across Bolero, Eicher, and heavy-duty diesel engines.',
    pins: [
      { id: 'pistons', label: 'Pistons & Rings', x: 30, y: 28, detail: 'Forged alloy pistons with compression & oil control rings' },
      { id: 'liner', label: 'Cylinder Liner', x: 63, y: 24, detail: 'Honed wet/dry liner sleeves for commercial diesel blocks' },
      { id: 'conrod', label: 'Connecting Rod & Bearings', x: 42, y: 61, detail: 'Matched connecting rod shell bearings and wrist pins' },
      { id: 'gasket', label: 'MLS Head Gasket', x: 68, y: 62, detail: 'Multi-layer steel cylinder head sealing gasket' },
      { id: 'gear', label: 'Timing Gear', x: 83, y: 78, detail: 'Helical hardened crankshaft timing gear' },
    ],
  },
  {
    id: 'brakes',
    name: 'Brake Drum & Shoe System',
    categorySlug: 'brake-systems',
    partNumberHint: 'BRK-DRM-003',
    image: assetUrl('/images/parts/brake-systems.jpg'),
    description:
      'Commercial cast-iron drums, high-friction riveted shoes, return springs, and anchor pins.',
    pins: [
      { id: 'drum', label: 'Cast-Iron Brake Drum', x: 50, y: 42, detail: 'Heat-dissipating ribbed commercial brake drum' },
      { id: 'shoe-l', label: 'Primary Brake Shoe', x: 20, y: 58, detail: 'Riveted high-friction commercial lining assembly' },
      { id: 'shoe-r', label: 'Secondary Brake Shoe', x: 80, y: 58, detail: 'Balanced trailing shoe with anchor seat' },
      { id: 'springs', label: 'Return Springs & Pins', x: 31, y: 68, detail: 'Tempered steel shoe return springs & clevis pins' },
    ],
  },
  {
    id: 'clutch',
    name: 'Clutch & Drivetrain Assembly',
    categorySlug: 'clutch-gearbox',
    partNumberHint: 'GBX-CLT-005',
    image: assetUrl('/images/parts/clutch-gearbox.jpg'),
    description:
      'Heavy-torque diaphragm pressure plates, splined damper clutch discs, and release bearings.',
    pins: [
      { id: 'pressure', label: 'Diaphragm Pressure Plate', x: 32, y: 52, detail: 'High-clamp balanced steel cover assembly' },
      { id: 'disc', label: 'Friction Clutch Disc', x: 73, y: 39, detail: 'Heavy-duty splined damper hub clutch plate' },
      { id: 'bearing', label: 'Release Bearing', x: 64, y: 73, detail: 'Sealed angular-contact throw-out bearing' },
    ],
  },
  {
    id: 'wheel',
    name: 'Wheel Hub & Bearing Assembly',
    categorySlug: 'wheel-hub',
    partNumberHint: 'WHL-FRT-002',
    image: assetUrl('/images/parts/wheel-hub.jpg'),
    description:
      'Multi-stud commercial wheel hubs paired with taper roller bearings and heavy-duty oil seals.',
    pins: [
      { id: 'hub', label: 'Front Hub Housing', x: 45, y: 48, detail: '10-stud / commercial bolt-circle machined hub' },
      { id: 'bearing', label: 'Taper Roller Bearings', x: 73, y: 62, detail: 'Axial-load hardened bearing race set' },
      { id: 'seal', label: 'Hub Oil Seal', x: 24, y: 66, detail: 'Dust-shielded elastomer grease/oil seal' },
    ],
  },
  {
    id: 'suspension',
    name: 'Multi-Leaf Spring Pack',
    categorySlug: 'suspension',
    partNumberHint: 'SUS-LFS-004',
    image: assetUrl('/images/parts/suspension.jpg'),
    description:
      'Shot-peened alloy steel leaf spring packs, center bolts, shackle brackets, and U-bolts.',
    pins: [
      { id: 'leaves', label: 'Forged Leaf Pack', x: 48, y: 46, detail: 'Heat-treated SUP9 spring alloy leaves' },
      { id: 'shackle', label: 'Shackle & Bracket', x: 76, y: 58, detail: 'Cast steel pivot bracket & greasable pin' },
      { id: 'ubolt', label: 'Clamps & U-Bolts', x: 28, y: 60, detail: 'High-tensile axle locating fasteners' },
    ],
  },
  {
    id: 'steering',
    name: 'Steering Box & Linkage',
    categorySlug: 'steering',
    partNumberHint: 'STR-DRG-007',
    image: assetUrl('/images/parts/steering.jpg'),
    description:
      'Steering gearboxes, forged drag links, tie-rod ends, and king pin kits for crisp stability.',
    pins: [
      { id: 'box', label: 'Steering Gearbox', x: 35, y: 44, detail: 'Precision recirculating-ball steering unit' },
      { id: 'tierod', label: 'Drag Link & Tie-Rod Ends', x: 64, y: 58, detail: 'Forged ball-joint ends with rubber dust boots' },
      { id: 'kingpin', label: 'King Pin Kit', x: 52, y: 74, detail: 'Axle swivel pin, bushes & thrust bearings' },
    ],
  },
];

/**
 * Modular Technical Assembly & Component Explorer (studio-photographed assemblies
 * with interactive callout pins backed directly by live MongoDB product records).
 */
export function ComponentExplorerPage() {
  const { user } = useAuth();
  const { settings } = useSiteConfig();

  const [activeId, setActiveId] = useState(ASSEMBLIES[0].id);
  const [selectedPin, setSelectedPin] = useState<AssemblyPin>(ASSEMBLIES[0].pins[0]);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    if (isStaticHosting()) {
      setProducts(STATIC_PRODUCTS);
      return;
    }
    apiRequest<{ success: boolean; products: Product[] }>('/products', { params: { limit: 60 } })
      .then((res) => setProducts(res.products?.length ? res.products : STATIC_PRODUCTS))
      .catch(() => setProducts(STATIC_PRODUCTS));
  }, []);

  const current = ASSEMBLIES.find((a) => a.id === activeId) || ASSEMBLIES[0];
  const matchedProduct = products.find((p) => p.partNumber === current.partNumberHint);
  const price = matchedProduct ? getDisplayPrice(matchedProduct, user) : null;
  const stock = matchedProduct ? getStockMeta(matchedProduct.stockStatus, matchedProduct.stockQty) : null;
  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    buildProductWhatsAppMessage({
      name: matchedProduct?.name || current.name,
      partNumber: matchedProduct?.partNumber || current.partNumberHint,
    })
  );

  const selectAssembly = (asm: AssemblySystem) => {
    setActiveId(asm.id);
    setSelectedPin(asm.pins[0]);
  };

  return (
    <div className="min-h-screen bg-[#060B16] pb-20 pt-24">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <SectionHeading
          eyebrow="Technical Assembly Explorer"
          title="Explore Major Vehicle Systems"
          subtitle="Select a commercial assembly and tap any numbered callout pin to inspect sub-components, live part numbers, pricing, and compatibility."
        />

        {/* Assembly Selector Tabs */}
        <div className="mobile-scroll-x mb-8 flex gap-2 pb-1">
          {ASSEMBLIES.map((asm) => (
            <button
              key={asm.id}
              type="button"
              onClick={() => selectAssembly(asm)}
              className={`shrink-0 rounded-lg border px-4 py-2.5 text-[13px] font-medium transition-colors ${
                asm.id === activeId
                  ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-white'
                  : 'border-white/10 bg-[#0E172B] text-[#96A5BD] hover:border-white/25 hover:text-white'
              }`}
            >
              {asm.name}
            </button>
          ))}
        </div>

        {/* Interactive Diagram + Side Info Panel */}
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          {/* Annotated Studio Assembly Stage */}
          <div className="preserve-dark relative overflow-hidden rounded-xl border border-white/10 bg-[#111318]">
            <div className="relative aspect-[4/3] w-full">
              <img
                src={current.image}
                alt={current.name}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060B16]/70 via-transparent to-transparent" />

              {/* Interactive Callout Pins */}
              {current.pins.map((pin, idx) => {
                const isActive = selectedPin.id === pin.id;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setSelectedPin(pin)}
                    onMouseEnter={() => setSelectedPin(pin)}
                    style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                    aria-label={pin.label}
                    className={`absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border font-mono text-[11px] font-bold transition-transform ${
                      isActive
                        ? 'z-20 scale-125 border-white bg-[#F49B5A] font-semibold text-[#060B16] shadow-lg'
                        : 'z-10 border-[#F49B5A] bg-[#060B16]/85 text-[#F4F5F7] hover:scale-110'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}

              <div className="absolute bottom-3 left-4 flex items-center gap-2 rounded-md border border-white/10 bg-[#060B16]/85 px-3 py-1.5 text-[11px] text-[#CCD5E3]">
                <Layers className="h-3.5 w-3.5 text-[#F8B17C]" />
                {current.pins.length} interactive callouts · Studio reference photograph
              </div>
            </div>
          </div>

          {/* Right Inspection Panel */}
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-white/10 bg-[#0E172B] p-6">
            <div className="space-y-5">
              <div>
                <span className="font-mono text-[11px] font-semibold text-[#F8B17C]">
                  {matchedProduct?.partNumber || current.partNumberHint}
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">
                  {matchedProduct?.name || current.name}
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-[#96A5BD]">
                  {current.description}
                </p>
              </div>

              {/* Active Pin Detail */}
              <div className="rounded-lg border border-[#F49B5A]/35 bg-[#F49B5A]/[0.07] p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[#F8B17C]">
                  <Wrench className="h-3.5 w-3.5" />
                  Selected Callout
                </div>
                <div className="mt-1 text-base font-semibold text-white">{selectedPin.label}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#C9CFD9]">{selectedPin.detail}</p>
              </div>

              {/* Callout Index List */}
              <div className="space-y-1.5">
                {current.pins.map((pin, idx) => (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setSelectedPin(pin)}
                    className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      selectedPin.id === pin.id
                        ? 'border-[#F49B5A]/50 bg-white/[0.05] text-white'
                        : 'border-white/[0.06] text-[#96A5BD] hover:bg-white/[0.03] hover:text-white'
                    }`}
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F49B5A]/20 font-mono text-[10px] font-bold text-[#F8B17C]">
                      {idx + 1}
                    </span>
                    <span className="font-medium">{pin.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Pricing, Availability & CTAs */}
            <div className="border-t border-white/10 pt-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-[#6C7D99]">Configured Price</div>
                  <div className="font-mono text-lg font-bold text-white tabular-nums">
                    {price ? price.text : 'Price on Request'}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    stock ? stock.className : 'border-white/15 bg-white/[0.05] text-[#C9CFD9]'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {stock ? stock.label : 'Check Availability'}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                <Link
                  to={
                    matchedProduct
                      ? `/products/${matchedProduct.slug}`
                      : `/catalog?category=${encodeURIComponent(current.categorySlug)}`
                  }
                  className="btn-primary w-full py-2.5"
                >
                  View Products
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <div className="flex gap-2">
                  <Link
                    to={`/contact?part=${encodeURIComponent(matchedProduct?.name || current.name)}&partNo=${encodeURIComponent(matchedProduct?.partNumber || current.partNumberHint)}`}
                    className="btn-secondary flex-1 py-2.5 text-xs"
                  >
                    Request Quote
                  </Link>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-emerald-400 hover:bg-emerald-500/20"
                      aria-label="WhatsApp Enquiry"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
