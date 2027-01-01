export type VehicleHeroKey = 'bolero' | 'eicher' | 'lorry';

function withBase(p: string) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  return `${base}${p.startsWith('/') ? p : `/${p}`}`;
}

export interface HotspotDefinition {
  key: string;
  label: string;
  categorySlug: string;
  position: [number, number, number];
  /** Percent coordinates overlaid on the photorealistic 3D studio render */
  xPct: number;
  yPct: number;
  shortHint: string;
}

export interface ShowcaseVehicleMeta {
  key: VehicleHeroKey;
  indexLabel: string;
  name: string;
  category: string;
  vehicleSlug: string;
  image: string;
  explodedVideoUrl: string;
  /** Exact timestamp (seconds) where the vehicle reaches peak disassembly and holds on hover */
  explodeHoldTime: number;
  description: string;
  specs: { label: string; value: string }[];
  accentColor: string;
  hotspots: HotspotDefinition[];
}

export const SHOWCASE_VEHICLES: ShowcaseVehicleMeta[] = [
  {
    key: 'bolero',
    indexLabel: '01',
    name: 'Mahindra Bolero Goods Vehicle',
    category: 'Light Commercial Pickup & Cargo',
    vehicleSlug: 'mahindra-bolero-pickup',
    image: withBase('/images/vehicles/bolero-hero.jpg'),
    explodedVideoUrl: withBase('/videos/bolero-exploded.mp4'),
    explodeHoldTime: 4.0,
    description:
      'Trusted parts for Bolero Pickup & goods vehicles — engine, suspension, hubs, brakes, and body spares ready for workshops and fleet owners.',
    specs: [
      { label: 'Vehicle Class', value: 'LCV Pickup' },
      { label: 'Part Coverage', value: 'Engine · Chassis · Body' },
      { label: 'Buyers', value: 'Retail · Workshop · Fleet' },
    ],
    accentColor: '#F49B5A',
    hotspots: [
      { key: 'engine', label: 'Engine Assembly', categorySlug: 'engine-parts', position: [1.55, 1.38, 0.52], xPct: 68, yPct: 48, shortHint: 'Powertrain & overhaul kits' },
      { key: 'front-wheel', label: 'Front Wheel Assembly', categorySlug: 'wheel-hub', position: [1.45, 0.48, 1.06], xPct: 55, yPct: 73, shortHint: 'Hub, bearings & rim hardware' },
      { key: 'brakes', label: 'Brake System', categorySlug: 'brake-systems', position: [1.45, 0.48, -1.06], xPct: 79, yPct: 72, shortHint: 'Drums, shoes & cylinders' },
      { key: 'suspension', label: 'Leaf Spring Suspension', categorySlug: 'suspension', position: [-1.18, 0.56, 1.05], xPct: 24, yPct: 68, shortHint: 'Multi-leaf packs & shackles' },
      { key: 'cooling', label: 'Radiator & Cooling', categorySlug: 'cooling-systems', position: [2.26, 1.05, 0.0], xPct: 76, yPct: 54, shortHint: 'Radiators, fans & hoses' },
      { key: 'cabin', label: 'Cabin & Body Panels', categorySlug: 'body-parts', position: [0.35, 1.72, 0.92], xPct: 44, yPct: 39, shortHint: 'Bumpers, doors & mirrors' },
      { key: 'electrical', label: 'Headlamps & Electrical', categorySlug: 'electrical', position: [2.28, 1.04, 0.72], xPct: 65, yPct: 54, shortHint: '12V lamps, starters & relays' },
    ],
  },
  {
    key: 'eicher',
    indexLabel: '02',
    name: 'Eicher Commercial Truck',
    category: 'Medium-Duty Distribution Freight',
    vehicleSlug: 'eicher-commercial-truck',
    image: withBase('/images/vehicles/eicher-hero.jpg'),
    explodedVideoUrl: withBase('/videos/eicher-exploded.mp4'),
    explodeHoldTime: 4.0,
    description:
      'Reliable drivetrain, air brake, clutch, filter, and cabin spares for Eicher delivery trucks — supplied at fair retail and trade rates.',
    specs: [
      { label: 'Vehicle Class', value: 'MDV Cargo Truck' },
      { label: 'Part Coverage', value: 'Driveline · Air Brakes · Filters' },
      { label: 'Buyers', value: 'Wholesale · Dealers · Fleets' },
    ],
    accentColor: '#F49B5A',
    hotspots: [
      { key: 'engine', label: 'Engine Assembly', categorySlug: 'engine-parts', position: [1.95, 1.38, 1.04], xPct: 70, yPct: 61, shortHint: 'Cab-over diesel engine spares' },
      { key: 'front-wheel', label: 'Front Wheel Assembly', categorySlug: 'wheel-hub', position: [1.92, 0.52, 1.12], xPct: 53, yPct: 74, shortHint: 'Heavy front hub & seals' },
      { key: 'gearbox', label: 'Clutch & Gearbox', categorySlug: 'clutch-gearbox', position: [0.68, 0.78, 1.04], xPct: 44, yPct: 69, shortHint: 'Clutch plates & synchromesh' },
      { key: 'filters', label: 'Air & Fuel Filters', categorySlug: 'filters', position: [-0.25, 0.92, 1.08], xPct: 37, yPct: 66, shortHint: 'Service filter elements' },
      { key: 'steering', label: 'Steering Assembly', categorySlug: 'steering', position: [1.92, 0.58, -1.12], xPct: 75, yPct: 72, shortHint: 'Drag links & king pin kits' },
      { key: 'cabin', label: 'Cab Body & Grille', categorySlug: 'body-parts', position: [2.82, 1.42, 0.0], xPct: 65, yPct: 42, shortHint: 'Panels, mirrors & bumpers' },
      { key: 'suspension', label: 'Suspension & Axles', categorySlug: 'suspension', position: [-1.48, 0.62, 1.15], xPct: 28, yPct: 70, shortHint: 'Parabolic springs & U-bolts' },
    ],
  },
  {
    key: 'lorry',
    indexLabel: '03',
    name: 'Heavy Duty Commercial Lorry',
    category: 'Multi-Axle Interstate Haulage',
    vehicleSlug: 'heavy-duty-lorry',
    image: withBase('/images/vehicles/lorry-hero.jpg'),
    explodedVideoUrl: withBase('/videos/lorry-exploded.mp4'),
    explodeHoldTime: 4.0,
    description:
      'Heavy-duty multi-axle suspension, brake drum, transmission, and 24V electrical spares built to keep interstate lorries moving.',
    specs: [
      { label: 'Vehicle Class', value: 'HCV Multi-Axle' },
      { label: 'Part Coverage', value: 'Bogie · Brakes · Transmission' },
      { label: 'Buyers', value: 'Bulk Wholesale · Workshops' },
    ],
    accentColor: '#D4783A',
    hotspots: [
      { key: 'engine', label: 'Heavy Engine Assembly', categorySlug: 'engine-parts', position: [2.3, 1.48, 1.16], xPct: 77, yPct: 56, shortHint: 'High-displacement engine kits' },
      { key: 'cooling', label: 'Intercooler & Radiator', categorySlug: 'cooling-systems', position: [3.32, 1.38, 0.0], xPct: 81, yPct: 63, shortHint: 'Heavy core cooling systems' },
      { key: 'front-wheel', label: 'Front Steer Wheel', categorySlug: 'wheel-hub', position: [2.35, 0.56, 1.24], xPct: 61, yPct: 76, shortHint: '10-stud commercial hubs' },
      { key: 'brakes', label: 'Air Brake Drum Kit', categorySlug: 'brake-systems', position: [-1.25, 0.58, 1.26], xPct: 29, yPct: 73, shortHint: 'Multi-axle air brake sets' },
      { key: 'suspension', label: 'Tandem Leaf Suspension', categorySlug: 'suspension', position: [-2.5, 0.62, 1.24], xPct: 20, yPct: 71, shortHint: 'Heavy bogie spring packs' },
      { key: 'gearbox', label: 'Transmission & Clutch', categorySlug: 'clutch-gearbox', position: [0.42, 0.88, 1.2], xPct: 43, yPct: 69, shortHint: 'Heavy torque clutch kits' },
      { key: 'electrical', label: '24V Electrical & Lamps', categorySlug: 'electrical', position: [3.12, 3.06, 0.0], xPct: 75, yPct: 33, shortHint: '24V alternators & markers' },
    ],
  },
];
