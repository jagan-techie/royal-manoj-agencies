import type { Category, Product, VehicleModel } from '../types';
import type { AboutPayload } from '../components/about/aboutTypes';

/**
 * Returns true when running on GitHub Pages static hosting without a configured backend API URL.
 * Allows the public site to render cleanly with zero failed /api/v1/* 404 console errors while
 * keeping live backend mode 100% active whenever VITE_API_URL is set or running locally.
 */
export function isStaticHosting(): boolean {
  if (import.meta.env.VITE_API_URL) return false;
  if (typeof window === 'undefined') return false;
  return /(\.github\.io$|\.vercel\.app$|^www\.royalmanojagencies\.in$|^royalmanojagencies\.in$)/i.test(
    window.location.hostname
  );
}

export const STATIC_CATEGORIES: Category[] = [
  { _id: 'cat-engine-parts', name: 'Engine Parts', slug: 'engine-parts', icon: 'Cpu', description: 'Engine assemblies, pistons, cylinder liners, gasket kits, timing gears, and valve trains.', sortOrder: 1, productCount: 1, isActive: true },
  { _id: 'cat-clutch-gearbox', name: 'Clutch & Gearbox', slug: 'clutch-gearbox', icon: 'Cog', description: 'Clutch plates, pressure plates, release bearings, synchromesh rings, and gearbox shafts.', sortOrder: 2, productCount: 1, isActive: true },
  { _id: 'cat-brake-systems', name: 'Brake Systems', slug: 'brake-systems', icon: 'Disc', description: 'Brake drums, discs, linings, wheel cylinders, master cylinders, and air brake valves.', sortOrder: 3, productCount: 1, isActive: true },
  { _id: 'cat-suspension', name: 'Suspension Components', slug: 'suspension', icon: 'Layers', description: 'Leaf springs, shock absorbers, center bolts, shackle pins, bushings, and U-bolts.', sortOrder: 4, productCount: 1, isActive: true },
  { _id: 'cat-steering', name: 'Steering Components', slug: 'steering', icon: 'Compass', description: 'Tie rod ends, drag links, king pin kits, steering boxes, and power steering pumps.', sortOrder: 5, productCount: 1, isActive: true },
  { _id: 'cat-electrical', name: 'Electrical Components', slug: 'electrical', icon: 'Zap', description: 'Alternators, starter motors, headlamps, wiring harnesses, sensors, and relays.', sortOrder: 6, productCount: 1, isActive: true },
  { _id: 'cat-filters', name: 'Filters', slug: 'filters', icon: 'Filter', description: 'Oil filters, fuel filters, air cleaner elements, hydraulic filters, and water separators.', sortOrder: 7, productCount: 1, isActive: true },
  { _id: 'cat-body-parts', name: 'Body Parts', slug: 'body-parts', icon: 'Shield', description: 'Cabin panels, bumpers, doors, mirrors, grilles, mudguards, and load-body hardware.', sortOrder: 8, productCount: 1, isActive: true },
  { _id: 'cat-cooling-systems', name: 'Cooling Systems', slug: 'cooling-systems', icon: 'Thermometer', description: 'Radiators, water pumps, thermostats, intercoolers, cooling fans, and silicone hoses.', sortOrder: 9, productCount: 1, isActive: true },
  { _id: 'cat-transmission', name: 'Transmission Components', slug: 'transmission', icon: 'GitBranch', description: 'Propeller shafts, UJ crosses, differential crown-wheel sets, axle shafts, and bearings.', sortOrder: 10, productCount: 0, isActive: true },
  { _id: 'cat-wheel-hub', name: 'Wheel & Hub Assemblies', slug: 'wheel-hub', icon: 'CircleDot', description: 'Front & rear wheel hubs, wheel rims, lug bolts, oil seals, and taper roller bearings.', sortOrder: 11, productCount: 1, isActive: true },
  { _id: 'cat-accessories', name: 'Accessories & Consumables', slug: 'accessories', icon: 'Wrench', description: 'Fasteners, mounting kits, safety reflectors, wiper assemblies, and service hardware.', sortOrder: 12, productCount: 0, isActive: true },
];

