import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { VehicleModel } from '../models/VehicleModel.js';
import { Product } from '../models/Product.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { logger } from '../config/logger.js';
import { ensureStarterKnowledgeBase } from '../pandu/pandu.retrieval.js';
import { ensureAboutDefaults } from '../services/aboutSeedService.js';

dotenv.config();

const CATEGORIES = [
  { name: 'Engine Parts', slug: 'engine-parts', icon: 'Cpu', description: 'Engine assemblies, pistons, cylinder liners, gasket kits, timing gears, and valve trains.', sortOrder: 1 },
  { name: 'Clutch & Gearbox', slug: 'clutch-gearbox', icon: 'Cog', description: 'Clutch plates, pressure plates, release bearings, synchromesh rings, and gearbox shafts.', sortOrder: 2 },
  { name: 'Brake Systems', slug: 'brake-systems', icon: 'Disc', description: 'Brake drums, discs, linings, wheel cylinders, master cylinders, and air brake valves.', sortOrder: 3 },
  { name: 'Suspension Components', slug: 'suspension', icon: 'Layers', description: 'Leaf springs, shock absorbers, center bolts, shackle pins, bushings, and U-bolts.', sortOrder: 4 },
  { name: 'Steering Components', slug: 'steering', icon: 'Compass', description: 'Tie rod ends, drag links, king pin kits, steering boxes, and power steering pumps.', sortOrder: 5 },
  { name: 'Electrical Components', slug: 'electrical', icon: 'Zap', description: 'Alternators, starter motors, headlamps, wiring harnesses, sensors, and relays.', sortOrder: 6 },
  { name: 'Filters', slug: 'filters', icon: 'Filter', description: 'Oil filters, fuel filters, air cleaner elements, hydraulic filters, and water separators.', sortOrder: 7 },
  { name: 'Body Parts', slug: 'body-parts', icon: 'Shield', description: 'Cabin panels, bumpers, doors, mirrors, grilles, mudguards, and load-body hardware.', sortOrder: 8 },
  { name: 'Cooling Systems', slug: 'cooling-systems', icon: 'Thermometer', description: 'Radiators, water pumps, thermostats, intercoolers, cooling fans, and silicone hoses.', sortOrder: 9 },
  { name: 'Transmission Components', slug: 'transmission', icon: 'GitBranch', description: 'Propeller shafts, UJ crosses, differential crown-wheel sets, axle shafts, and bearings.', sortOrder: 10 },
  { name: 'Wheel & Hub Assemblies', slug: 'wheel-hub', icon: 'CircleDot', description: 'Front & rear wheel hubs, wheel rims, lug bolts, oil seals, and taper roller bearings.', sortOrder: 11 },
  { name: 'Accessories & Consumables', slug: 'accessories', icon: 'Wrench', description: 'Fasteners, mounting kits, safety reflectors, wiper assemblies, and service hardware.', sortOrder: 12 },
];

const VEHICLES = [
  {
    name: 'Mahindra Bolero Pickup / Goods Vehicle',
    slug: 'mahindra-bolero-pickup',
    brand: 'Mahindra',
    category: 'bolero' as const,
    heroKey: 'bolero' as const,
    showcaseOrder: 1,
    isFeatured: true,
    variants: ['Bolero Pik-Up FB', 'Bolero MaxiTruck Plus', 'Bolero Camper', 'Bolero City Pik-Up'],
    description: 'Light commercial utility pickup chassis engineered for rugged regional cargo routes and high payload durability.',
  },
  {
    name: 'Eicher Commercial Truck',
    slug: 'eicher-commercial-truck',
    brand: 'Eicher',
    category: 'eicher' as const,
    heroKey: 'eicher' as const,
    showcaseOrder: 2,
    isFeatured: true,
    variants: ['Eicher Pro 2049', 'Eicher Pro 2059XP', 'Eicher Pro 3015', 'Eicher 10.59 / 11.10'],
    description: 'Medium-duty commercial freight platform built for long-hour logistics, city distribution, and fleet uptime.',
  },
  {
    name: 'Heavy Duty Commercial Lorry',
    slug: 'heavy-duty-lorry',
    brand: 'Multi-Brand Heavy Duty',
    category: 'heavy-lorry' as const,
    heroKey: 'lorry' as const,
    showcaseOrder: 3,
    isFeatured: true,
    variants: ['6-Wheeler Cargo', '10-Wheeler Tipper', '12-Wheeler Haulage', '14-Wheeler Multi-Axle'],
    description: 'Heavy-tonnage multi-axle haulage architecture designed for extreme load cycles and interstate freight corridors.',
  },
  {
    name: 'Other Compatible Commercial Vehicles',
    slug: 'other-commercial-vehicles',
    brand: 'Universal Commercial',
    category: 'commercial' as const,
    showcaseOrder: 4,
    isFeatured: false,
    variants: ['LCV Cargo', 'MDV Freight', 'HCV Multi-Axle'],
    description: 'Cross-compatible OEM-spec spare assemblies serving mixed commercial workshops and fleet operators.',
  },
];

