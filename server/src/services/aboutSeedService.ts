import { BusinessProfile, BusinessCapability, TeamMember } from '../models/AboutUs.js';

const DEFAULT_TEAM_MEMBERS = [
  {
    fullName: 'Badiga Manoj Kumar',
    designation: 'Proprietor · Stock & Sales',
    department: 'Sales, Stock & Operations',
    bio: 'Leads stock dealing, sales, and core daily operations.',
    responsibilities: [
      'Stock dealing & sourcing',
      'Wholesale & retail selling',
      'Core shop operations & customer service',
    ],
    experience: '',
    imageUrl: '/images/team-manoj.jpg',
    imageAlt: 'Badiga Manoj Kumar — Proprietor, Stock & Sales',
    sortOrder: 1,
    isVisible: true,
  },
  {
    fullName: 'Badiga Eshwaraiah',
    designation: 'Co-Lead · Stock & Sales',
    department: 'Sales, Stock & Operations',
    bio: 'Handles stock dealing, counter sales, and core shop work.',
    responsibilities: [
      'Stock dealing & inventory handling',
      'Wholesale & retail selling',
      'Core shop operations & order fulfillment',
    ],
    experience: '',
    imageUrl: '/images/team-eshwaraiah.jpg',
    imageAlt: 'Badiga Eshwaraiah — Co-Lead, Stock & Sales',
    sortOrder: 2,
    isVisible: true,
  },
  {
    fullName: 'Badiga Krishnaveni',
    designation: 'Financial Management',
    department: 'Finance & Accounts',
    bio: 'Manages accounts, billing, and business finances.',
    responsibilities: [
      'Financial management & budgeting',
      'Accounts & billing oversight',
      'Payment & supplier record keeping',
    ],
    experience: '',
    imageUrl: '/images/team-krishnaveni.jpg',
    imageAlt: 'Badiga Krishnaveni — Financial Management',
    sortOrder: 3,
    isVisible: true,
  },
  {
    fullName: 'Badiga Jagan',
    designation: 'Marketing & Technical Support',
    department: 'Marketing & Technology',
    bio: 'Handles marketing outreach and technical website support.',
    responsibilities: [
      'Marketing & customer outreach',
      'Digital presence & online catalog support',
      'Technical support & website operations',
    ],
    experience: '',
    imageUrl: '/images/team-jagan.jpg',
    imageAlt: 'Badiga Jagan — Marketing & Technical Support',
    sortOrder: 4,
    isVisible: true,
  },
];

const DEFAULT_CAPABILITIES = [
  {
    title: 'Wholesale Automobile Spare Parts',
    description: 'Tiered trade supply and bulk quotation support for retailers, garages, and fleet buyers.',
    icon: 'Building2',
    catalogLink: '/wholesale',
    sortOrder: 1,
  },
  {
    title: 'Retail Automobile Spare Parts',
    description: 'Counter support for vehicle owners and independent mechanics seeking dependable replacements.',
    icon: 'Store',
    catalogLink: '/catalog',
    sortOrder: 2,
  },
  {
    title: 'Bolero Spare Parts',
    description: 'Dedicated spares coverage for Mahindra Bolero, Pik-Up, MaxiTruck, and Camper goods vehicles.',
    icon: 'Truck',
    catalogLink: '/catalog?vehicle=bolero',
    sortOrder: 3,
  },
  {
    title: 'Eicher Spare Parts',
    description: 'Commercial drivetrain, air-brake, filter, and cabin parts across Eicher freight platforms.',
    icon: 'Truck',
    catalogLink: '/catalog?vehicle=eicher',
    sortOrder: 4,
  },
  {
    title: 'Heavy Truck & Lorry Parts',
    description: 'Heavy-tonnage multi-axle haulage assemblies engineered for sustained commercial workloads.',
    icon: 'Container',
    catalogLink: '/catalog?vehicle=heavy-lorry',
    sortOrder: 5,
  },
  {
    title: 'Engine Components',
    description: 'Overhaul kits, pistons, gaskets, liners, timing hardware, and top-end assembly spares.',
    icon: 'Cpu',
    catalogLink: '/catalog?category=engine-parts',
    sortOrder: 6,
  },
  {
    title: 'Transmission & Clutch Components',
    description: 'Clutch discs, pressure plates, release bearings, synchromesh parts, and propeller shafts.',
    icon: 'Cog',
    catalogLink: '/catalog?category=clutch-gearbox',
    sortOrder: 7,
  },
  {
    title: 'Brake Systems',
    description: 'Brake drums, linings, shoe kits, master cylinders, and commercial air-brake components.',
    icon: 'Disc',
    catalogLink: '/catalog?category=brake-systems',
    sortOrder: 8,
  },
  {
    title: 'Suspension Components',
    description: 'Multi-leaf spring packs, centre bolts, shackles, bushings, and heavy-duty shock absorbers.',
    icon: 'Layers',
    catalogLink: '/catalog?category=suspension',
    sortOrder: 9,
  },
  {
    title: 'Electrical Components',
    description: '12V and 24V alternators, starter motors, headlamps, relays, and wiring components.',
    icon: 'Zap',
    catalogLink: '/catalog?category=electrical',
    sortOrder: 10,
  },
  {
    title: 'Commercial Vehicle Components',
    description: 'Steering linkages, cooling systems, filters, wheel hubs, and cabin body hardware.',
    icon: 'Wrench',
    catalogLink: '/catalog?vehicle=commercial',
    sortOrder: 11,
  },
  {
    title: 'Bulk Procurement & Supply',
    description: 'Multi-item RFQ quoting and organized dispatch support for commercial maintenance teams.',
    icon: 'PackageCheck',
    catalogLink: '/wholesale',
    sortOrder: 12,
  },
];

