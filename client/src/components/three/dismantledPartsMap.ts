import type { VehicleHeroKey } from './vehicleMeta';

export type Point2D = [number, number];

export interface DismantledPartZone {
  id: string;
  name: string;
  categorySlug: string;
  hint: string;
  /** Exact SVG polygon silhouette points [xPct, yPct] traced directly to the 4.0s exploded frame */
  polygon: Point2D[];
}

function ellipsePoly(cx: number, cy: number, rx: number, ry: number, rotDeg = 0, n = 16): Point2D[] {
  const th = (rotDeg * Math.PI) / 180;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const pts: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    pts.push([Number((cx + x * c - y * s).toFixed(1)), Number((cy + x * s + y * c).toFixed(1))]);
  }
  return pts;
}

/**
 * Pixel-calibrated SVG polygon silhouettes matching the exact 4.0s peak dismantled frame
 * of bolero-exploded.mp4, eicher-exploded.mp4, and lorry-exploded.mp4.
 * Overlapping zones resolve by smallest polygon area so inner details always win.
 */
export const DISMANTLED_PART_ZONES: Record<VehicleHeroKey, DismantledPartZone[]> = {
  bolero: [
    { id: 'cargo-bed', name: 'Cargo Bed & Side Railing', categorySlug: 'body-parts', hint: 'Rear load body panel & steel guard rails', polygon: [[1, 34], [22, 30], [23.5, 34], [23.5, 52], [1, 52]] },
    { id: 'roll-bar', name: 'Rear Roll Bar', categorySlug: 'body-parts', hint: 'Cabin protection frame bar', polygon: [[23, 29], [25, 13.5], [27.5, 12], [33.5, 12.5], [33.5, 15.5], [26.8, 15.5], [25, 29]] },
    { id: 'rear-wheel', name: 'Rear Wheel & Tyre', categorySlug: 'wheel-hub', hint: 'Rear alloy rim, hub & commercial tyre', polygon: ellipsePoly(9.3, 71.0, 5.2, 12.5, -6) },
    { id: 'leaf-spring', name: 'Leaf Spring Suspension', categorySlug: 'suspension', hint: 'Multi-leaf spring pack & shackles', polygon: [[14, 57], [22.5, 55], [23.5, 66], [14.5, 67]] },
    { id: 'cabin-door', name: 'Right Cabin Door', categorySlug: 'body-parts', hint: 'Detached door shell, hinges & window glass', polygon: [[27.2, 18.5], [37.5, 16.5], [41.5, 38], [41.5, 59], [27.5, 61.5]] },
    { id: 'side-mirror', name: 'Side Wing Mirror', categorySlug: 'body-parts', hint: 'Outer door rear-view mirror housing', polygon: [[33.4, 27.5], [34.2, 25.5], [37.5, 25.5], [38.0, 34.5], [34.2, 35.5], [33.4, 33.5]] },
    { id: 'cabin-seat', name: 'Cabin Seat & Interior', categorySlug: 'body-parts', hint: 'Driver & passenger seat upholstery', polygon: [[39.8, 25], [44.2, 23], [46.5, 33], [47.8, 43], [47.8, 52.5], [40.5, 53.5]] },
    { id: 'cabin-roof', name: 'Cabin Roof Panel', categorySlug: 'body-parts', hint: 'Reinforced steel cabin roof shell', polygon: [[34.5, 12.5], [40.5, 9.2], [53, 9.0], [62, 12.0], [61.5, 14.2], [34.5, 14.2]] },
    { id: 'windshield', name: 'Front Windshield', categorySlug: 'body-parts', hint: 'Laminated front cab glass', polygon: [[47.0, 14.2], [61.8, 14.5], [56.5, 33.0], [50.0, 32.5]] },
    { id: 'wipers', name: 'Windshield Wipers', categorySlug: 'accessories', hint: 'Wiper arms & rubber blades', polygon: [[55.5, 31.5], [66.5, 31.5], [67.5, 34.5], [54.5, 34.5]] },
    { id: 'front-wheel', name: 'Front Wheel & Alloy Rim', categorySlug: 'wheel-hub', hint: 'Detached front alloy wheel & tyre', polygon: ellipsePoly(29.6, 81.5, 7.0, 16.2, -5) },
    { id: 'drive-shaft', name: 'Drive Shaft & UJ Cross', categorySlug: 'transmission', hint: 'Propeller shaft & universal joints', polygon: [[37.0, 79.0], [55.5, 75.5], [55.8, 79.0], [37.2, 82.0]] },
    { id: 'footstep', name: 'Side Footstep', categorySlug: 'body-parts', hint: 'Lower cabin boarding step plate', polygon: [[39.2, 63.0], [48.5, 62.5], [48.5, 66.5], [39.2, 67.2]] },
    { id: 'hood', name: 'Raised Bonnet / Hood', categorySlug: 'body-parts', hint: 'Lifted steel engine bonnet panel', polygon: [[52.5, 33.8], [62.5, 13.5], [70, 12.0], [87.5, 14.2], [87.0, 18.0], [79, 34.2]] },
    { id: 'fender', name: 'Front Fender', categorySlug: 'body-parts', hint: 'Front wheel arch side body panel', polygon: [[50.0, 48.0], [55.5, 45.2], [65.5, 45.5], [68.2, 57.5], [57.0, 58.2], [50.5, 59.5]] },
    { id: 'engine-bay', name: 'Engine Bay & Components', categorySlug: 'engine-parts', hint: 'Diesel engine internals, belts & manifolds', polygon: [[67.2, 41.0], [80.0, 39.5], [81.0, 54.0], [72.5, 55.5], [67.2, 47.0]] },
    { id: 'headlamp', name: 'Front Headlamp', categorySlug: 'electrical', hint: 'Right clear-lens headlight assembly', polygon: [[65.0, 46.8], [73.0, 47.5], [74.2, 56.0], [66.5, 56.5]] },
    { id: 'grille', name: 'Front Grille', categorySlug: 'body-parts', hint: 'Slatted front radiator grille', polygon: [[81.0, 44.5], [93.2, 45.5], [94.0, 55.5], [91.5, 58.2], [82.0, 57.8]] },
    { id: 'disc-brake', name: 'Front Disc Brake & Hub', categorySlug: 'brake-systems', hint: 'Brake rotor, caliper, wheel studs & hub', polygon: ellipsePoly(60.0, 80.5, 4.4, 8.8, -4) },
    { id: 'coil-suspension', name: 'Front Coil Suspension', categorySlug: 'suspension', hint: 'Front coil spring & shock absorber', polygon: [[63.5, 62.0], [70.2, 61.5], [71.2, 76.0], [64.0, 77.5]] },
    { id: 'bumper', name: 'Front Bumper', categorySlug: 'body-parts', hint: 'Detached heavy-duty front bumper', polygon: [[72.2, 67.5], [86.0, 66.0], [99.5, 62.5], [99.8, 72.5], [89.0, 79.0], [74.5, 79.5], [72.0, 73.0]] },
    { id: 'tow-hook-r', name: 'Front Tow Shackle', categorySlug: 'accessories', hint: 'Heavy-duty bumper recovery shackle', polygon: ellipsePoly(86.4, 73.0, 2.0, 3.2, 0, 12) },
    { id: 'front-left-tyre', name: 'Front Left Tyre', categorySlug: 'wheel-hub', hint: 'Opposite front commercial tyre', polygon: ellipsePoly(90.5, 83.5, 6.8, 7.5, -10, 14) },
  ],
  eicher: [
    { id: 'container-body', name: 'Corrugated Container Body', categorySlug: 'body-parts', hint: 'Reinforced ribbed cargo container wall', polygon: [[1.2, 25.0], [17.0, 14.5], [17.8, 60.5], [1.2, 60.8]] },
    { id: 'container-roof', name: 'Container Roof Panel', categorySlug: 'body-parts', hint: 'Lifted cargo container top panel & frame', polygon: [[17.5, 22.0], [34.5, 5.2], [54.8, 10.5], [54.8, 15.0], [35.0, 21.5]] },
    { id: 'exhaust-muffler', name: 'Exhaust Muffler & Pipe', categorySlug: 'engine-parts', hint: 'Silencer drum & exhaust routing pipe', polygon: [[13.8, 71.5], [20.5, 71.8], [26.8, 72.8], [26.5, 75.8], [20.5, 76.8], [13.8, 76.0]] },
    { id: 'rear-outer-wheel', name: 'Rear Outer Wheel', categorySlug: 'wheel-hub', hint: 'Rear axle outer rim & tyre', polygon: ellipsePoly(9.1, 74.5, 3.2, 9.2, -3) },
    { id: 'rear-drive-wheels', name: 'Rear Drive Axle Wheels', categorySlug: 'wheel-hub', hint: 'Dual rear drive wheel & hub assembly', polygon: ellipsePoly(22.8, 75.8, 3.8, 10.0, -3) },
    { id: 'right-door', name: 'Right Cabin Door', categorySlug: 'body-parts', hint: 'Detached driver-side cab door', polygon: [[26.8, 22.5], [35.2, 21.5], [35.8, 60.5], [27.0, 59.5]] },
    { id: 'side-mirrors', name: 'Right Side Mirrors', categorySlug: 'body-parts', hint: 'Dual convex cab-door mirrors', polygon: [[28.5, 24.5], [32.8, 24.5], [32.8, 42.0], [28.5, 42.0]] },
    { id: 'air-filter', name: 'Air Filter Housing', categorySlug: 'filters', hint: 'Detached air cleaner intake assembly', polygon: [[38.2, 25.5], [44.2, 19.2], [47.0, 23.0], [45.0, 30.0], [38.2, 29.8]] },
    { id: 'roof-fairing', name: 'Cabin Roof Fairing', categorySlug: 'body-parts', hint: 'Lifted aerodynamic wind deflector', polygon: [[55.0, 3.5], [64.0, 4.5], [77.5, 9.0], [84.8, 15.5], [84.5, 18.8], [55.5, 18.5]] },
    { id: 'seats', name: 'Cabin Seats', categorySlug: 'body-parts', hint: 'Driver & co-driver commercial seats', polygon: [[39.8, 35.5], [47.2, 34.5], [48.2, 43.0], [48.5, 55.5], [40.2, 55.5]] },
    { id: 'gearbox', name: 'Clutch & Gearbox', categorySlug: 'clutch-gearbox', hint: 'Manual transmission & bell housing', polygon: [[45.2, 55.5], [50.2, 51.5], [51.0, 61.5], [45.2, 62.5]] },
    { id: 'engine', name: 'Diesel Engine Assembly', categorySlug: 'engine-parts', hint: 'Inline commercial diesel engine block & turbo', polygon: [[49.8, 44.0], [54.0, 39.2], [60.2, 39.2], [62.5, 49.0], [58.5, 58.2], [50.2, 58.0]] },
    { id: 'prop-shaft', name: 'Propeller Shaft', categorySlug: 'transmission', hint: 'Transmission drive shaft & coupling', polygon: [[38.5, 57.0], [46.0, 56.8], [46.0, 59.8], [38.5, 60.0]] },
    { id: 'front-wheel', name: 'Front Wheel & Tyre', categorySlug: 'wheel-hub', hint: 'Detached commercial front wheel', polygon: ellipsePoly(37.6, 82.0, 5.2, 13.6, -4) },
    { id: 'disc-brake', name: 'Front Disc Brake & Hub', categorySlug: 'brake-systems', hint: 'Brake rotor, caliper & wheel hub', polygon: ellipsePoly(53.8, 80.0, 3.5, 7.6, -4) },
    { id: 'coil-suspension', name: 'Front Coil Suspension', categorySlug: 'suspension', hint: 'Front coil spring & damper strut', polygon: [[57.2, 60.5], [61.5, 60.0], [62.2, 74.5], [57.5, 75.0]] },
    { id: 'windshield', name: 'Front Windshield', categorySlug: 'body-parts', hint: 'Panoramic cab front glass', polygon: [[61.5, 23.5], [82.5, 24.5], [86.0, 42.0], [61.5, 41.5]] },
    { id: 'front-cab-mirror', name: 'Right Cab Mirror', categorySlug: 'body-parts', hint: 'Upper vertical side-view mirror', polygon: [[60.3, 23.8], [63.8, 23.8], [63.8, 39.5], [60.3, 39.5]] },
    { id: 'steering-wheel', name: 'Steering Wheel & Column', categorySlug: 'steering', hint: 'Driver steering wheel assembly', polygon: ellipsePoly(67.2, 42.2, 3.2, 3.2, 0, 12) },
    { id: 'left-door', name: 'Left Cabin Door', categorySlug: 'body-parts', hint: 'Open passenger-side cab door', polygon: [[85.2, 27.5], [91.5, 27.5], [93.8, 41.5], [85.2, 41.5]] },
    { id: 'wide-mirror', name: 'Front Proximity Mirror', categorySlug: 'body-parts', hint: 'Overhead kerb / blind-spot mirror', polygon: [[87.5, 19.5], [97.5, 21.0], [97.5, 25.0], [92.5, 24.5], [87.5, 21.5]] },
    { id: 'front-panel', name: 'Front Fascia Panel', categorySlug: 'body-parts', hint: 'Detached front cab nose & mask panel', polygon: [[71.0, 41.5], [96.5, 41.8], [96.5, 54.0], [93.8, 61.5], [75.8, 61.5], [71.2, 54.5]] },
    { id: 'wipers', name: 'Windshield Wipers', categorySlug: 'accessories', hint: 'Dual front wiper arms & blades', polygon: [[78.5, 41.0], [93.5, 41.0], [93.5, 46.5], [78.5, 46.5]] },
    { id: 'headlamp', name: 'Front Headlamp', categorySlug: 'electrical', hint: 'Clear-lens commercial headlamp unit', polygon: [[73.0, 59.8], [76.5, 60.5], [80.0, 68.5], [79.8, 70.5], [73.0, 70.5]] },
    { id: 'bumper', name: 'Front Bumper', categorySlug: 'body-parts', hint: 'Detached front bumper with fog lamp & trim', polygon: [[77.2, 75.2], [99.8, 73.2], [99.8, 84.5], [77.5, 85.0]] },
  ],
  lorry: [
    { id: 'dump-body', name: 'Dump Cargo Bed (Tipper)', categorySlug: 'body-parts', hint: 'Heavy ribbed steel tipper load body', polygon: [[9.5, 29.0], [45.0, 13.0], [48.0, 2.5], [65.0, 7.0], [64.0, 21.5], [51.5, 25.0], [49.5, 39.0], [11.0, 48.0]] },
    { id: 'dump-lower', name: 'Tipper Bed Side & Tailgate', categorySlug: 'body-parts', hint: 'Lower reinforced tipper frame & hinge', polygon: [[9.2, 38.0], [20.5, 36.5], [20.5, 50.0], [9.2, 50.0]] },
    { id: 'exhaust-stack', name: 'Vertical Exhaust Stack', categorySlug: 'engine-parts', hint: 'Chrome vertical heat-shielded exhaust pipe', polygon: [[52.3, 13.0], [54.4, 13.8], [54.5, 60.5], [52.3, 60.5]] },
    { id: 'right-exhaust-tip', name: 'Right Exhaust Stack Tip', categorySlug: 'engine-parts', hint: 'Curved upper exhaust outlet pipe', polygon: [[66.8, 16.5], [69.0, 16.8], [69.2, 21.8], [67.0, 21.8]] },
    { id: 'roof-lights', name: 'Cabin Roof Marker Lights', categorySlug: 'electrical', hint: 'Amber 24V clearance & warning lamps', polygon: [[70.5, 21.0], [88.0, 23.0], [88.0, 28.0], [70.5, 26.5]] },
    { id: 'cabin', name: 'Heavy-Duty Cabin', categorySlug: 'body-parts', hint: 'Reinforced multi-axle lorry cab shell', polygon: [[54.5, 28.0], [63.5, 22.0], [71.0, 22.5], [71.0, 59.5], [54.5, 59.5]] },
    { id: 'right-mirrors', name: 'Right Wing Mirrors', categorySlug: 'body-parts', hint: 'Heavy dual side-view mirrors', polygon: [[65.5, 28.5], [69.8, 28.5], [69.8, 43.0], [65.5, 43.0]] },
    { id: 'windshield', name: 'Front Windshield', categorySlug: 'body-parts', hint: 'Heavy commercial front glass', polygon: [[70.5, 28.0], [86.0, 29.5], [87.5, 42.8], [70.5, 42.8]] },
    { id: 'left-mirrors', name: 'Left Wing Mirrors', categorySlug: 'body-parts', hint: 'Left side dual rear-view mirrors', polygon: [[88.5, 30.8], [93.2, 32.0], [93.2, 41.2], [88.5, 41.2]] },
    { id: 'hood-panel', name: 'Raised Front Hood Panel', categorySlug: 'body-parts', hint: 'Lifted front service cowl & hood', polygon: [[77.8, 39.0], [94.5, 41.0], [99.8, 46.5], [99.8, 49.5], [87.5, 49.0], [77.8, 42.5]] },
    { id: 'front-grille', name: 'Front Radiator Grille', categorySlug: 'body-parts', hint: 'Heavy-duty air-intake front grille', polygon: [[86.0, 49.5], [99.8, 49.5], [99.8, 69.5], [89.0, 71.0], [86.5, 62.0]] },
    { id: 'engine', name: 'Diesel Engine Bay', categorySlug: 'engine-parts', hint: 'Exposed heavy diesel engine, belts & turbo', polygon: [[73.5, 52.0], [86.5, 52.5], [87.2, 69.0], [73.5, 69.5]] },
    { id: 'headlamp', name: 'Front LED Headlamp', categorySlug: 'electrical', hint: '24V LED projector headlamp cluster', polygon: [[81.5, 70.5], [87.8, 72.0], [87.8, 77.5], [81.5, 76.5]] },
    { id: 'bumper', name: 'Front Bumper', categorySlug: 'body-parts', hint: 'Heavy steel front bumper with orange trim', polygon: [[80.5, 78.8], [99.8, 78.5], [99.8, 86.0], [80.5, 86.2]] },
    { id: 'rear-brake-hub', name: 'Rear Brake Hub & Drum', categorySlug: 'brake-systems', hint: 'Detached multi-axle brake disc/hub unit', polygon: ellipsePoly(11.0, 73.2, 3.6, 5.8, -5, 14) },
    { id: 'rear-tank', name: 'Rear Fuel / Air Tank', categorySlug: 'engine-parts', hint: 'Cylindrical compressed air or auxiliary tank', polygon: ellipsePoly(22.5, 72.0, 5.0, 5.8, 0, 14) },
    { id: 'rear-tyres-l', name: 'Rear Tandem Drive Tyres', categorySlug: 'wheel-hub', hint: 'Rear axle dual heavy-duty tyres', polygon: ellipsePoly(20.5, 73.5, 4.2, 10.2, -3, 14) },
    { id: 'rear-tyres-r', name: 'Rear Tandem Drive Tyres', categorySlug: 'wheel-hub', hint: 'Forward tandem drive axle tyres', polygon: ellipsePoly(29.0, 72.8, 5.0, 10.0, -3, 14) },
    { id: 'side-guard', name: 'Side Underrun Guard', categorySlug: 'body-parts', hint: 'Detached safety side protection rails', polygon: [[15.0, 77.5], [36.5, 81.0], [36.5, 85.8], [15.0, 82.8]] },
    { id: 'center-fuel-tank', name: 'Diesel Fuel Tank', categorySlug: 'engine-parts', hint: 'Main cylindrical aluminium fuel tank', polygon: [[43.0, 65.5], [49.0, 64.0], [53.2, 67.0], [53.5, 74.5], [49.5, 77.5], [47.5, 72.0]] },
    { id: 'front-wheel', name: 'Front Steer Wheel & Tyre', categorySlug: 'wheel-hub', hint: 'Detached 10-stud commercial steer wheel', polygon: ellipsePoly(42.2, 80.2, 6.0, 12.8, -4) },
    { id: 'front-brake-hub', name: 'Front Brake Hub & Knuckle', categorySlug: 'brake-systems', hint: 'Heavy steer hub, brake rotor & caliper', polygon: ellipsePoly(57.2, 78.5, 4.0, 8.2, -4) },
    { id: 'chassis-frame', name: 'Chassis Ladder Frame', categorySlug: 'suspension', hint: 'Heavy-gauge structural chassis rail', polygon: [[22.0, 56.5], [51.5, 55.5], [51.5, 63.0], [22.0, 64.0]] },
    { id: 'cabin-steps', name: 'Cabin Boarding Steps', categorySlug: 'body-parts', hint: 'Anti-slip entry footsteps', polygon: [[64.2, 64.5], [69.5, 64.5], [69.5, 77.0], [64.2, 77.0]] },
    { id: 'tie-rod', name: 'Tie Rod / Steering Link', categorySlug: 'steering', hint: 'Front axle steering linkage rod', polygon: [[48.0, 80.8], [56.2, 80.2], [56.2, 83.2], [48.0, 83.8]] },
  ],
};

function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonArea(poly: Point2D[]): number {
  let sum = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    sum += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  }
  return Math.abs(sum) / 2;
}

export function polygonToSvgPoints(poly: Point2D[]): string {
  return poly.map(([x, y]) => `${x},${y}`).join(' ');
}

/** Finds the most specific (smallest-area) polygon silhouette containing (xPct, yPct). */
export function findDismantledPartAt(
  vehicleKey: VehicleHeroKey,
  xPct: number,
  yPct: number
): DismantledPartZone | null {
  const zones = DISMANTLED_PART_ZONES[vehicleKey] || [];
  let best: DismantledPartZone | null = null;
  let bestArea = Infinity;
  for (const z of zones) {
    if (pointInPolygon(xPct, yPct, z.polygon)) {
      const area = polygonArea(z.polygon);
      if (area < bestArea) {
        bestArea = area;
        best = z;
      }
    }
  }
  return best;
}