export const STATIC_VEHICLES: VehicleModel[] = [
  { _id: 'veh-bolero', name: 'Mahindra Bolero Pickup / Goods Vehicle', slug: 'mahindra-bolero-pickup', brand: 'Mahindra', category: 'bolero', heroKey: 'bolero', showcaseOrder: 1, isFeatured: true, isActive: true, variants: ['Bolero Pik-Up FB', 'Bolero MaxiTruck Plus', 'Bolero Camper', 'Bolero City Pik-Up'], description: 'Light commercial utility pickup chassis engineered for rugged regional cargo routes.' },
  { _id: 'veh-eicher', name: 'Eicher Commercial Truck', slug: 'eicher-commercial-truck', brand: 'Eicher', category: 'eicher', heroKey: 'eicher', showcaseOrder: 2, isFeatured: true, isActive: true, variants: ['Eicher Pro 2049', 'Eicher Pro 2059XP', 'Eicher Pro 3015', 'Eicher 10.59 / 11.10'], description: 'Medium-duty commercial freight platform built for long-hour logistics and city distribution.' },
  { _id: 'veh-lorry', name: 'Heavy Duty Commercial Lorry', slug: 'heavy-duty-lorry', brand: 'Multi-Brand Heavy Duty', category: 'heavy-lorry', heroKey: 'lorry', showcaseOrder: 3, isFeatured: true, isActive: true, variants: ['6-Wheeler Cargo', '10-Wheeler Tipper', '12-Wheeler Haulage', '14-Wheeler Multi-Axle'], description: 'Heavy-tonnage multi-axle haulage architecture designed for extreme load cycles.' },
  { _id: 'veh-commercial', name: 'Other Compatible Commercial Vehicles', slug: 'other-commercial-vehicles', brand: 'Universal Commercial', category: 'commercial', showcaseOrder: 4, isFeatured: false, isActive: true, variants: ['LCV Cargo', 'MDV Freight', 'HCV Multi-Axle'], description: 'Cross-compatible OEM-spec spare assemblies serving mixed commercial workshops.' },
];

const CAT_MAP = new Map(STATIC_CATEGORIES.map((c) => [c.slug, c]));
const ALL_COMPAT = STATIC_VEHICLES.slice(0, 3).map((vm) => ({ vehicleModel: vm, variants: [] as string[] }));

/**
 * Verified catalog reference items (all marked Price on Request / Check Availability —
 * zero fabricated prices or stock counts).
 */
