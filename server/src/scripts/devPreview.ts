import dotenv from 'dotenv';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB } from '../config/db.js';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { VehicleModel } from '../models/VehicleModel.js';
import { Product } from '../models/Product.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';
import { SiteSettings } from '../models/SiteSettings.js';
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
  { name: 'Mahindra Bolero Pickup / Goods Vehicle', slug: 'mahindra-bolero-pickup', brand: 'Mahindra', category: 'bolero' as const, heroKey: 'bolero' as const, showcaseOrder: 1, isFeatured: true, variants: ['Bolero Pik-Up FB', 'Bolero MaxiTruck Plus', 'Bolero Camper', 'Bolero City Pik-Up'], description: 'Light commercial utility pickup chassis engineered for rugged regional cargo routes.' },
  { name: 'Eicher Commercial Truck', slug: 'eicher-commercial-truck', brand: 'Eicher', category: 'eicher' as const, heroKey: 'eicher' as const, showcaseOrder: 2, isFeatured: true, variants: ['Eicher Pro 2049', 'Eicher Pro 2059XP', 'Eicher Pro 3015', 'Eicher 10.59 / 11.10'], description: 'Medium-duty commercial freight platform built for long-hour logistics and city distribution.' },
  { name: 'Heavy Duty Commercial Lorry', slug: 'heavy-duty-lorry', brand: 'Multi-Brand Heavy Duty', category: 'heavy-lorry' as const, heroKey: 'lorry' as const, showcaseOrder: 3, isFeatured: true, variants: ['6-Wheeler Cargo', '10-Wheeler Tipper', '12-Wheeler Haulage', '14-Wheeler Multi-Axle'], description: 'Heavy-tonnage multi-axle haulage architecture designed for extreme load cycles.' },
  { name: 'Other Compatible Commercial Vehicles', slug: 'other-commercial-vehicles', brand: 'Universal Commercial', category: 'commercial' as const, showcaseOrder: 4, isFeatured: false, variants: ['LCV Cargo', 'MDV Freight', 'HCV Multi-Axle'], description: 'Cross-compatible OEM-spec spare assemblies serving mixed commercial workshops.' },
];

