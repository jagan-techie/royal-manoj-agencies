import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { IUser } from '../models/User.js';
import { resolveUnitPrice } from '../services/pricingService.js';

export interface InventoryCheckResult {
  found: boolean;
  productId?: string;
  name?: string;
  partNumber?: string;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_request' | 'unknown';
  stockQty: number | null;
  lowStockThreshold?: number;
  stockLabel: string;
  availabilityMessage: string;
  isStockKnown: boolean;
  lastUpdatedAt?: string;
}

export interface PriceCheckResult {
  found: boolean;
  productId?: string;
  name?: string;
  partNumber?: string;
  currency: string;
  quantity: number;
  unitPrice: number | null;
  subtotal: number | null;
  tierLabel: string;
  isCustomQuote: boolean;
  priceOnRequest: boolean;
  minOrderQty: number;
  retailPrice: number | null;
  wholesalePrice: number | null;
  wholesaleTierVisible: boolean;
  pricingTiers: {
    minQty: number;
    maxQty: number | null;
    unitPrice: number | null;
    label: string;
    isCustomQuote: boolean;
  }[];
  displayText: string;
  lastUpdatedAt?: string;
}

export function formatINR(amount: number | null | undefined, currency = 'INR'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return 'Price on Request';
  const symbol = currency === 'INR' ? '₹' : `${currency} `;
  return `${symbol}${amount.toLocaleString('en-IN')}`;
}

export function getStockLabel(status: string, qty: number | null): string {
  if (status === 'in_stock') return qty != null && qty > 0 ? `In Stock (${qty} units)` : 'In Stock';
  if (status === 'low_stock') return qty != null && qty > 0 ? `Low Stock (${qty} units left)` : 'Low Stock';
  if (status === 'out_of_stock') return 'Out of Stock (0 units)';
  if (status === 'on_request') return 'Availability on Request (Live stock not configured)';
  return 'Stock Status Unknown';
}

export async function checkInventory(productId: string): Promise<InventoryCheckResult> {
  if (!mongoose.isValidObjectId(productId)) {
    return {
      found: false,
      stockStatus: 'unknown',
      stockQty: null,
      stockLabel: 'Product not found',
      availabilityMessage: 'Unable to check inventory: invalid product ID.',
      isStockKnown: false,
    };
  }

  const product = await Product.findById(productId).select(
    'name partNumber stockQty stockStatus lowStockThreshold updatedAt isActive'
  );

  if (!product || !product.isActive) {
    return {
      found: false,
      stockStatus: 'unknown',
      stockQty: null,
      stockLabel: 'Product not found',
      availabilityMessage: 'This product was not found in our active catalog.',
      isStockKnown: false,
    };
  }

  const status = product.stockStatus;
  const qty = typeof product.stockQty === 'number' ? product.stockQty : null;

  if (status === 'on_request') {
    return {
      found: true,
      productId: String(product._id),
      name: product.name,
      partNumber: product.partNumber,
      stockStatus: 'on_request',
      stockQty: null,
      lowStockThreshold: product.lowStockThreshold,
      stockLabel: 'Availability on Request',
      availabilityMessage:
        'Exact live stock quantity is not yet entered in the database for this item (status: On Request). Please confirm current counter availability with Royal Manoj Agencies before dispatching.',
      isStockKnown: false,
      lastUpdatedAt: product.updatedAt?.toISOString(),
    };
  }

  if (status === 'out_of_stock' || qty === 0) {
    return {
      found: true,
      productId: String(product._id),
      name: product.name,
      partNumber: product.partNumber,
      stockStatus: 'out_of_stock',
      stockQty: 0,
      lowStockThreshold: product.lowStockThreshold,
      stockLabel: 'Out of Stock (0 units)',
      availabilityMessage:
        'Confirmed Out of Stock — current database count is 0 units. You can submit an enquiry to check restock timelines.',
      isStockKnown: true,
      lastUpdatedAt: product.updatedAt?.toISOString(),
    };
  }

  return {
    found: true,
    productId: String(product._id),
    name: product.name,
    partNumber: product.partNumber,
    stockStatus: status,
    stockQty: qty,
    lowStockThreshold: product.lowStockThreshold,
    stockLabel: getStockLabel(status, qty),
    availabilityMessage:
      status === 'low_stock'
        ? `Low stock alert: ${qty} unit(s) currently available in inventory.`
        : `Available now: ${qty} unit(s) in stock.`,
    isStockKnown: true,
    lastUpdatedAt: product.updatedAt?.toISOString(),
  };
}