export const STATIC_PRODUCTS: Product[] = [
  { _id: 'bp-001', name: 'Engine Assembly & Overhaul Kit', slug: 'engine-assembly-overhaul-kit-eng-asm-001', partNumber: 'ENG-ASM-001', oemReference: 'OEM-REF-ENG01', category: CAT_MAP.get('engine-parts')!, brand: 'OEM Spec', shortDescription: 'Complete commercial diesel engine overhaul components and top-end assembly reference.', description: 'Precision-machined diesel engine assembly components covering cylinder block hardware, gasket kits, pistons, rings, and valve train spares.', images: [{ url: '/images/parts/engine-parts.jpg', alt: 'Engine Assembly & Overhaul Kit' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'engine', isFeatured: true, isBestSeller: true, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-002', name: 'Front Wheel & Hub Assembly', slug: 'front-wheel-hub-assembly-whl-frt-002', partNumber: 'WHL-FRT-002', oemReference: 'OEM-REF-WHL02', category: CAT_MAP.get('wheel-hub')!, brand: 'OEM Spec', shortDescription: 'Heavy-duty front wheel hub, bearing housing, stud bolts, and seal assembly.', description: 'High-load front wheel hub assembly engineered to resist axial shock and thermal cycling on loaded commercial trucks and pickups.', images: [{ url: '/images/parts/wheel-hub.jpg', alt: 'Front Wheel & Hub Assembly' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'front-wheel', isFeatured: true, isBestSeller: true, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-003', name: 'Heavy-Duty Brake Drum & Shoe Kit', slug: 'heavy-duty-brake-drum-shoe-kit-brk-drm-003', partNumber: 'BRK-DRM-003', oemReference: 'OEM-REF-BRK03', category: CAT_MAP.get('brake-systems')!, brand: 'OEM Spec', shortDescription: 'Commercial brake drum, friction lining shoes, and hydraulic/air actuation kit.', description: 'Balanced cast-iron brake drum and high-friction commercial brake shoe kit suited for steep grades and full payload braking performance.', images: [{ url: '/images/parts/brake-systems.jpg', alt: 'Heavy-Duty Brake Drum & Shoe Kit' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'brakes', isFeatured: true, isBestSeller: true, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-004', name: 'Multi-Leaf Spring Suspension Pack', slug: 'multi-leaf-spring-suspension-pack-sus-lfs-004', partNumber: 'SUS-LFS-004', oemReference: 'OEM-REF-SUS04', category: CAT_MAP.get('suspension')!, brand: 'OEM Spec', shortDescription: 'Shot-peened parabolic and multi-leaf spring assemblies with centre bolts & shackle pins.', description: 'Heavy-payload leaf spring packs heat-treated for fatigue resistance across uneven rural and highway freight routes.', images: [{ url: '/images/parts/suspension.jpg', alt: 'Multi-Leaf Spring Suspension Pack' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'suspension', isFeatured: true, isBestSeller: false, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-005', name: 'Clutch Plate & Gearbox Assembly', slug: 'clutch-plate-gearbox-assembly-gbx-clt-005', partNumber: 'GBX-CLT-005', oemReference: 'OEM-REF-GBX05', category: CAT_MAP.get('clutch-gearbox')!, brand: 'OEM Spec', shortDescription: 'Commercial clutch disc, diaphragm pressure plate, release bearing, and gearbox internals.', description: 'High-torque clutch and transmission overhaul assembly built for frequent stop-start urban cargo cycles.', images: [{ url: '/images/parts/clutch-gearbox.jpg', alt: 'Clutch Plate & Gearbox Assembly' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'gearbox', isFeatured: true, isBestSeller: true, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-006', name: 'Radiator & Cooling Fan Assembly', slug: 'radiator-cooling-fan-assembly-clg-rad-006', partNumber: 'CLG-RAD-006', oemReference: 'OEM-REF-CLG06', category: CAT_MAP.get('cooling-systems')!, brand: 'OEM Spec', shortDescription: 'Aluminum-core commercial radiator, shroud, viscous fan, and thermostat kit.', description: 'High-efficiency tube-and-fin cooling assembly engineered to sustain optimal diesel operating temperature.', images: [{ url: '/images/vehicles/bolero-hero.jpg', alt: 'Radiator & Cooling Fan Assembly' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'cooling', isFeatured: false, isBestSeller: false, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-007', name: 'Steering Box & Drag Link Assembly', slug: 'steering-box-drag-link-assembly-str-drg-007', partNumber: 'STR-DRG-007', oemReference: 'OEM-REF-STR07', category: CAT_MAP.get('steering')!, brand: 'OEM Spec', shortDescription: 'Precision tie-rod ends, drag link, king-pin kit, and steering gearbox spares.', description: 'Complete front steering linkage components delivering crisp directional stability under commercial payloads.', images: [{ url: '/images/parts/steering.jpg', alt: 'Steering Box & Drag Link Assembly' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'steering', isFeatured: false, isBestSeller: false, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-008', name: 'Commercial Cabin Panel & Bumper Set', slug: 'commercial-cabin-panel-bumper-set-bdy-cab-008', partNumber: 'BDY-CAB-008', oemReference: 'OEM-REF-BDY08', category: CAT_MAP.get('body-parts')!, brand: 'OEM Spec', shortDescription: 'Replacement front bumpers, grilles, door shells, mirror brackets, and cabin panels.', description: 'OEM-contour sheet metal and reinforced composite body parts designed for bolt-on replacement.', images: [{ url: '/images/vehicles/eicher-hero.jpg', alt: 'Commercial Cabin Panel & Bumper Set' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'cabin', isFeatured: false, isBestSeller: false, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-009', name: 'Fuel, Oil & Air Filter Service Kit', slug: 'fuel-oil-air-filter-service-kit-flt-srv-009', partNumber: 'FLT-SRV-009', oemReference: 'OEM-REF-FLT09', category: CAT_MAP.get('filters')!, brand: 'OEM Spec', shortDescription: 'Periodic maintenance filter set including primary air, spin-on oil, and water separator.', description: 'High-dirt-holding filtration media engineered for dusty construction and highway fleet conditions.', images: [{ url: '/images/parts/engine-parts.jpg', alt: 'Fuel, Oil & Air Filter Service Kit' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'filters', isFeatured: true, isBestSeller: true, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
  { _id: 'bp-010', name: 'Alternator, Starter & LED Headlamp Kit', slug: 'alternator-starter-led-headlamp-kit-elc-lmp-010', partNumber: 'ELC-LMP-010', oemReference: 'OEM-REF-ELC10', category: CAT_MAP.get('electrical')!, brand: 'OEM Spec', shortDescription: 'Heavy-duty 12V/24V alternators, starter motors, sealed headlamps, and wiring relays.', description: 'Vibration-resistant electrical components supporting reliable cold starts and high-output charging.', images: [{ url: '/images/vehicles/lorry-hero.jpg', alt: 'Alternator, Starter & LED Headlamp Kit' }], specifications: [], retailPrice: null, wholesalePrice: null, priceOnRequest: true, currency: 'INR', pricingTiers: [], minOrderQty: 1, stockQty: 0, lowStockThreshold: 5, stockStatus: 'on_request', hotspotKey: 'electrical', isFeatured: false, isBestSeller: false, viewCount: 0, soldCount: 0, averageRating: 0, reviewCount: 0, isActive: true, compatibility: ALL_COMPAT },
];

export const STATIC_ABOUT: AboutPayload = {
  profile: {
    heroEyebrow: 'ABOUT OUR BUSINESS',
    heroHeadline: 'Driven by Trust. Powered by Quality.',
    heroSubtitle:
      'Royal Manoj Agencies supplies wholesale and retail commercial vehicle spare parts for Mahindra Bolero, Eicher trucks, and heavy lorries.',
    heroImageUrl: '',
    heroImageAlt: 'Royal Manoj Agencies',
    showWholesaleBadge: true,
    showRetailBadge: true,
    metaTitle: 'About Us | Royal Manoj Agencies',
    metaDescription: 'Learn about Royal Manoj Agencies, our team, and our commercial vehicle spare-parts capabilities.',
    ogImageUrl: '',
    businessName: 'Royal Manoj Agencies',
    establishedYear: null,
    introduction: '',
    history: '',
    vision: '',
    mission: '',
    coreValues: [],
    experienceSummary: '',
    mainActivities: [],
    customerSegments: [],
    locationSummary: '',
    galleryCategories: [],
    highlights: [
      { label: 'Vehicle Categories', value: 'Bolero · Eicher · Lorries', numericValue: null, isVisible: true },
      { label: 'Supply Coverage', value: 'Wholesale & Retail', numericValue: null, isVisible: true },
    ],
    whyChooseUs: [
      { icon: 'Package', title: 'Wide Range of Spare Parts', description: 'Coverage spanning engine, drivetrain, brake, suspension, steering, electrical, filtration, and body assemblies.', isVisible: true },
      { icon: 'Building2', title: 'Wholesale & Bulk Supply', description: 'Structured trade accounts and multi-product quotation workflows built for workshops and fleets.', isVisible: true },
      { icon: 'Truck', title: 'Commercial Vehicle Specialization', description: 'Focused expertise across Mahindra Bolero/Pickup, Eicher commercial trucks, and heavy lorries.', isVisible: true },
      { icon: 'SearchCheck', title: 'Product Identification Assistance', description: 'Support verifying OEM numbers, chassis variants, and part samples before ordering.', isVisible: true },
      { icon: 'Headphones', title: 'Customer-Focused Support', description: 'Direct shop-desk assistance via phone, WhatsApp, and our PANDU spare-parts assistant.', isVisible: true },
      { icon: 'ShieldCheck', title: 'Professional Business Operations', description: 'Transparent quotations, clear pricing configuration, and organized order tracking.', isVisible: true },
    ],
    sections: {
      showOverview: false,
      showCapabilities: true,
      showTeam: true,
      showGallery: true,
      showHighlights: false,
      showWhyChooseUs: true,
      showTimeline: false,
      showContact: true,
    },
    isPublished: true,
  },
  team: [
    {
      _id: 'team-manoj',
      fullName: 'Badiga Manoj Kumar',
      designation: 'Proprietor · Stock & Sales',
      department: 'Sales, Stock & Operations',
      bio: 'Leads stock dealing, sales, and core daily operations.',
      responsibilities: ['Stock dealing & sourcing', 'Wholesale & retail selling', 'Core shop operations & customer service'],
      experience: '',
      imageUrl: '/images/team-manoj.jpg',
      imageAlt: 'Badiga Manoj Kumar — Proprietor, Stock & Sales',
      sortOrder: 1,
      isVisible: true,
    },
    {
      _id: 'team-eshwaraiah',
      fullName: 'Badiga Eshwaraiah',
      designation: 'Co-Lead · Stock & Sales',
      department: 'Sales, Stock & Operations',
      bio: 'Handles stock dealing, counter sales, and core shop work.',
      responsibilities: ['Stock dealing & inventory handling', 'Wholesale & retail selling', 'Core shop operations & order fulfillment'],
      experience: '',
      imageUrl: '/images/team-eshwaraiah.jpg',
      imageAlt: 'Badiga Eshwaraiah — Co-Lead, Stock & Sales',
      sortOrder: 2,
      isVisible: true,
    },
    {
      _id: 'team-krishnaveni',
      fullName: 'Badiga Krishnaveni',
      designation: 'Financial Management',
      department: 'Finance & Accounts',
      bio: 'Manages accounts, billing, and business finances.',
      responsibilities: ['Financial management & budgeting', 'Accounts & billing oversight', 'Payment & supplier record keeping'],
      experience: '',
      imageUrl: '/images/team-krishnaveni.jpg',
      imageAlt: 'Badiga Krishnaveni — Financial Management',
      sortOrder: 3,
      isVisible: true,
    },
    {
      _id: 'team-jagan',
      fullName: 'Badiga Jagan',
      designation: 'Marketing & Technical Support',
      department: 'Marketing & Technology',
      bio: 'Handles marketing outreach and technical website support.',
      responsibilities: ['Marketing & customer outreach', 'Digital presence & online catalog support', 'Technical support & website operations'],
      experience: '',
      imageUrl: '/images/team-jagan.jpg',
      imageAlt: 'Badiga Jagan — Marketing & Technical Support',
      sortOrder: 4,
      isVisible: true,
    },
  ],
  gallery: [],
  capabilities: [
    { _id: 'cap-1', title: 'Wholesale Automobile Spare Parts', description: 'Tiered trade supply and bulk quotation support for retailers, garages, and fleet buyers.', icon: 'Building2', imageUrl: '', catalogLink: '/wholesale', sortOrder: 1, isVisible: true },
    { _id: 'cap-2', title: 'Retail Automobile Spare Parts', description: 'Counter support for vehicle owners and independent mechanics seeking dependable replacements.', icon: 'Store', imageUrl: '', catalogLink: '/catalog', sortOrder: 2, isVisible: true },
    { _id: 'cap-3', title: 'Bolero Spare Parts', description: 'Dedicated spares coverage for Mahindra Bolero, Pik-Up, MaxiTruck, and Camper goods vehicles.', icon: 'Truck', imageUrl: '', catalogLink: '/catalog?vehicle=bolero', sortOrder: 3, isVisible: true },
    { _id: 'cap-4', title: 'Eicher Spare Parts', description: 'Commercial drivetrain, air-brake, filter, and cabin parts across Eicher freight platforms.', icon: 'Truck', imageUrl: '', catalogLink: '/catalog?vehicle=eicher', sortOrder: 4, isVisible: true },
    { _id: 'cap-5', title: 'Heavy Truck & Lorry Parts', description: 'Heavy-tonnage multi-axle haulage assemblies engineered for sustained commercial workloads.', icon: 'Container', imageUrl: '', catalogLink: '/catalog?vehicle=heavy-lorry', sortOrder: 5, isVisible: true },
    { _id: 'cap-6', title: 'Engine Components', description: 'Overhaul kits, pistons, gaskets, liners, timing hardware, and top-end assembly spares.', icon: 'Cpu', imageUrl: '', catalogLink: '/catalog?category=engine-parts', sortOrder: 6, isVisible: true },
    { _id: 'cap-7', title: 'Transmission & Clutch Components', description: 'Clutch discs, pressure plates, release bearings, synchromesh parts, and propeller shafts.', icon: 'Cog', imageUrl: '', catalogLink: '/catalog?category=clutch-gearbox', sortOrder: 7, isVisible: true },
    { _id: 'cap-8', title: 'Brake Systems', description: 'Brake drums, linings, shoe kits, master cylinders, and commercial air-brake components.', icon: 'Disc', imageUrl: '', catalogLink: '/catalog?category=brake-systems', sortOrder: 8, isVisible: true },
    { _id: 'cap-9', title: 'Suspension Components', description: 'Multi-leaf spring packs, centre bolts, shackles, bushings, and heavy-duty shock absorbers.', icon: 'Layers', imageUrl: '', catalogLink: '/catalog?category=suspension', sortOrder: 9, isVisible: true },
    { _id: 'cap-10', title: 'Electrical Components', description: '12V and 24V alternators, starter motors, headlamps, relays, and wiring components.', icon: 'Zap', imageUrl: '', catalogLink: '/catalog?category=electrical', sortOrder: 10, isVisible: true },
    { _id: 'cap-11', title: 'Commercial Vehicle Components', description: 'Steering linkages, cooling systems, filters, wheel hubs, and cabin body hardware.', icon: 'Wrench', imageUrl: '', catalogLink: '/catalog?vehicle=commercial', sortOrder: 11, isVisible: true },
    { _id: 'cap-12', title: 'Bulk Procurement & Supply', description: 'Multi-item RFQ quoting and organized dispatch support for commercial maintenance teams.', icon: 'PackageCheck', imageUrl: '', catalogLink: '/wholesale', sortOrder: 12, isVisible: true },
  ],
  milestones: [],
  contact: null,
};

/** Filters verified static catalog items when running on static hosting without a backend API. */
export function filterStaticProducts(params: {
  q?: string;
  category?: string;
  vehicle?: string;
  brand?: string;
  featured?: boolean;
  bestSeller?: boolean;
  sort?: string;
}): Product[] {
  let list = [...STATIC_PRODUCTS];
  if (params.featured) list = list.filter((p) => p.isFeatured);
  if (params.bestSeller) list = list.filter((p) => p.isBestSeller);
  if (params.category) {
    list = list.filter((p) => p.category.slug === params.category);
  }
  if (params.vehicle) {
    const v = params.vehicle.toLowerCase();
    list = list.filter((p) =>
      p.compatibility?.some(
        (c) => c.vehicleModel.category === v || c.vehicleModel.slug === v
      )
    );
  }
  if (params.brand) {
    list = list.filter((p) => p.brand.toLowerCase() === params.brand!.toLowerCase());
  }
  if (params.q && params.q.trim()) {
    const needle = params.q.trim().toLowerCase();
    list = list.filter((p) =>
      [p.name, p.partNumber, p.oemReference || '', p.brand, p.category.name, p.shortDescription || '']
        .join(' ')
        .toLowerCase()
        .includes(needle)
    );
  }
  if (params.sort === 'name_asc') list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}