const BLUEPRINTS = [
  { name: 'Engine Assembly & Overhaul Kit', partNumber: 'ENG-ASM-001', oemReference: 'OEM-REF-ENG01', categorySlug: 'engine-parts', brand: 'OEM Spec', hotspotKey: 'engine', image: '/images/parts/engine-parts.jpg', isFeatured: true, isBestSeller: true, shortDescription: 'Complete commercial diesel engine overhaul components and top-end assembly reference.', description: 'Precision-machined diesel engine assembly components covering cylinder block hardware, gasket kits, pistons, rings, and valve train spares.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Front Wheel & Hub Assembly', partNumber: 'WHL-FRT-002', oemReference: 'OEM-REF-WHL02', categorySlug: 'wheel-hub', brand: 'OEM Spec', hotspotKey: 'front-wheel', image: '/images/parts/wheel-hub.jpg', isFeatured: true, isBestSeller: true, shortDescription: 'Heavy-duty front wheel hub, bearing housing, stud bolts, and seal assembly.', description: 'High-load front wheel hub assembly engineered to resist axial shock and thermal cycling on loaded commercial trucks and pickups.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Heavy-Duty Brake Drum & Shoe Kit', partNumber: 'BRK-DRM-003', oemReference: 'OEM-REF-BRK03', categorySlug: 'brake-systems', brand: 'OEM Spec', hotspotKey: 'brakes', image: '/images/parts/brake-systems.jpg', isFeatured: true, isBestSeller: true, shortDescription: 'Commercial brake drum, friction lining shoes, and hydraulic/air actuation kit.', description: 'Balanced cast-iron brake drum and high-friction commercial brake shoe kit suited for steep grades and full payload braking performance.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Multi-Leaf Spring Suspension Pack', partNumber: 'SUS-LFS-004', oemReference: 'OEM-REF-SUS04', categorySlug: 'suspension', brand: 'OEM Spec', hotspotKey: 'suspension', image: '/images/parts/suspension.jpg', isFeatured: true, isBestSeller: false, shortDescription: 'Shot-peened parabolic and multi-leaf spring assemblies with centre bolts & shackle pins.', description: 'Heavy-payload leaf spring packs heat-treated for fatigue resistance across uneven rural and highway freight routes.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Clutch Plate & Gearbox Assembly', partNumber: 'GBX-CLT-005', oemReference: 'OEM-REF-GBX05', categorySlug: 'clutch-gearbox', brand: 'OEM Spec', hotspotKey: 'gearbox', image: '/images/parts/clutch-gearbox.jpg', isFeatured: true, isBestSeller: true, shortDescription: 'Commercial clutch disc, diaphragm pressure plate, release bearing, and gearbox internals.', description: 'High-torque clutch and transmission overhaul assembly built for frequent stop-start urban cargo cycles.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Radiator & Cooling Fan Assembly', partNumber: 'CLG-RAD-006', oemReference: 'OEM-REF-CLG06', categorySlug: 'cooling-systems', brand: 'OEM Spec', hotspotKey: 'cooling', image: '/images/vehicles/bolero-hero.jpg', isFeatured: false, isBestSeller: false, shortDescription: 'Aluminum-core commercial radiator, shroud, viscous fan, and thermostat kit.', description: 'High-efficiency tube-and-fin cooling assembly engineered to sustain optimal diesel operating temperature.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Steering Box & Drag Link Assembly', partNumber: 'STR-DRG-007', oemReference: 'OEM-REF-STR07', categorySlug: 'steering', brand: 'OEM Spec', hotspotKey: 'steering', image: '/images/parts/steering.jpg', isFeatured: false, isBestSeller: false, shortDescription: 'Precision tie-rod ends, drag link, king-pin kit, and steering gearbox spares.', description: 'Complete front steering linkage components delivering crisp directional stability under commercial payloads.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Commercial Cabin Panel & Bumper Set', partNumber: 'BDY-CAB-008', oemReference: 'OEM-REF-BDY08', categorySlug: 'body-parts', brand: 'OEM Spec', hotspotKey: 'cabin', image: '/images/vehicles/eicher-hero.jpg', isFeatured: false, isBestSeller: false, shortDescription: 'Replacement front bumpers, grilles, door shells, mirror brackets, and cabin panels.', description: 'OEM-contour sheet metal and reinforced composite body parts designed for bolt-on replacement.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Fuel, Oil & Air Filter Service Kit', partNumber: 'FLT-SRV-009', oemReference: 'OEM-REF-FLT09', categorySlug: 'filters', brand: 'OEM Spec', hotspotKey: 'filters', image: '/images/parts/engine-parts.jpg', isFeatured: true, isBestSeller: true, shortDescription: 'Periodic maintenance filter set including primary air, spin-on oil, and water separator.', description: 'High-dirt-holding filtration media engineered for dusty construction and highway fleet conditions.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
  { name: 'Alternator, Starter & LED Headlamp Kit', partNumber: 'ELC-LMP-010', oemReference: 'OEM-REF-ELC10', categorySlug: 'electrical', brand: 'OEM Spec', hotspotKey: 'electrical', image: '/images/vehicles/lorry-hero.jpg', isFeatured: false, isBestSeller: false, shortDescription: 'Heavy-duty 12V/24V alternators, starter motors, sealed headlamps, and wiring relays.', description: 'Vibration-resistant electrical components supporting reliable cold starts and high-output charging.', vehicles: ['mahindra-bolero-pickup', 'eicher-commercial-truck', 'heavy-duty-lorry'] },
];

async function startDevPreview() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDB(uri);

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
  await User.create({
    name: 'Platform Administrator',
    email: 'admin@autospare.local',
    password: 'ChangeMe123!',
    role: 'admin',
    wholesaleStatus: 'approved',
  });

  const catMap = new Map<string, string>();
  for (const c of CATEGORIES) {
    const doc = await Category.create(c);
    catMap.set(c.slug, String(doc._id));
  }
  const vehMap = new Map<string, string>();
  for (const v of VEHICLES) {
    const doc = await VehicleModel.create(v);
    vehMap.set(v.slug, String(doc._id));
  }
  for (const bp of BLUEPRINTS) {
    const slug = `${bp.name}-${bp.partNumber}`.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');
    const product = await Product.create({
      name: bp.name,
      slug,
      partNumber: bp.partNumber,
      oemReference: bp.oemReference,
      category: catMap.get(bp.categorySlug),
      brand: bp.brand,
      shortDescription: bp.shortDescription,
      description: bp.description,
      images: bp.image ? [{ url: bp.image, alt: bp.name }] : [],
      retailPrice: null,
      wholesalePrice: null,
      priceOnRequest: true,
      stockQty: 0,
      stockStatus: 'on_request',
      hotspotKey: bp.hotspotKey,
      isFeatured: bp.isFeatured,
      isBestSeller: bp.isBestSeller,
      isActive: true,
    });
    for (const vs of bp.vehicles) {
      await VehicleCompatibility.create({ product: product._id, vehicleModel: vehMap.get(vs), variants: [] });
    }
  }

  const app = createApp();
  await ensureStarterKnowledgeBase();
  await ensureAboutDefaults();
  app.listen(env.port, () => {
    logger.info(`DEV PREVIEW API (in-memory MongoDB) ready on http://localhost:${env.port}`);
  });
}

startDevPreview().catch((err) => {
  logger.error('Dev preview failed', { error: err.message });
  process.exit(1);
});