const DEFAULT_WHY_CHOOSE = [
  {
    icon: 'Package',
    title: 'Wide Range of Spare Parts',
    description: 'Coverage spanning engine, drivetrain, brake, suspension, steering, electrical, filtration, and body assemblies.',
    isVisible: true,
  },
  {
    icon: 'Building2',
    title: 'Wholesale & Bulk Supply',
    description: 'Structured trade accounts and multi-product quotation workflows built for workshops and fleets.',
    isVisible: true,
  },
  {
    icon: 'Truck',
    title: 'Commercial Vehicle Specialization',
    description: 'Focused expertise across Mahindra Bolero/Pickup, Eicher commercial trucks, and heavy lorries.',
    isVisible: true,
  },
  {
    icon: 'SearchCheck',
    title: 'Product Identification Assistance',
    description: 'Support verifying OEM numbers, chassis variants, and part samples before ordering.',
    isVisible: true,
  },
  {
    icon: 'Headphones',
    title: 'Customer-Focused Support',
    description: 'Direct shop-desk assistance via phone, WhatsApp, and our PANDU spare-parts assistant.',
    isVisible: true,
  },
  {
    icon: 'ShieldCheck',
    title: 'Professional Business Operations',
    description: 'Transparent quotations, clear pricing configuration, and organized order tracking.',
    isVisible: true,
  },
];

// Intentionally leaves establishedYear, history, portrait photos, gallery photos,
// milestones, and numeric statistics EMPTY so NO fabricated facts are ever displayed.
export async function ensureAboutDefaults() {
  const existingProfile = await BusinessProfile.findOne({ key: 'primary' });
  if (!existingProfile) {
    await BusinessProfile.create({
      key: 'primary',
      whyChooseUs: DEFAULT_WHY_CHOOSE,
      highlights: [
        { label: 'Vehicle Categories', value: 'Bolero · Eicher · Lorries', numericValue: null, isVisible: true },
        { label: 'Supply Coverage', value: 'Wholesale & Retail', numericValue: null, isVisible: true },
      ],
    });
  }

  const capCount = await BusinessCapability.countDocuments();
  if (capCount === 0) {
    await BusinessCapability.insertMany(
      DEFAULT_CAPABILITIES.map((c) => ({ ...c, imageUrl: '', isVisible: true }))
    );
  }

  const teamCount = await TeamMember.countDocuments();
  if (teamCount === 0) {
    await TeamMember.insertMany(DEFAULT_TEAM_MEMBERS);
  }
}
