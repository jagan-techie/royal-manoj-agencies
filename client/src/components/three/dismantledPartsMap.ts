import type { VehicleHeroKey } from './vehicleMeta';

export interface DismantledPartZone {
  id: string;
  name: string;
  categorySlug: string;
  hint: string;
  /** Percentage bounds [x1, y1, x2, y2] calibrated directly to the exact 4.0s exploded video frame */
  box: [number, number, number, number];
}

/**
 * Pixel-calibrated part hitboxes matching the exact 4.0s peak dismantled frame
 * of bolero-exploded.mp4, eicher-exploded.mp4, and lorry-exploded.mp4.
 * Overlapping zones resolve by smallest area so specific parts always win over larger panels.
 */
export const DISMANTLED_PART_ZONES: Record<VehicleHeroKey, DismantledPartZone[]> = {
  bolero: [
    { id: 'cargo-bed', name: 'Cargo Bed & Side Railing', categorySlug: 'body-parts', hint: 'Rear load body panel & steel guard rails', box: [1, 30, 24, 54] },
    { id: 'roll-bar', name: 'Rear Roll Bar', categorySlug: 'body-parts', hint: 'Cabin protection frame bar', box: [23, 12, 34, 30] },
    { id: 'rear-wheel', name: 'Rear Wheel & Tyre', categorySlug: 'wheel-hub', hint: 'Rear alloy rim, hub & commercial tyre', box: [4, 58, 15, 84] },
    { id: 'leaf-spring', name: 'Leaf Spring Suspension', categorySlug: 'suspension', hint: 'Multi-leaf spring pack & shackles', box: [14, 54, 24, 70] },
    { id: 'cabin-door', name: 'Right Cabin Door', categorySlug: 'body-parts', hint: 'Detached door shell, hinges & window glass', box: [27, 15, 42, 63] },
    { id: 'side-mirror', name: 'Side Wing Mirror', categorySlug: 'body-parts', hint: 'Outer door rear-view mirror housing', box: [33, 25, 38, 37] },
    { id: 'cabin-seat', name: 'Cabin Seat & Interior', categorySlug: 'body-parts', hint: 'Driver & passenger seat upholstery', box: [39, 23, 49, 55] },
    { id: 'cabin-roof', name: 'Cabin Roof Panel', categorySlug: 'body-parts', hint: 'Reinforced steel cabin roof shell', box: [34, 8, 63, 15] },
    { id: 'windshield', name: 'Front Windshield', categorySlug: 'body-parts', hint: 'Laminated front cab glass', box: [47, 12, 62, 34] },
    { id: 'wipers', name: 'Windshield Wipers', categorySlug: 'accessories', hint: 'Wiper arms & rubber blades', box: [56, 30, 68, 36] },
    { id: 'front-wheel', name: 'Front Wheel & Alloy Rim', categorySlug: 'wheel-hub', hint: 'Detached front alloy wheel & tyre', box: [22, 64, 37, 98] },
    { id: 'drive-shaft', name: 'Drive Shaft & UJ Cross', categorySlug: 'transmission', hint: 'Propeller shaft & universal joints', box: [36, 75, 56, 82] },
    { id: 'footstep', name: 'Side Footstep', categorySlug: 'body-parts', hint: 'Lower cabin boarding step plate', box: [39, 62, 49, 68] },
    { id: 'hood', name: 'Raised Bonnet / Hood', categorySlug: 'body-parts', hint: 'Lifted steel engine bonnet panel', box: [52, 12, 89, 36] },
    { id: 'fender', name: 'Front Fender', categorySlug: 'body-parts', hint: 'Front wheel arch side body panel', box: [49, 44, 68, 61] },
    { id: 'engine-bay', name: 'Engine Bay & Components', categorySlug: 'engine-parts', hint: 'Diesel engine internals, belts & manifolds', box: [67, 38, 81, 56] },
    { id: 'headlamp', name: 'Front Headlamp', categorySlug: 'electrical', hint: 'Right clear-lens headlight assembly', box: [65, 46, 74, 57] },
    { id: 'grille', name: 'Front Grille', categorySlug: 'body-parts', hint: 'Slatted front radiator grille', box: [81, 44, 94, 59] },
    { id: 'disc-brake', name: 'Front Disc Brake & Hub', categorySlug: 'brake-systems', hint: 'Brake rotor, caliper, wheel studs & hub', box: [55, 71, 65, 90] },
    { id: 'coil-suspension', name: 'Front Coil Suspension', categorySlug: 'suspension', hint: 'Front coil spring & shock absorber', box: [63, 60, 72, 79] },
    { id: 'bumper', name: 'Front Bumper', categorySlug: 'body-parts', hint: 'Detached heavy-duty front bumper', box: [72, 62, 100, 81] },
    { id: 'tow-hook-l', name: 'Front Tow Shackle', categorySlug: 'accessories', hint: 'Heavy-duty bumper recovery shackle', box: [75, 70, 80, 78] },
    { id: 'tow-hook-r', name: 'Front Tow Shackle', categorySlug: 'accessories', hint: 'Heavy-duty bumper recovery shackle', box: [84, 69, 89, 77] },
    { id: 'front-left-tyre', name: 'Front Left Tyre', categorySlug: 'wheel-hub', hint: 'Opposite front commercial tyre', box: [83, 81, 98, 91] },
  ],
  eicher: [
    { id: 'container-body', name: 'Corrugated Container Body', categorySlug: 'body-parts', hint: 'Reinforced ribbed cargo container wall', box: [1, 14, 18, 62] },
    { id: 'container-roof', name: 'Container Roof Panel', categorySlug: 'body-parts', hint: 'Lifted cargo container top panel & frame', box: [17, 5, 55, 22] },
    { id: 'exhaust-muffler', name: 'Exhaust Muffler & Pipe', categorySlug: 'engine-parts', hint: 'Silencer drum & exhaust routing pipe', box: [13, 70, 26, 78] },
    { id: 'rear-outer-wheel', name: 'Rear Outer Wheel', categorySlug: 'wheel-hub', hint: 'Rear axle outer rim & tyre', box: [6, 66, 13, 84] },
    { id: 'rear-drive-wheels', name: 'Rear Drive Axle Wheels', categorySlug: 'wheel-hub', hint: 'Dual rear drive wheel & hub assembly', box: [19, 66, 27, 86] },
    { id: 'right-door', name: 'Right Cabin Door', categorySlug: 'body-parts', hint: 'Detached driver-side cab door', box: [26, 21, 36, 63] },
    { id: 'side-mirrors', name: 'Right Side Mirrors', categorySlug: 'body-parts', hint: 'Dual convex cab-door mirrors', box: [28, 24, 34, 43] },
    { id: 'air-filter', name: 'Air Filter Housing', categorySlug: 'filters', hint: 'Detached air cleaner intake assembly', box: [38, 19, 47, 31] },
    { id: 'roof-fairing', name: 'Cabin Roof Fairing', categorySlug: 'body-parts', hint: 'Lifted aerodynamic wind deflector', box: [55, 3, 86, 20] },
    { id: 'seats', name: 'Cabin Seats', categorySlug: 'body-parts', hint: 'Driver & co-driver commercial seats', box: [39, 34, 49, 57] },
    { id: 'gearbox', name: 'Clutch & Gearbox', categorySlug: 'clutch-gearbox', hint: 'Manual transmission & bell housing', box: [45, 51, 51, 63] },
    { id: 'engine', name: 'Diesel Engine Assembly', categorySlug: 'engine-parts', hint: 'Inline commercial diesel engine block & turbo', box: [49, 38, 64, 59] },
    { id: 'prop-shaft', name: 'Propeller Shaft', categorySlug: 'transmission', hint: 'Transmission drive shaft & coupling', box: [38, 56, 46, 61] },
    { id: 'front-wheel', name: 'Front Wheel & Tyre', categorySlug: 'wheel-hub', hint: 'Detached commercial front wheel', box: [32, 68, 43, 96] },
    { id: 'disc-brake', name: 'Front Disc Brake & Hub', categorySlug: 'brake-systems', hint: 'Brake rotor, caliper & wheel hub', box: [50, 72, 58, 88] },
    { id: 'coil-suspension', name: 'Front Coil Suspension', categorySlug: 'suspension', hint: 'Front coil spring & damper strut', box: [56, 59, 63, 76] },
    { id: 'windshield', name: 'Front Windshield', categorySlug: 'body-parts', hint: 'Panoramic cab front glass', box: [61, 22, 86, 43] },
    { id: 'front-cab-mirror', name: 'Right Cab Mirror', categorySlug: 'body-parts', hint: 'Upper vertical side-view mirror', box: [60, 23, 64, 40] },
    { id: 'steering-wheel', name: 'Steering Wheel & Column', categorySlug: 'steering', hint: 'Driver steering wheel assembly', box: [64, 39, 71, 47] },
    { id: 'left-door', name: 'Left Cabin Door', categorySlug: 'body-parts', hint: 'Open passenger-side cab door', box: [85, 26, 94, 44] },
    { id: 'wide-mirror', name: 'Front Proximity Mirror', categorySlug: 'body-parts', hint: 'Overhead kerb / blind-spot mirror', box: [87, 19, 98, 26] },
    { id: 'front-panel', name: 'Front Fascia Panel', categorySlug: 'body-parts', hint: 'Detached front cab nose & mask panel', box: [71, 41, 97, 63] },
    { id: 'wipers', name: 'Windshield Wipers', categorySlug: 'accessories', hint: 'Dual front wiper arms & blades', box: [78, 40, 94, 47] },
    { id: 'headlamp', name: 'Front Headlamp', categorySlug: 'electrical', hint: 'Clear-lens commercial headlamp unit', box: [73, 59, 81, 71] },
    { id: 'bumper', name: 'Front Bumper', categorySlug: 'body-parts', hint: 'Detached front bumper with fog lamp & trim', box: [77, 73, 100, 86] },
  ],
  lorry: [
    { id: 'dump-body', name: 'Dump Cargo Bed (Tipper)', categorySlug: 'body-parts', hint: 'Heavy ribbed steel tipper load body', box: [8, 2, 65, 42] },
    { id: 'dump-lower', name: 'Tipper Bed Side & Tailgate', categorySlug: 'body-parts', hint: 'Lower reinforced tipper frame & hinge', box: [9, 38, 20, 52] },
    { id: 'exhaust-stack', name: 'Vertical Exhaust Stack', categorySlug: 'engine-parts', hint: 'Chrome vertical heat-shielded exhaust pipe', box: [51, 13, 55, 62] },
    { id: 'right-exhaust-tip', name: 'Right Exhaust Stack Tip', categorySlug: 'engine-parts', hint: 'Curved upper exhaust outlet pipe', box: [66, 16, 70, 22] },
    { id: 'roof-lights', name: 'Cabin Roof Marker Lights', categorySlug: 'electrical', hint: 'Amber 24V clearance & warning lamps', box: [70, 20, 89, 29] },
    { id: 'cabin', name: 'Heavy-Duty Cabin', categorySlug: 'body-parts', hint: 'Reinforced multi-axle lorry cab shell', box: [54, 21, 72, 61] },
    { id: 'right-mirrors', name: 'Right Wing Mirrors', categorySlug: 'body-parts', hint: 'Heavy dual side-view mirrors', box: [65, 28, 70, 44] },
    { id: 'windshield', name: 'Front Windshield', categorySlug: 'body-parts', hint: 'Heavy commercial front glass', box: [70, 27, 88, 44] },
    { id: 'left-mirrors', name: 'Left Wing Mirrors', categorySlug: 'body-parts', hint: 'Left side dual rear-view mirrors', box: [88, 30, 94, 42] },
    { id: 'hood-panel', name: 'Raised Front Hood Panel', categorySlug: 'body-parts', hint: 'Lifted front service cowl & hood', box: [77, 38, 100, 50] },
    { id: 'front-grille', name: 'Front Radiator Grille', categorySlug: 'body-parts', hint: 'Heavy-duty air-intake front grille', box: [86, 48, 100, 72] },
    { id: 'engine', name: 'Diesel Engine Bay', categorySlug: 'engine-parts', hint: 'Exposed heavy diesel engine, belts & turbo', box: [73, 51, 88, 71] },
    { id: 'headlamp', name: 'Front LED Headlamp', categorySlug: 'electrical', hint: '24V LED projector headlamp cluster', box: [81, 70, 88, 78] },
    { id: 'bumper', name: 'Front Bumper', categorySlug: 'body-parts', hint: 'Heavy steel front bumper with orange trim', box: [80, 78, 100, 87] },
    { id: 'rear-brake-hub', name: 'Rear Brake Hub & Drum', categorySlug: 'brake-systems', hint: 'Detached multi-axle brake disc/hub unit', box: [7, 67, 15, 79] },
    { id: 'rear-tank', name: 'Rear Fuel / Air Tank', categorySlug: 'engine-parts', hint: 'Cylindrical compressed air or auxiliary tank', box: [18, 66, 28, 78] },
    { id: 'rear-tyres-l', name: 'Rear Tandem Drive Tyres', categorySlug: 'wheel-hub', hint: 'Rear axle dual heavy-duty tyres', box: [16, 63, 25, 84] },
    { id: 'rear-tyres-r', name: 'Rear Tandem Drive Tyres', categorySlug: 'wheel-hub', hint: 'Forward tandem drive axle tyres', box: [24, 63, 35, 83] },
    { id: 'side-guard', name: 'Side Underrun Guard', categorySlug: 'body-parts', hint: 'Detached safety side protection rails', box: [15, 77, 37, 86] },
    { id: 'center-fuel-tank', name: 'Diesel Fuel Tank', categorySlug: 'engine-parts', hint: 'Main cylindrical aluminium fuel tank', box: [41, 64, 54, 79] },
    { id: 'front-wheel', name: 'Front Steer Wheel & Tyre', categorySlug: 'wheel-hub', hint: 'Detached 10-stud commercial steer wheel', box: [36, 67, 49, 93] },
    { id: 'front-brake-hub', name: 'Front Brake Hub & Knuckle', categorySlug: 'brake-systems', hint: 'Heavy steer hub, brake rotor & caliper', box: [53, 70, 62, 87] },
    { id: 'chassis-frame', name: 'Chassis Ladder Frame', categorySlug: 'suspension', hint: 'Heavy-gauge structural chassis rail', box: [22, 54, 52, 65] },
    { id: 'cabin-steps', name: 'Cabin Boarding Steps', categorySlug: 'body-parts', hint: 'Anti-slip entry footsteps', box: [64, 64, 70, 78] },
    { id: 'tie-rod', name: 'Tie Rod / Steering Link', categorySlug: 'steering', hint: 'Front axle steering linkage rod', box: [47, 79, 57, 85] },
  ],
};

/** Finds the most specific (smallest-area) dismantled part under normalized frame coordinates (0..100). */
export function findDismantledPartAt(
  vehicleKey: VehicleHeroKey,
  xPct: number,
  yPct: number
): DismantledPartZone | null {
  const zones = DISMANTLED_PART_ZONES[vehicleKey] || [];
  let best: DismantledPartZone | null = null;
  let bestArea = Infinity;
  for (const z of zones) {
    const [x1, y1, x2, y2] = z.box;
    if (xPct >= x1 && xPct <= x2 && yPct >= y1 && yPct <= y2) {
      const area = (x2 - x1) * (y2 - y1);
      if (area < bestArea) {
        bestArea = area;
        best = z;
      }
    }
  }
  return best;
}
