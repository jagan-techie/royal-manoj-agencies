export type UserRole = 'customer' | 'wholesale' | 'admin';
export type WholesaleStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_request';

export interface BusinessDetails {
  companyName?: string;
  gstNumber?: string;
  taxId?: string;
  businessType?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  vehicleFocus?: string;
  estimatedMonthlyVolume?: string;
}

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  wholesaleStatus: WholesaleStatus;
  businessDetails?: BusinessDetails;
  wholesaleRejectionReason?: string;
  createdAt?: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  image?: string;
  sortOrder: number;
  productCount?: number;
  isActive?: boolean;
}

export interface VehicleModel {
  _id: string;
  name: string;
  slug: string;
  brand: string;
  category: 'bolero' | 'eicher' | 'heavy-lorry' | 'commercial';
  variants: string[];
  description?: string;
  heroKey?: 'bolero' | 'eicher' | 'lorry';
  showcaseOrder: number;
  image?: string;
  isFeatured: boolean;
  isActive?: boolean;
}

export interface ProductImage {
  url: string;
  alt?: string;
  publicId?: string;
}

export interface PricingTier {
  minQty: number;
  maxQty?: number | null;
  unitPrice?: number | null;
  label?: string;
  isCustomQuote?: boolean;
}

export interface VehicleCompatibilityItem {
  _id?: string;
  vehicleModel: VehicleModel;
  variants: string[];
  yearFrom?: number;
  yearTo?: number;
  engineSpec?: string;
  notes?: string;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  partNumber: string;
  oemReference?: string;
  sku?: string;
  category: Category;
  brand: string;
  shortDescription?: string;
  description: string;
  images: ProductImage[];
  specifications: { label: string; value: string }[];
  retailPrice: number | null;
  wholesalePrice: number | null;
  priceOnRequest: boolean;
  currency: string;
  pricingTiers: PricingTier[];
  minOrderQty: number;
  stockQty: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  hotspotKey?: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  viewCount: number;
  soldCount: number;
  averageRating: number;
  reviewCount: number;
  isActive: boolean;
  compatibility?: VehicleCompatibilityItem[];
  createdAt?: string;
}

export interface VehicleCatalogConfig {
  key: 'bolero' | 'eicher' | 'heavy-lorry';
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  pdfUrl: string;
  pdfName: string;
}

export interface SiteSettings {
  businessName: string;
  ownerName?: string;
  logoUrl?: string;
  tagline: string;
  phone: string;
  secondaryPhone?: string;
  whatsappNumber: string;
  whatsappCommunityUrl?: string;
  email: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  locationLabel?: string;
  latitude?: number | null;
  longitude?: number | null;
  googleMapsUrl?: string;
  workingHours: string;
  googleMapsEmbedUrl: string;
  googleAnalyticsId: string;
  defaultCurrency: string;
  heroHeading: string;
  heroSubheading: string;
  wholesaleNote: string;
  footerNote: string;
  socialLinks?: {
    twitter?: string;
    facebook?: string;
    telegram?: string;
    instagram?: string;
    youtube?: string;
    linkedin?: string;
  };
  vehicleCatalogs?: VehicleCatalogConfig[];
  isConfigured: boolean;
}

export interface Banner {
  _id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  ctaLabel?: string;
  ctaLink?: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Testimonial {
  _id: string;
  authorName: string;
  roleOrCompany?: string;
  quote: string;
  rating: number;
  isActive: boolean;
  sortOrder: number;
}

export interface OrderRecord {
  _id: string;
  referenceNumber: string;
  orderType: 'retail' | 'wholesale';
  customerInfo: {
    name: string;
    email: string;
    phone: string;
    companyName?: string;
    gstNumber?: string;
    address: string;
    city: string;
    state: string;
    postalCode: string;
  };
  items: {
    product: string;
    name: string;
    partNumber: string;
    qty: number;
    unitPrice: number | null;
    subtotal: number | null;
    isCustomQuote: boolean;
  }[];
  currency: string;
  subtotal: number | null;
  tax: number;
  total: number | null;
  hasQuoteItems: boolean;
  paymentStatus: 'unpaid' | 'pending' | 'paid' | 'refunded';
  orderStatus: 'pending' | 'confirmed' | 'processing' | 'dispatched' | 'delivered' | 'cancelled';
  notes?: string;
  statusHistory: { status: string; note?: string; at: string }[];
  createdAt: string;
}

export interface EnquiryRecord {
  _id: string;
  referenceNumber: string;
  enquiryType: string;
  customerType: 'retail' | 'wholesale';
  customerName: string;
  email: string;
  phone: string;
  companyName?: string;
  productName?: string;
  partNumber?: string;
  quantity?: number;
  message: string;
  status: 'new' | 'in_review' | 'responded' | 'closed';
  adminResponse?: string;
  source: string;
  createdAt: string;
}

export interface QuotationRecord {
  _id: string;
  referenceNumber: string;
  customerName: string;
  companyName?: string;
  gstNumber?: string;
  email: string;
  phone: string;
  items: {
    product?: string;
    name: string;
    partNumber?: string;
    requestedQty: number;
    quotedUnitPrice?: number | null;
    lineTotal?: number | null;
    notes?: string;
  }[];
  currency: string;
  totalQuotedAmount: number | null;
  validUntil?: string | null;
  status: 'pending' | 'quoted' | 'accepted' | 'rejected' | 'expired';
  customerNotes?: string;
  adminNotes?: string;
  statusHistory: { status: string; note?: string; at: string }[];
  createdAt: string;
}

export interface ReviewRecord {
  _id: string;
  product?: { _id: string; name: string; partNumber: string } | string;
  authorName: string;
  companyName?: string;
  rating: number;
  title?: string;
  comment: string;
  type: 'product' | 'feedback';
  isApproved: boolean;
  isFeatured: boolean;
  createdAt: string;
}
