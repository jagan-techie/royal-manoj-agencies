import crypto from 'crypto';
import { IProduct } from '../models/Product.js';
import { IUser } from '../models/User.js';

export interface ResolvedUnitPrice {
  unitPrice: number | null;
  isCustomQuote: boolean;
  tierLabel: string;
}

/**
 * Calculates unit price from DB-configured retail, wholesale, or quantity tier matrix.
 * Never invents prices — returns null/isCustomQuote if unconfigured.
 */
export function resolveUnitPrice(
  product: Pick<IProduct, 'retailPrice' | 'wholesalePrice' | 'priceOnRequest' | 'pricingTiers'>,
  qty: number,
  user?: Pick<IUser, 'role' | 'wholesaleStatus'> | null
): ResolvedUnitPrice {
  const isApprovedWholesale =
    user?.role === 'admin' ||
    (user?.role === 'wholesale' && user?.wholesaleStatus === 'approved');

  // Check explicit pricing tiers first (sorted by minQty desc so highest qualifying tier matches)
  if (Array.isArray(product.pricingTiers) && product.pricingTiers.length > 0) {
    const matching = [...product.pricingTiers]
      .sort((a, b) => b.minQty - a.minQty)
      .find((t) => qty >= t.minQty && (t.maxQty == null || qty <= t.maxQty));

    if (matching) {
      if (matching.isCustomQuote || matching.unitPrice == null) {
        return {
          unitPrice: null,
          isCustomQuote: true,
          tierLabel: matching.label || `Bulk Quote (${matching.minQty}+ units)`,
        };
      }
      return {
        unitPrice: matching.unitPrice,
        isCustomQuote: false,
        tierLabel: matching.label || `${matching.minQty}${matching.maxQty ? `–${matching.maxQty}` : '+'} units`,
      };
    }
  }

  if (product.priceOnRequest) {
    return { unitPrice: null, isCustomQuote: true, tierLabel: 'Price on Request' };
  }

  if (isApprovedWholesale && product.wholesalePrice != null) {
    return { unitPrice: product.wholesalePrice, isCustomQuote: false, tierLabel: 'Wholesale Price' };
  }

  if (product.retailPrice != null) {
    return { unitPrice: product.retailPrice, isCustomQuote: false, tierLabel: 'Retail Price' };
  }

  return { unitPrice: null, isCustomQuote: true, tierLabel: 'Price on Request' };
}

export function generateReference(prefix: string): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}
