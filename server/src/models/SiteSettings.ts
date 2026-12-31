import mongoose, { Schema, Document } from 'mongoose';

export interface IVehicleCatalogItem {
  key: 'bolero' | 'eicher' | 'heavy-lorry';
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  pdfUrl: string;
  pdfName: string;
}

export const DEFAULT_VEHICLE_CATALOGS: IVehicleCatalogItem[] = [
  {
    key: 'bolero',
    title: 'Mahindra Bolero (All Types)',
    subtitle: 'Bolero, Pik-Up, MaxiTruck, Camper & goods vehicle spare parts.',
    badge: '01 · Bolero',
    imageUrl: '/images/vehicles/bolero-hero.jpg',
    pdfUrl: '',
    pdfName: '',
  },
  {
    key: 'eicher',
    title: 'Eicher Commercial Vehicles',
    subtitle: 'Engine, clutch, air-brake, filter & cabin spares for Eicher trucks.',
    badge: '02 · Eicher',
    imageUrl: '/images/vehicles/eicher-hero.jpg',
    pdfUrl: '',
    pdfName: '',
  },
  {
    key: 'heavy-lorry',
    title: 'Heavy Lorries & Trucks',
    subtitle: 'Heavy-duty multi-axle bogie, drivetrain, suspension & brake spares.',
    badge: '03 · Lorries',
    imageUrl: '/images/vehicles/lorry-hero.jpg',
    pdfUrl: '',
    pdfName: '',
  },
];

export interface ISiteSettings extends Document {
  key: string;
  businessName: string;
  ownerName: string;
  logoUrl: string;
  tagline: string;
  phone: string;
  secondaryPhone?: string;
  whatsappNumber: string;
  whatsappCommunityUrl: string;
  email: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  locationLabel: string;
  latitude: number | null;
  longitude: number | null;
  googleMapsUrl: string;
  workingHours: string;
  googleMapsEmbedUrl: string;
  googleAnalyticsId: string;
  defaultCurrency: string;
  heroHeading: string;
  heroSubheading: string;
  wholesaleNote: string;
  footerNote: string;
  socialLinks: {
    twitter?: string;
    facebook?: string;
    telegram?: string;
    instagram?: string;
    youtube?: string;
    linkedin?: string;
  };
  vehicleCatalogs: IVehicleCatalogItem[];
  isConfigured: boolean;
  updatedAt: Date;
}

const vehicleCatalogItemSchema = new Schema<IVehicleCatalogItem>(
  {
    key: { type: String, enum: ['bolero', 'eicher', 'heavy-lorry'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subtitle: { type: String, default: '', trim: true, maxlength: 260 },
    badge: { type: String, default: '', trim: true, maxlength: 40 },
    imageUrl: { type: String, default: '', trim: true, maxlength: 600 },
    pdfUrl: { type: String, default: '', trim: true, maxlength: 600 },
    pdfName: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { _id: false }
);

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: { type: String, default: 'primary', unique: true },
    businessName: { type: String, default: 'Royal Manoj Agencies' },
    ownerName: { type: String, default: 'B. Manoj Kumar' },
    logoUrl: { type: String, default: '' },
    tagline: { type: String, default: 'Mahindra Bolero, Eicher & Heavy Commercial Vehicle Spare Parts' },
    phone: { type: String, default: '+91 9392887883' },
    secondaryPhone: { type: String, default: '+91 9160597697' },
    whatsappNumber: { type: String, default: '919392887883' },
    whatsappCommunityUrl: { type: String, default: '' },
    email: { type: String, default: 'manojagencies.9392@gmail.com' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    country: { type: String, default: 'India' },
    locationLabel: { type: String, default: 'Royal Manoj Agencies' },
    latitude: { type: Number, default: 14.6875583 },
    longitude: { type: Number, default: 77.5839824 },
    googleMapsUrl: { type: String, default: 'https://maps.app.goo.gl/VkHfWBMWoMkRbAf89' },
    workingHours: { type: String, default: '' },
    googleMapsEmbedUrl: { type: String, default: '' },
    googleAnalyticsId: { type: String, default: '' },
    defaultCurrency: { type: String, default: 'INR' },
    heroHeading: { type: String, default: 'ENGINEERED FOR HEAVY DUTY' },
    heroSubheading: {
      type: String,
      default: 'Explore precision spare parts for Mahindra Bolero Pickup, Eicher trucks, and heavy commercial lorries in interactive 3D.',
    },
    wholesaleNote: {
      type: String,
      default: 'Tiered wholesale pricing and custom bulk quotations are available for approved workshops, retailers, and fleet operators.',
    },
    footerNote: {
      type: String,
      default: 'Precision commercial vehicle spare parts platform.',
    },
    socialLinks: {
      twitter: { type: String, default: '' },
      facebook: { type: String, default: '' },
      telegram: { type: String, default: '' },
      instagram: { type: String, default: 'https://www.instagram.com/mr_explosive_mk/' },
      youtube: { type: String, default: '' },
      linkedin: { type: String, default: '' },
    },
    vehicleCatalogs: {
      type: [vehicleCatalogItemSchema],
      default: () => DEFAULT_VEHICLE_CATALOGS,
    },
    isConfigured: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const SiteSettings = mongoose.model<ISiteSettings>('SiteSettings', siteSettingsSchema);