// Initial catalog entries intentionally leave prices & stock unconfigured (priceOnRequest: true, stockStatus: 'on_request')
// so no fabricated prices or availability are ever published. Administrators configure real pricing & stock in /admin.
const CATALOG_BLUEPRINTS = [
  {
    name: 'Engine Assembly & Overhaul Kit',
    partNumber: 'ENG-ASM-001',
    oemReference: 'OEM-REF-ENG01',
    categorySlug: 'engine-parts',
    brand: 'OEM Spec',
    hotspotKey: 'engine',
    isFeatured: true,
    isBestSeller: true,
    shortDescription: 'Complete commercial diesel engine overhaul components and top-end assembly reference.',
    description: 'Precision-machined diesel engine assembly components covering cylinder block hardware, gasket kits, pistons, rings, and valve train spares. Verify exact engine code with our team before ordering.',
    specifications: [
      { label: 'Component Group', value: 'Powertrain / Engine Block' },
      { label: 'Pricing Status', value: 'Configure in Admin Dashboard' },
      { label: 'Fitment Verification', value: 'VIN / Engine No. recommended' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Front Wheel & Hub Assembly',
    partNumber: 'WHL-FRT-002',
    oemReference: 'OEM-REF-WHL02',
    categorySlug: 'wheel-hub',
    brand: 'OEM Spec',
    hotspotKey: 'front-wheel',
    isFeatured: true,
    isBestSeller: true,
    shortDescription: 'Heavy-duty front wheel hub, bearing housing, stud bolts, and seal assembly.',
    description: 'High-load front wheel hub assembly engineered to resist axial shock and thermal cycling on loaded commercial trucks and pickups. Request quote with exact bolt-circle specification.',
    specifications: [
      { label: 'Position', value: 'Front Axle (LH / RH)' },
      { label: 'Includes', value: 'Hub shell, studs, taper bearings option' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Heavy-Duty Brake Drum & Shoe Kit',
    partNumber: 'BRK-DRM-003',
    oemReference: 'OEM-REF-BRK03',
    categorySlug: 'brake-systems',
    brand: 'OEM Spec',
    hotspotKey: 'brakes',
    isFeatured: true,
    isBestSeller: true,
    shortDescription: 'Commercial brake drum, friction lining shoes, and hydraulic/air actuation kit.',
    description: 'Balanced cast-iron brake drum and high-friction commercial brake shoe kit suited for steep grades and full payload braking performance.',
    specifications: [
      { label: 'System Type', value: 'Hydraulic / Air Brake Variants' },
      { label: 'Material', value: 'High-carbon alloy cast iron' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Multi-Leaf Spring Suspension Pack',
    partNumber: 'SUS-LFS-004',
    oemReference: 'OEM-REF-SUS04',
    categorySlug: 'suspension',
    brand: 'OEM Spec',
    hotspotKey: 'suspension',
    isFeatured: true,
    isBestSeller: false,
    shortDescription: 'Shot-peened parabolic and multi-leaf spring assemblies with centre bolts & shackle pins.',
    description: 'Heavy-payload leaf spring packs heat-treated for fatigue resistance across uneven rural and highway freight routes.',
    specifications: [
      { label: 'Position', value: 'Front & Rear Axle Options' },
      { label: 'Steel Grade', value: 'SUP9 / Spring Alloy Steel' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Clutch Plate & Gearbox Assembly',
    partNumber: 'GBX-CLT-005',
    oemReference: 'OEM-REF-GBX05',
    categorySlug: 'clutch-gearbox',
    brand: 'OEM Spec',
    hotspotKey: 'gearbox',
    isFeatured: true,
    isBestSeller: true,
    shortDescription: 'Commercial clutch disc, diaphragm pressure plate, release bearing, and gearbox internals.',
    description: 'High-torque clutch and transmission overhaul assembly built for frequent stop-start urban cargo cycles and steep incline starts.',
    specifications: [
      { label: 'Assembly', value: 'Clutch & 5/6-Speed Gearbox' },
      { label: 'Facing', value: 'Heavy-duty organic / ceramic options' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Radiator & Cooling Fan Assembly',
    partNumber: 'CLG-RAD-006',
    oemReference: 'OEM-REF-CLG06',
    categorySlug: 'cooling-systems',
    brand: 'OEM Spec',
    hotspotKey: 'cooling',
    isFeatured: false,
    isBestSeller: false,
    shortDescription: 'Aluminum-core commercial radiator, shroud, viscous fan, and thermostat kit.',
    description: 'High-efficiency tube-and-fin cooling assembly engineered to sustain optimal diesel operating temperature under peak ambient heat.',
    specifications: [
      { label: 'Core Construction', value: 'Brazed Aluminum / Copper-Brass' },
      { label: 'Pressure Tested', value: 'Yes — factory leak checked' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Steering Box & Drag Link Assembly',
    partNumber: 'STR-DRG-007',
    oemReference: 'OEM-REF-STR07',
    categorySlug: 'steering',
    brand: 'OEM Spec',
    hotspotKey: 'steering',
    isFeatured: false,
    isBestSeller: false,
    shortDescription: 'Precision tie-rod ends, drag link, king-pin kit, and steering gearbox spares.',
    description: 'Complete front steering linkage components delivering crisp directional stability and reduced tyre scrub under commercial payloads.',
    specifications: [
      { label: 'Fitment', value: 'Manual & Power Steering Options' },
      { label: 'Finish', value: 'Anti-corrosion zinc/phosphate coat' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Commercial Cabin Panel & Bumper Set',
    partNumber: 'BDY-CAB-008',
    oemReference: 'OEM-REF-BDY08',
    categorySlug: 'body-parts',
    brand: 'OEM Spec',
    hotspotKey: 'cabin',
    isFeatured: false,
    isBestSeller: false,
    shortDescription: 'Replacement front bumpers, grilles, door shells, mirror brackets, and cabin panels.',
    description: 'OEM-contour sheet metal and reinforced composite body parts designed for straightforward bolt-on workshop replacement.',
    specifications: [
      { label: 'Finish', value: 'ED Primer Coated (paint-ready)' },
      { label: 'Application', value: 'Accident repair & fleet restoration' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Fuel, Oil & Air Filter Service Kit',
    partNumber: 'FLT-SRV-009',
    oemReference: 'OEM-REF-FLT09',
    categorySlug: 'filters',
    brand: 'OEM Spec',
    hotspotKey: 'filters',
    isFeatured: true,
    isBestSeller: true,
    shortDescription: 'Periodic maintenance filter set including primary air, spin-on oil, and water separator.',
    description: 'High-dirt-holding filtration media engineered for dusty construction and highway fleet conditions to protect injectors and turbochargers.',
    specifications: [
      { label: 'Pack Contents', value: 'Oil + Fuel + Air Filter Elements' },
      { label: 'Service Interval', value: 'As per vehicle OEM schedule' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Alternator, Starter & LED Headlamp Kit',
    partNumber: 'ELC-LMP-010',
    oemReference: 'OEM-REF-ELC10',
    categorySlug: 'electrical',
    brand: 'OEM Spec',
    hotspotKey: 'electrical',
    isFeatured: false,
    isBestSeller: false,
    shortDescription: 'Heavy-duty 12V/24V alternators, starter motors, sealed headlamps, and wiring relays.',
    description: 'Vibration-resistant electrical components supporting reliable cold starts, high-output charging, and long-range highway visibility.',
    specifications: [
      { label: 'Voltage Options', value: '12V (LCV) / 24V (HCV)' },
      { label: 'Protection', value: 'Dust & moisture sealed connectors' },
    ],
    vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'],
  },
  {
    name: 'Propeller Shaft & UJ Cross Kit',
    partNumber: 'TRN-SHF-011',
    oemReference: 'OEM-REF-TRN11',
    categorySlug: 'transmission',
    brand: 'OEM Spec',
    hotspotKey: '',
    isFeatured: false,
    isBestSeller: false,
    shortDescription: 'Balanced driveline propeller shaft, universal joint crosses, and centre bearing assembly.',
    description: 'Dynamically balanced heavy-duty driveline components reducing driveline vibration and bearing wear across multi-axle haulage runs.',
    specifications: [
      { label: 'Assembly', value: 'UJ Cross + Slip Yoke + Centre Bearing' },
      { label: 'Balance', value: 'Dynamically balanced' },
    ],
    vehicles: ['eicher-commercial-truck', 'heavy-duty-lorry'],
  },
];

async function runSeed() {
  await connectDB();

  // 1. Ensure singleton SiteSettings exists (unconfigured until admin sets real contact info)
  const existingSettings = await SiteSettings.findOne({ key: 'primary' });
  if (!existingSettings) {
    await SiteSettings.create({
      key: 'primary',
      businessName: 'Royal Manoj Agencies',
      ownerName: 'B. Manoj Kumar',
      tagline: 'Mahindra Bolero, Eicher & Heavy Commercial Vehicle Spare Parts',
      phone: '+91 9392887883',
      secondaryPhone: '+91 9160597697',
      whatsappNumber: '919392887883',
      email: 'manojagencies.9392@gmail.com',
      locationLabel: 'Royal Manoj Agencies',
      latitude: 14.6875583,
      longitude: 77.5839824,
      googleMapsUrl: 'https://maps.app.goo.gl/VkHfWBMWoMkRbAf89',
      country: 'India',
      socialLinks: {
        instagram: 'https://www.instagram.com/mr_explosive_mk/',
      },
      isConfigured: true,
    });
    logger.info('Created SiteSettings record for Royal Manoj Agencies (B. Manoj).');
  }

  // 2. Ensure Admin user exists (configurable via env vars)
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@autospare.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Platform Administrator',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      wholesaleStatus: 'approved',
    });
    logger.info(`Created initial admin user: ${adminEmail} (Change password immediately in production!)`);
  }

  // 3. Seed Categories
  const categoryMap = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: cat },
      { upsert: true, new: true }
    );
    categoryMap.set(cat.slug, String(doc._id));
  }

  // 4. Seed Vehicle Models
  const vehicleMap = new Map<string, string>();
  for (const v of VEHICLES) {
    const doc = await VehicleModel.findOneAndUpdate(
      { slug: v.slug },
      { $setOnInsert: v },
      { upsert: true, new: true }
    );
    vehicleMap.set(v.slug, String(doc._id));
  }

  // 5. Seed Unpriced Catalog Structure (no invented prices or availability)
  const partImages: Record<string, string> = {
    'ENG-ASM-001': '/images/parts/engine-parts.jpg',
    'WHL-FRT-002': '/images/parts/wheel-hub.jpg',
    'BRK-DRM-003': '/images/parts/brake-systems.jpg',
    'SUS-LFS-004': '/images/parts/suspension.jpg',
    'GBX-CLT-005': '/images/parts/clutch-gearbox.jpg',
    'CLG-RAD-006': '/images/vehicles/bolero-hero.jpg',
    'STR-DRG-007': '/images/parts/steering.jpg',
    'BDY-CAB-008': '/images/vehicles/eicher-hero.jpg',
    'FLT-SRV-009': '/images/parts/engine-parts.jpg',
    'ELC-LMP-010': '/images/vehicles/lorry-hero.jpg',
    'TRN-SHF-011': '/images/parts/clutch-gearbox.jpg',
  };

  for (const bp of CATALOG_BLUEPRINTS) {
    const categoryId = categoryMap.get(bp.categorySlug);
    if (!categoryId) continue;

    const slug = `${bp.name}-${bp.partNumber}`
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-');

    const imgUrl = partImages[bp.partNumber];

    const product = await Product.findOneAndUpdate(
      { partNumber: bp.partNumber },
      {
        $setOnInsert: {
          name: bp.name,
          slug,
          partNumber: bp.partNumber,
          oemReference: bp.oemReference,
          category: categoryId,
          brand: bp.brand,
          shortDescription: bp.shortDescription,
          description: bp.description,
          images: imgUrl ? [{ url: imgUrl, alt: bp.name }] : [],
          specifications: bp.specifications,
          retailPrice: null,
          wholesalePrice: null,
          priceOnRequest: true,
          pricingTiers: [
            { minQty: 1, maxQty: 5, unitPrice: null, label: 'Retail (Configure Price)', isCustomQuote: true },
            { minQty: 6, maxQty: 20, unitPrice: null, label: 'Wholesale (Configure Price)', isCustomQuote: true },
            { minQty: 21, maxQty: null, unitPrice: null, label: 'Bulk Quotation', isCustomQuote: true },
          ],
          minOrderQty: 1,
          stockQty: 0,
          lowStockThreshold: 5,
          stockStatus: 'on_request',
          hotspotKey: bp.hotspotKey || undefined,
          isFeatured: bp.isFeatured,
          isBestSeller: bp.isBestSeller,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    for (const vSlug of bp.vehicles) {
      const vId = vehicleMap.get(vSlug);
      if (!vId) continue;
      await VehicleCompatibility.findOneAndUpdate(
        { product: product._id, vehicleModel: vId },
        { $setOnInsert: { product: product._id, vehicleModel: vId, variants: [] } },
        { upsert: true }
      );
    }
  }

  await ensureStarterKnowledgeBase();
  await ensureAboutDefaults();
  logger.info('Seed completed successfully (no fabricated prices, stock, or contact details).');
  await disconnectDB();
}

runSeed().catch((err) => {
  logger.error('Seed failed', { error: err.message });
  process.exit(1);
});