export async function checkProductPrice(
  productId: string,
  qty = 1,
  user?: IUser | null
): Promise<PriceCheckResult> {
  const safeQty = Math.max(1, Math.min(10000, Math.floor(Number(qty) || 1)));

  if (!mongoose.isValidObjectId(productId)) {
    return {
      found: false,
      currency: 'INR',
      quantity: safeQty,
      unitPrice: null,
      subtotal: null,
      tierLabel: 'Unavailable',
      isCustomQuote: true,
      priceOnRequest: true,
      minOrderQty: 1,
      retailPrice: null,
      wholesalePrice: null,
      wholesaleTierVisible: false,
      pricingTiers: [],
      displayText: 'Product not found',
    };
  }

  const product = await Product.findById(productId).select(
    'name partNumber currency retailPrice wholesalePrice priceOnRequest pricingTiers minOrderQty updatedAt isActive'
  );

  if (!product || !product.isActive) {
    return {
      found: false,
      currency: 'INR',
      quantity: safeQty,
      unitPrice: null,
      subtotal: null,
      tierLabel: 'Unavailable',
      isCustomQuote: true,
      priceOnRequest: true,
      minOrderQty: 1,
      retailPrice: null,
      wholesalePrice: null,
      wholesaleTierVisible: false,
      pricingTiers: [],
      displayText: 'Product not found',
    };
  }

  const isApprovedWholesale =
    Boolean(user) &&
    (user!.role === 'admin' || (user!.role === 'wholesale' && user!.wholesaleStatus === 'approved'));
  const resolved = resolveUnitPrice(product, safeQty, user);
  const unitPrice = resolved.unitPrice;
  const subtotal = unitPrice !== null ? unitPrice * safeQty : null;

  const visibleTiers = (product.pricingTiers || []).map((t) => ({
    minQty: t.minQty,
    maxQty: t.maxQty ?? null,
    unitPrice:
      t.minQty >= 6 && !isApprovedWholesale && product.retailPrice !== null
        ? null
        : (t.unitPrice ?? null),
    label: t.label || `${t.minQty}${t.maxQty ? `–${t.maxQty}` : '+'} units`,
    isCustomQuote: t.isCustomQuote || t.unitPrice == null,
  }));

  const displayText =
    unitPrice !== null
      ? `${formatINR(unitPrice, product.currency)} / unit (${resolved.tierLabel})`
      : 'Price on Request (not yet configured — request a quotation)';

  return {
    found: true,
    productId: String(product._id),
    name: product.name,
    partNumber: product.partNumber,
    currency: product.currency || 'INR',
    quantity: safeQty,
    unitPrice,
    subtotal,
    tierLabel: resolved.tierLabel,
    isCustomQuote: resolved.isCustomQuote,
    priceOnRequest: product.priceOnRequest || unitPrice === null,
    minOrderQty: product.minOrderQty || 1,
    retailPrice: product.retailPrice ?? null,
    wholesalePrice: isApprovedWholesale ? (product.wholesalePrice ?? null) : null,
    wholesaleTierVisible: isApprovedWholesale,
    pricingTiers: visibleTiers,
    displayText,
    lastUpdatedAt: product.updatedAt?.toISOString(),
  };
}
