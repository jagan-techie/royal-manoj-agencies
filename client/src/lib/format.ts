import { Product, StockStatus, User } from '../types';

/**
 * Resolves public/ static asset paths cleanly under both root (`/`) and
 * GitHub Pages project subpaths (e.g. `/Automobile-Website/`).
 */
export function assetUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function formatMoney(amount: number | null | undefined, currency = 'INR'): string {
  if (amount == null || Number.isNaN(amount)) return 'Price on Request';
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function getDisplayPrice(
  product: Pick<Product, 'retailPrice' | 'wholesalePrice' | 'priceOnRequest' | 'currency' | 'pricingTiers'>,
  user?: User | null
): { text: string; label: string; isQuote: boolean } {
  const isApprovedWholesale =
    user?.role === 'admin' || (user?.role === 'wholesale' && user?.wholesaleStatus === 'approved');

  if (product.priceOnRequest) {
    return { text: 'Price on Request', label: 'Enquire for Quote', isQuote: true };
  }
  if (isApprovedWholesale && product.wholesalePrice != null) {
    return {
      text: formatMoney(product.wholesalePrice, product.currency),
      label: 'Wholesale Rate',
      isQuote: false,
    };
  }
  if (product.retailPrice != null) {
    return {
      text: formatMoney(product.retailPrice, product.currency),
      label: 'Retail Rate',
      isQuote: false,
    };
  }
  return { text: 'Price on Request', label: 'Contact for Price', isQuote: true };
}

export function getEffectiveTier(product: Product, qty: number, user?: User | null) {
  const isApprovedWholesale =
    user?.role === 'admin' || (user?.role === 'wholesale' && user?.wholesaleStatus === 'approved');

  if (product.pricingTiers?.length) {
    const match = [...product.pricingTiers]
      .sort((a, b) => b.minQty - a.minQty)
      .find((t) => qty >= t.minQty && (t.maxQty == null || qty <= t.maxQty));
    if (match) {
      return {
        unitPrice: match.isCustomQuote ? null : match.unitPrice ?? null,
        isQuote: Boolean(match.isCustomQuote || match.unitPrice == null),
        label: match.label || `${match.minQty}${match.maxQty ? `–${match.maxQty}` : '+'} units`,
      };
    }
  }
  if (product.priceOnRequest) return { unitPrice: null, isQuote: true, label: 'Price on Request' };
  if (isApprovedWholesale && product.wholesalePrice != null) {
    return { unitPrice: product.wholesalePrice, isQuote: false, label: 'Wholesale Price' };
  }
  if (product.retailPrice != null) {
    return { unitPrice: product.retailPrice, isQuote: false, label: 'Retail Price' };
  }
  return { unitPrice: null, isQuote: true, label: 'Price on Request' };
}

export function getStockMeta(status: StockStatus, stockQty?: number) {
  switch (status) {
    case 'in_stock':
      return {
        label: stockQty != null && stockQty > 0 ? `In Stock (${stockQty})` : 'In Stock',
        className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
        dot: 'bg-emerald-400',
      };
    case 'low_stock':
      return {
        label: stockQty != null ? `Low Stock (${stockQty})` : 'Low Stock',
        className: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
        dot: 'bg-amber-400',
      };
    case 'out_of_stock':
      return {
        label: 'Out of Stock',
        className: 'border-red-500/30 bg-red-500/10 text-red-400',
        dot: 'bg-red-400',
      };
    default:
      return {
        label: 'Check Availability',
        className: 'border-white/15 bg-white/[0.05] text-[#CCD5E3]',
        dot: 'bg-[#96A5BD]',
      };
  }
}

export function buildWhatsAppUrl(whatsappNumber: string | undefined, message: string): string | null {
  if (!whatsappNumber) return null;
  const digits = whatsappNumber.replace(/\D/g, '');
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildGoogleMapsUrl(settings: {
  googleMapsUrl?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationLabel?: string;
  businessName?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}): string | null {
  if (settings.googleMapsUrl && settings.googleMapsUrl.trim()) {
    return settings.googleMapsUrl.trim();
  }
  if (settings.latitude != null && settings.longitude != null) {
    return `https://www.google.com/maps?q=${settings.latitude},${settings.longitude}`;
  }
  const fullAddress = [settings.address, settings.city, settings.state, settings.postalCode, settings.country]
    .filter(Boolean)
    .join(', ');
  if (fullAddress.length >= 6) {
    const label = settings.locationLabel || settings.businessName || '';
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label ? `${label}, ${fullAddress}` : fullAddress)}`;
  }
  return null;
}

export function buildGoogleMapsEmbedUrl(settings: {
  googleMapsEmbedUrl?: string;
  latitude?: number | null;
  longitude?: number | null;
}): string | null {
  if (settings.googleMapsEmbedUrl && settings.googleMapsEmbedUrl.trim()) {
    return settings.googleMapsEmbedUrl.trim();
  }
  if (settings.latitude != null && settings.longitude != null) {
    return `https://maps.google.com/maps?q=${settings.latitude},${settings.longitude}&z=16&output=embed`;
  }
  return null;
}

export function buildProductWhatsAppMessage(params: {
  name: string;
  partNumber?: string;
  quantity?: number;
  vehicle?: string;
}): string {
  const lines = [
    'Hello, I would like to enquire about this commercial vehicle spare part:',
    `• Product: ${params.name}`,
  ];
  if (params.partNumber) lines.push(`• Part No.: ${params.partNumber}`);
  if (params.vehicle) lines.push(`• Vehicle: ${params.vehicle}`);
  if (params.quantity) lines.push(`• Required Qty: ${params.quantity}`);
  lines.push('Please share current pricing and availability.');
  return lines.join('\n');
}

const RECENT_KEY = 'autospare_recently_viewed';

export function recordRecentlyViewed(product: Product) {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list: Pick<Product, '_id' | 'slug' | 'name' | 'partNumber' | 'brand' | 'images' | 'retailPrice' | 'wholesalePrice' | 'priceOnRequest' | 'currency' | 'stockStatus'>[] =
      raw ? JSON.parse(raw) : [];
    const filtered = list.filter((p) => p._id !== product._id);
    filtered.unshift({
      _id: product._id,
      slug: product.slug,
      name: product.name,
      partNumber: product.partNumber,
      brand: product.brand,
      images: product.images?.slice(0, 1) || [],
      retailPrice: product.retailPrice,
      wholesalePrice: product.wholesalePrice,
      priceOnRequest: product.priceOnRequest,
      currency: product.currency,
      stockStatus: product.stockStatus,
    });
    localStorage.setItem(RECENT_KEY, JSON.stringify(filtered.slice(0, 8)));
  } catch {
    // ignore storage errors
  }
}

export function getRecentlyViewed() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
