import mongoose, { Schema, Document, Types } from 'mongoose';

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_request';

export interface IProductImage {
  url: string;
  alt?: string;
  publicId?: string;
}

export interface IProductSpec {
  label: string;
  value: string;
}

export interface IPricingTier {
  minQty: number;
  maxQty?: number | null;
  unitPrice?: number | null;
  label?: string;
  isCustomQuote?: boolean;
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  partNumber: string;
  oemReference?: string;
  sku?: string;
  category: Types.ObjectId;
  brand: string;
  shortDescription?: string;
  description: string;
  images: IProductImage[];
  specifications: IProductSpec[];
  retailPrice: number | null;
  wholesalePrice: number | null;
  priceOnRequest: boolean;
  currency: string;
  pricingTiers: IPricingTier[];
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
  createdAt: Date;
  updatedAt: Date;
}

const productImageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, trim: true, default: '' },
    publicId: { type: String, trim: true },
  },
  { _id: false }
);

const productSpecSchema = new Schema<IProductSpec>(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const pricingTierSchema = new Schema<IPricingTier>(
  {
    minQty: { type: Number, required: true, min: 1 },
    maxQty: { type: Number, default: null },
    unitPrice: { type: Number, default: null, min: 0 },
    label: { type: String, trim: true },
    isCustomQuote: { type: Boolean, default: false },
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    partNumber: { type: String, required: true, trim: true, uppercase: true, index: true },
    oemReference: { type: String, trim: true, uppercase: true, index: true },
    sku: { type: String, trim: true, uppercase: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brand: { type: String, required: true, trim: true, index: true },
    shortDescription: { type: String, trim: true, maxlength: 320 },
    description: { type: String, required: true, trim: true },
    images: { type: [productImageSchema], default: [] },
    specifications: { type: [productSpecSchema], default: [] },
    retailPrice: { type: Number, default: null, min: 0 },
    wholesalePrice: { type: Number, default: null, min: 0 },
    priceOnRequest: { type: Boolean, default: false },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
    pricingTiers: { type: [pricingTierSchema], default: [] },
    minOrderQty: { type: Number, default: 1, min: 1 },
    stockQty: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    stockStatus: {
      type: String,
      enum: ['in_stock', 'low_stock', 'out_of_stock', 'on_request'],
      default: 'on_request',
      index: true,
    },
    hotspotKey: { type: String, trim: true, lowercase: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    viewCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

productSchema.index({
  name: 'text',
  partNumber: 'text',
  oemReference: 'text',
  brand: 'text',
  shortDescription: 'text',
  description: 'text',
});

export function deriveStockStatus(
  stockQty: number,
  lowStockThreshold: number,
  overrideStatus?: StockStatus
): StockStatus {
  if (overrideStatus === 'on_request') return 'on_request';
  if (stockQty <= 0) return 'out_of_stock';
  if (stockQty <= lowStockThreshold) return 'low_stock';
  return 'in_stock';
}

export const Product = mongoose.model<IProduct>('Product', productSchema);
